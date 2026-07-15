import { fetchFeed } from "@/lib/feed";
import {
  categoryFor,
  categoryLabel,
  chineseSignalSummary,
  dedupeSignals,
  formatBeijingTime,
  safeDate,
  type SignalChannel,
  type SignalItem,
  type SignalSection,
  type SourceHealth,
} from "@/lib/signals";
import { matchWatchlist } from "@/lib/watchlist";

const CACHE_SECONDS = 30 * 60;
const MAX_AGE_DAYS = 21;

const OFFICIAL_FEEDS = [
  {
    name: "OpenAI News",
    organization: "OpenAI",
    url: "https://openai.com/news/rss.xml",
  },
  {
    name: "Google DeepMind Blog",
    organization: "Google DeepMind",
    url: "https://deepmind.google/blog/rss.xml",
  },
] as const;

const GITHUB_ORGS = [
  { name: "OpenAI", slug: "openai" },
  { name: "Anthropic", slug: "anthropics" },
  { name: "DeepSeek", slug: "deepseek-ai" },
  { name: "阿里千问", slug: "QwenLM" },
  { name: "智谱 AI", slug: "zai-org" },
  { name: "月之暗面", slug: "MoonshotAI" },
  { name: "MiniMax", slug: "MiniMax-AI" },
] as const;

const HUGGINGFACE_ORGS = [
  { name: "DeepSeek", slug: "deepseek-ai" },
  { name: "阿里千问", slug: "Qwen" },
  { name: "智谱 AI", slug: "zai-org" },
  { name: "月之暗面", slug: "moonshotai" },
  { name: "MiniMax", slug: "MiniMaxAI" },
] as const;

const CHANNELS: Array<{ id: SignalChannel; label: string; mark: string }> = [
  { id: "official", label: "官方公告", mark: "官" },
  { id: "github", label: "GitHub 更新", mark: "码" },
  { id: "huggingface", label: "Hugging Face", mark: "模" },
  { id: "arxiv", label: "arXiv 论文", mark: "研" },
];

type GitHubRepo = {
  id?: number;
  name?: string;
  full_name?: string;
  html_url?: string;
  description?: string | null;
  pushed_at?: string;
  fork?: boolean;
};

type HuggingFaceModel = {
  id?: string;
  modelId?: string;
  lastModified?: string;
  pipeline_tag?: string;
  tags?: string[];
};

export type FirstPartyReport = {
  generatedLabel: string;
  total: number;
  sourceCount: number;
  domesticCount: number;
  sections: SignalSection[];
  sources: SourceHealth[];
};

function isRecent(value: string, days = MAX_AGE_DAYS): boolean {
  return Date.now() - safeDate(value).getTime() <= days * 24 * 60 * 60 * 1000;
}

function reasonsFor(item: {
  channel: SignalChannel;
  publishedAt: string;
  hits: ReturnType<typeof matchWatchlist>;
}): string[] {
  const labels: string[] = [];
  if (item.channel === "official") labels.push("公司官方发布");
  if (item.channel === "github") labels.push("官方代码仓库");
  if (item.channel === "huggingface") labels.push("官方模型主页");
  if (item.channel === "arxiv") labels.push("论文原始页面");
  if (Date.now() - safeDate(item.publishedAt).getTime() <= 24 * 60 * 60 * 1000) {
    labels.push("24 小时内更新");
  }
  if (item.hits[0]) labels.push(`命中 ${item.hits[0].label}`);
  return labels.slice(0, 3);
}

function buildItem(input: {
  id: string;
  title: string;
  url: string;
  sourceName: string;
  organization: string;
  channel: SignalChannel;
  publishedAt: string;
}): SignalItem {
  const hits = matchWatchlist(input.title, input.organization, input.sourceName);
  const category = categoryFor(`${input.title} ${input.sourceName}`);
  const channelLabel = CHANNELS.find((item) => item.id === input.channel)?.label ?? "直接源";
  return {
    ...input,
    summary: chineseSignalSummary(input.channel, input.organization, input.title),
    channelLabel,
    category,
    categoryLabel: categoryLabel(category),
    publishedLabel: formatBeijingTime(input.publishedAt),
    watchlistHits: hits,
    reasons: reasonsFor({ channel: input.channel, publishedAt: input.publishedAt, hits }),
  };
}

