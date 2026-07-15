import { fetchFeed, type FeedEntry } from "@/lib/feed";
import {
  categoryFor,
  categoryLabel,
  cleanMarkup,
  dedupeSignals,
  formatBeijingTime,
  freshnessScore,
  safeDate,
  shortSubject,
  type SignalItem,
  type SourceHealth,
} from "@/lib/signals";
import { matchWatchlist } from "@/lib/watchlist";
import { truncateChineseSummary } from "@/lib/aihot";

const SCORE_THRESHOLD = 70;
const DAILY_LIMIT = 12;
const PER_OUTLET_LIMIT = 2;

const MEDIA_SOURCES = [
  { name: "TechCrunch", url: "https://techcrunch.com/category/artificial-intelligence/feed/", region: "海外", reliability: 19 },
  { name: "VentureBeat", url: "https://venturebeat.com/category/ai/feed/", region: "海外", reliability: 18 },
  { name: "MIT Technology Review", url: "https://www.technologyreview.com/topic/artificial-intelligence/feed/", region: "海外", reliability: 20 },
  { name: "Ars Technica", url: "https://feeds.arstechnica.com/arstechnica/technology-lab", region: "海外", reliability: 20 },
  { name: "The Verge", url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml", region: "海外", reliability: 19 },
  { name: "InfoQ 中文", url: "https://www.infoq.cn/feed", region: "国内", reliability: 18 },
  { name: "36氪", url: "https://36kr.com/feed", region: "国内", reliability: 18 },
  { name: "雷峰网", url: "https://www.leiphone.com/feed", region: "国内", reliability: 18 },
  { name: "量子位", url: "https://www.qbitai.com/feed", region: "国内", reliability: 17 },
] as const satisfies ReadonlyArray<{
  name: string;
  url: string;
  region: "国内" | "海外";
  reliability: number;
}>;

const AI_TERMS = /\bai\b|artificial intelligence|machine learning|large language model|\bllm\b|foundation model|generative|agentic|agent|multimodal|robotics|openai|anthropic|claude|gemini|deepmind|xai|grok|deepseek|qwen|chatgpt|codex|copilot|hugging face|大模型|人工智能|生成式|智能体|具身智能|全身智能|多模态|机器人|深度求索|智谱|月之暗面|千问|豆包|混元|文心|阶跃|百川|可灵|海螺/i;
const CORE_EVENT_TERMS = /launch|release|unveil|introduc|update|upgrade|rollout|ship|open.?source|weights|api|model|acquir|funding|raise|partner|appoint|resign|policy|regulat|safety|security|benchmark|research|study|report|analysis|interview|发布|推出|上线|更新|升级|开源|权重|接口|模型|融资|收购|合作|任命|离职|政策|监管|安全|基准|研究|论文|报告|分析|访谈/i;
const MAJOR_EVENT_TERMS = /acquir|merger|funding|raise|billion|partner|appoint|resign|policy|regulat|ban|lawsuit|safety|security|融资|收购|合并|亿美元|合作|任命|离职|政策|监管|禁令|诉讼|安全/i;
const RELEASE_TERMS = /launch|release|unveil|introduc|update|upgrade|rollout|ship|open.?source|weights|api|model|发布|推出|上线|更新|升级|开源|权重|接口|模型/i;
const ANALYSIS_TERMS = /research|study|report|analysis|interview|exclusive|inside|why|how|研究|论文|报告|分析|访谈|独家|深度/i;
const AD_TERMS = /sponsor|advertorial|paid post|brandvoice|推广|广告|赞助|商业合作/i;
const RUMOR_TERMS = /rumor|reportedly|may announce|may launch|could launch|in talks|传闻|据传|或将|爆料|消息称/i;
const STOCK_ONLY_TERMS = /stock price|shares rose|shares fell|price target|buy rating|sell rating|股价|涨停|跌停|目标价|评级/i;
const CLICKBAIT_TERMS = /you won.?t believe|changes everything|震惊|炸裂|杀疯了|颠覆一切|必看/i;

type MediaSource = (typeof MEDIA_SOURCES)[number];

type ScoredEntry = SignalItem & {
  breakdown: {
    relevance: number;
    importance: number;
    reliability: number;
    watchlist: number;
    freshness: number;
    deductions: number;
  };
};

export type MediaReport = {
  generatedLabel: string;
  total: number;
  candidateCount: number;
  sourceCount: number;
  domesticCount: number;
  overseasCount: number;
  threshold: number;
  items: ScoredEntry[];
  sources: SourceHealth[];
};

function eventImportance(text: string): { score: number; reason: string } {
  if (MAJOR_EVENT_TERMS.test(text)) return { score: 25, reason: "重大行业事件" };
  if (RELEASE_TERMS.test(text)) return { score: 22, reason: "模型或产品更新" };
  if (ANALYSIS_TERMS.test(text)) return { score: 16, reason: "原创研究或分析" };
  return { score: 0, reason: "" };
}

function mediaSummary(source: MediaSource, entry: FeedEntry, importanceReason: string): string {
  const subject = shortSubject(entry.title, 28);
  const lead = source.region === "国内" ? `${source.name}报道` : `${source.name}报道`;
  return truncateChineseSummary(
    `${lead}「${subject}」，入选原因是${importanceReason || "与 AI 产业直接相关"}，关键事实请回原文核对。`,
  );
}

function scoreEntry(source: MediaSource, entry: FeedEntry): ScoredEntry | null {
  const title = cleanMarkup(entry.title);
  const description = cleanMarkup(entry.summary);
  const text = `${title} ${description}`;
  const hits = matchWatchlist(text, source.name);
  const titleHits = matchWatchlist(title);
  const titleRelevant = AI_TERMS.test(title) || titleHits.length > 0;
  if (!titleRelevant || AD_TERMS.test(text) || RUMOR_TERMS.test(title) || STOCK_ONLY_TERMS.test(title)) {
    return null;
  }
  const aiMatches = text.match(new RegExp(AI_TERMS.source, "gi"))?.length ?? 0;
  const relevance = aiMatches >= 2 || hits.length > 0 ? 30 : aiMatches === 1 ? 24 : 0;
  const importance = eventImportance(text);
  if (relevance === 0 || !CORE_EVENT_TERMS.test(text) || importance.score === 0) return null;

  const publishedAt = safeDate(entry.publishedAt).toISOString();
  const freshness = freshnessScore(publishedAt);
  const watchlist = hits.length > 0 ? 15 : 0;
  let deductions = 0;
  const penalties: string[] = [];
  if (AD_TERMS.test(text)) { deductions += 20; penalties.push("疑似商业推广 −20"); }
  if (RUMOR_TERMS.test(text)) { deductions += 25; penalties.push("未经证实 −25"); }
  if (STOCK_ONLY_TERMS.test(text)) { deductions += 15; penalties.push("仅资本市场波动 −15"); }
  if (CLICKBAIT_TERMS.test(title)) { deductions += 10; penalties.push("标题夸张 −10"); }
  const score = relevance + importance.score + source.reliability + watchlist + freshness - deductions;
  if (score < SCORE_THRESHOLD) return null;

  const category = categoryFor(text);
  const reasons = [
    relevance === 30 ? "AI 直接相关" : "AI 明确相关",
    importance.reason,
    `信源可信度 ${source.reliability}/20`,
    hits[0] ? `命中 ${hits[0].label}` : freshness >= 8 ? "三日内报道" : "通过时效筛选",
    ...penalties,
  ].filter(Boolean).slice(0, 4);

  return {
    id: `media-${source.name}-${entry.url}`,
    title,
    summary: mediaSummary(source, entry, importance.reason),
    url: entry.url,
    sourceName: source.name,
    organization: source.name,
    channel: "official",
    channelLabel: "媒体报道",
    category,
    categoryLabel: categoryLabel(category),
    publishedAt,
    publishedLabel: formatBeijingTime(publishedAt),
    watchlistHits: hits,
    reasons,
    score,
    region: source.region,
    breakdown: {
      relevance,
      importance: importance.score,
      reliability: source.reliability,
      watchlist,
      freshness,
      deductions,
    },
  };
}

async function loadMediaSource(
  source: MediaSource,
  fresh: boolean,
): Promise<{ items: ScoredEntry[]; health: SourceHealth; candidateCount: number }> {
  const entries = (await fetchFeed(source.url, fresh)).slice(0, 40);
  const scored = entries
    .map((entry) => scoreEntry(source, entry))
    .filter((entry): entry is ScoredEntry => entry !== null);
  return {
    items: scored,
    candidateCount: entries.length,
    health: {
      name: source.name,
      channel: "科技媒体",
      region: source.region,
      ok: true,
      count: scored.length,
    },
  };
}

function selectBalanced(items: ScoredEntry[]): ScoredEntry[] {
  const sorted = [...items].sort(
    (left, right) =>
      (right.score ?? 0) - (left.score ?? 0) ||
      safeDate(right.publishedAt).getTime() - safeDate(left.publishedAt).getTime(),
  );
  const pools = {
    国内: sorted.filter((item) => item.region === "国内"),
    海外: sorted.filter((item) => item.region === "海外"),
  };
  const selected: ScoredEntry[] = [];
  const outletCounts = new Map<string, number>();

  const takeFrom = (region: "国内" | "海外") => {
    const pool = pools[region];
    const index = pool.findIndex(
      (item) => (outletCounts.get(item.sourceName) ?? 0) < PER_OUTLET_LIMIT,
    );
    if (index < 0) return false;
    const [item] = pool.splice(index, 1);
    selected.push(item);
    outletCounts.set(item.sourceName, (outletCounts.get(item.sourceName) ?? 0) + 1);
    return true;
  };

  while (selected.length < DAILY_LIMIT && (pools.国内.length || pools.海外.length)) {
    const domesticFirst = selected.filter((item) => item.region === "国内").length <=
      selected.filter((item) => item.region === "海外").length;
    const first = domesticFirst ? "国内" : "海外";
    const second = domesticFirst ? "海外" : "国内";
    if (!takeFrom(first) && !takeFrom(second)) break;
  }
  return selected;
}

export async function getMediaReport(options?: { fresh?: boolean }): Promise<MediaReport> {
  const fresh = options?.fresh ?? false;
  const results = await Promise.allSettled(
    MEDIA_SOURCES.map((source) => loadMediaSource(source, fresh)),
  );
  const candidates: ScoredEntry[] = [];
  let candidateCount = 0;
  const sources = results.map((result, index): SourceHealth => {
    if (result.status === "fulfilled") {
      candidates.push(...result.value.items);
      candidateCount += result.value.candidateCount;
      return result.value.health;
    }
    const source = MEDIA_SOURCES[index];
    return { name: source.name, channel: "科技媒体", region: source.region, ok: false, count: 0 };
  });
  const unique = dedupeSignals(candidates) as ScoredEntry[];
  const items = selectBalanced(unique);
  const now = new Date();
  return {
    generatedLabel: `北京时间 · ${new Intl.DateTimeFormat("zh-CN", {
      timeZone: "Asia/Shanghai",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now)} 筛选`,
    total: items.length,
    candidateCount,
    sourceCount: sources.filter((source) => source.ok).length,
    domesticCount: items.filter((item) => item.region === "国内").length,
    overseasCount: items.filter((item) => item.region === "海外").length,
    threshold: SCORE_THRESHOLD,
    items,
    sources,
  };
}