async function requestJson<T>(url: string, fresh: boolean, headers?: HeadersInit): Promise<T> {
  const cacheOptions: RequestInit & { next?: { revalidate: number } } = fresh
    ? { cache: "no-store" }
    : { next: { revalidate: CACHE_SECONDS } };
  const response = await fetch(url, {
    ...cacheOptions,
    headers: {
      Accept: "application/json",
      "User-Agent": "AIHotDaily/1.0 (+https://github.com/zzzhanga/aihot-daily)",
      ...headers,
    },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`Source returned ${response.status}`);
  return response.json() as Promise<T>;
}

async function loadOfficialFeed(
  source: (typeof OFFICIAL_FEEDS)[number],
  fresh: boolean,
): Promise<{ items: SignalItem[]; health: SourceHealth }> {
  const entries = await fetchFeed(source.url, fresh);
  const items = entries
    .filter((entry) => entry.publishedAt && isRecent(entry.publishedAt, 14))
    .slice(0, 5)
    .map((entry) =>
      buildItem({
        id: `official-${source.organization}-${entry.url}`,
        title: entry.title,
        url: entry.url,
        sourceName: source.name,
        organization: source.organization,
        channel: "official",
        publishedAt: safeDate(entry.publishedAt).toISOString(),
      }),
    );
  return { items, health: { name: source.name, channel: "官方博客", ok: true, count: items.length } };
}

async function loadGitHubOrg(
  source: (typeof GITHUB_ORGS)[number],
  fresh: boolean,
): Promise<{ items: SignalItem[]; health: SourceHealth }> {
  const token = process.env.GITHUB_TOKEN;
  const repos = await requestJson<GitHubRepo[]>(
    `https://api.github.com/orgs/${source.slug}/repos?sort=pushed&direction=desc&per_page=4&type=public`,
    fresh,
    token ? { Authorization: `Bearer ${token}` } : undefined,
  );
  const items = repos
    .filter((repo) => !repo.fork && repo.name && repo.html_url && repo.pushed_at && isRecent(repo.pushed_at))
    .slice(0, 2)
    .map((repo) =>
      buildItem({
        id: `github-${repo.id ?? repo.full_name}`,
        title: `${repo.name} · ${repo.description || "代码仓库更新"}`,
        url: repo.html_url!,
        sourceName: `GitHub · ${source.slug}`,
        organization: source.name,
        channel: "github",
        publishedAt: safeDate(repo.pushed_at).toISOString(),
      }),
    );
  return { items, health: { name: `GitHub · ${source.name}`, channel: "代码", ok: true, count: items.length } };
}

async function loadHuggingFaceOrg(
  source: (typeof HUGGINGFACE_ORGS)[number],
  fresh: boolean,
): Promise<{ items: SignalItem[]; health: SourceHealth }> {
  const models = await requestJson<HuggingFaceModel[]>(
    `https://huggingface.co/api/models?author=${encodeURIComponent(source.slug)}&sort=lastModified&direction=-1&limit=4`,
    fresh,
  );
  const items = models
    .filter((model) => (model.id || model.modelId) && model.lastModified && isRecent(model.lastModified))
    .slice(0, 2)
    .map((model) => {
      const modelId = model.id ?? model.modelId!;
      return buildItem({
        id: `hf-${modelId}`,
        title: `${modelId}${model.pipeline_tag ? ` · ${model.pipeline_tag}` : ""}`,
        url: `https://huggingface.co/${modelId}`,
        sourceName: `Hugging Face · ${source.slug}`,
        organization: source.name,
        channel: "huggingface",
        publishedAt: safeDate(model.lastModified).toISOString(),
      });
    });
  return { items, health: { name: `Hugging Face · ${source.name}`, channel: "模型", ok: true, count: items.length } };
}

async function loadArxiv(fresh: boolean): Promise<{ items: SignalItem[]; health: SourceHealth }> {
  const query = encodeURIComponent('all:"large language model" OR all:"AI agent"');
  const entries = await fetchFeed(
    `https://export.arxiv.org/api/query?search_query=${query}&start=0&max_results=12&sortBy=submittedDate&sortOrder=descending`,
    fresh,
  );
  const items = entries
    .filter((entry) => entry.publishedAt && isRecent(entry.publishedAt, 7))
    .slice(0, 6)
    .map((entry) =>
      buildItem({
        id: `arxiv-${entry.url}`,
        title: entry.title,
        url: entry.url,
        sourceName: "arXiv",
        organization: "研究团队",
        channel: "arxiv",
        publishedAt: safeDate(entry.publishedAt).toISOString(),
      }),
    );
  return { items, health: { name: "arXiv", channel: "论文", ok: true, count: items.length } };
}

export async function getFirstPartyReport(options?: { fresh?: boolean }): Promise<FirstPartyReport> {
  const fresh = options?.fresh ?? false;
  const tasks: Array<Promise<{ items: SignalItem[]; health: SourceHealth }>> = [
    ...OFFICIAL_FEEDS.map((source) => loadOfficialFeed(source, fresh)),
    ...GITHUB_ORGS.map((source) => loadGitHubOrg(source, fresh)),
    ...HUGGINGFACE_ORGS.map((source) => loadHuggingFaceOrg(source, fresh)),
    loadArxiv(fresh),
  ];
  const names = [
    ...OFFICIAL_FEEDS.map((source) => ({ name: source.name, channel: "官方博客" })),
    ...GITHUB_ORGS.map((source) => ({ name: `GitHub · ${source.name}`, channel: "代码" })),
    ...HUGGINGFACE_ORGS.map((source) => ({ name: `Hugging Face · ${source.name}`, channel: "模型" })),
    { name: "arXiv", channel: "论文" },
  ];
  const results = await Promise.allSettled(tasks);
  const items: SignalItem[] = [];
  const sources: SourceHealth[] = results.map((result, index) => {
    if (result.status === "fulfilled") {
      items.push(...result.value.items);
      return result.value.health;
    }
    return { ...names[index], ok: false, count: 0 };
  });
  const unique = dedupeSignals(items).sort(
    (left, right) => safeDate(right.publishedAt).getTime() - safeDate(left.publishedAt).getTime(),
  );
  const sections = CHANNELS.map((channel) => {
    const channelItems = unique.filter((item) => item.channel === channel.id);
    return { ...channel, count: channelItems.length, items: channelItems };
  });
  const now = new Date();
  return {
    generatedLabel: `北京时间 · ${new Intl.DateTimeFormat("zh-CN", {
      timeZone: "Asia/Shanghai",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now)} 聚合`,
    total: unique.length,
    sourceCount: sources.filter((source) => source.ok).length,
    domesticCount: unique.filter((item) => item.watchlistHits.some((hit) => hit.kind === "domestic")).length,
    sections,
    sources,
  };
}
