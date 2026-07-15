import {
  WATCHLIST_COUNTS,
  matchWatchlist,
  watchlistScore,
  type WatchlistHit,
} from "@/lib/watchlist";

const AIHOT_API_BASE = "https://aihot.virxact.com/api/public";
const CACHE_SECONDS = 15 * 60;

export const CATEGORY_DEFINITIONS = [
  { slug: "ai-models", label: "模型发布/更新", mark: "模" },
  { slug: "ai-products", label: "产品发布/更新", mark: "品" },
  { slug: "industry", label: "行业动态", mark: "势" },
  { slug: "paper", label: "论文研究", mark: "研" },
  { slug: "tip", label: "技巧与观点", mark: "术" },
] as const;

export type CategorySlug = (typeof CATEGORY_DEFINITIONS)[number]["slug"];

export type DailyItem = {
  id: string;
  number: number;
  title: string;
  summary: string;
  sourceName: string;
  sourceUrl: string;
  permalink: string;
  publishedLabel?: string;
  watchlistHits: WatchlistHit[];
  isRadarAddition: boolean;
};

export type DailySection = {
  slug: CategorySlug;
  label: string;
  mark: string;
  count: number;
  items: DailyItem[];
};

export type RadarOverview = {
  total: number;
  personCount: number;
  domesticCount: number;
  addedCount: number;
  personTargets: number;
  domesticTargets: number;
  signals: DailyItem[];
};

export type DailyReport = {
  date: string;
  requestedDate: string;
  isFallback: boolean;
  dateLabel: string;
  dateCompact: string;
  generatedLabel: string;
  total: number;
  sections: DailySection[];
  radar: RadarOverview;
  attribution: {
    source: string;
    canonical: string;
  };
};

class AihotRequestError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "AihotRequestError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function readHttpUrl(value: unknown): string | undefined {
  const candidate = readString(value);
  if (!candidate) return undefined;

  try {
    const url = new URL(candidate);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : undefined;
  } catch {
    return undefined;
  }
}

function cleanText(value: string): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function truncateChineseSummary(value: string, limit = 60): string {
  const chars = Array.from(cleanText(value));
  if (chars.length <= limit) return chars.join("");
  return `${chars.slice(0, Math.max(1, limit - 1)).join("").trimEnd()}…`;
}

function getParts(date: Date, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    ...options,
  }).formatToParts(date);
}

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes) {
  return parts.find((item) => item.type === type)?.value ?? "";
}

export function getBeijingToday(now = new Date()): string {
  const parts = getParts(now, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return `${part(parts, "year")}-${part(parts, "month")}-${part(parts, "day")}`;
}

function dateFromCalendarDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 4));
}

function beijingDayStartIso(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day) - 8 * 60 * 60 * 1000).toISOString();
}

function formatCalendarDate(value: string) {
  const date = dateFromCalendarDate(value);
  const parts = getParts(date, {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  });
  const year = part(parts, "year");
  const month = part(parts, "month");
  const day = part(parts, "day");
  const weekday = part(parts, "weekday");

  return {
    long: `${year}年${month}月${day}日 · ${weekday} · 北京时间`,
    compact: `${month}月${day}日刊`,
  };
}

function formatGeneratedAt(value: unknown, fallbackDate: string): string {
  const raw = readString(value);
  const date = raw ? new Date(raw) : dateFromCalendarDate(fallbackDate);
  if (Number.isNaN(date.getTime())) return `${formatCalendarDate(fallbackDate).compact}整理`;

  const parts = getParts(date, {
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `北京时间 ${part(parts, "month")}月${part(parts, "day")}日 ${part(parts, "hour")}:${part(parts, "minute")} 生成`;
}

function formatPublishedAt(value: unknown): string | undefined {
  const raw = readString(value);
  if (!raw) return undefined;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return undefined;

  const parts = getParts(date, {
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `北京时间 ${part(parts, "month")}月${part(parts, "day")}日 ${part(parts, "hour")}:${part(parts, "minute")}`;
}

function isCalendarDate(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = dateFromCalendarDate(value);
  return !Number.isNaN(date.getTime()) && getBeijingToday(date) === value;
}

function categoryFromValue(value: unknown): CategorySlug {
  const text = readString(value);
  const bySlug = CATEGORY_DEFINITIONS.find((category) => category.slug === text);
  if (bySlug) return bySlug.slug;
  const byLabel = CATEGORY_DEFINITIONS.find((category) => category.label === text);
  return byLabel?.slug ?? "industry";
}

function normalizeRawItem(
  value: unknown,
  slug: CategorySlug,
  canonical: string,
  isRadarAddition = false,
): DailyItem | null {
  if (!isRecord(value)) return null;

  const title = readString(value.title);
  if (!title) return null;

  const permalink =
    readHttpUrl(value.permalink) ??
    readHttpUrl(value.sourceUrl) ??
    readHttpUrl(value.url) ??
    canonical;
  const sourceUrl = readHttpUrl(value.sourceUrl) ?? readHttpUrl(value.url) ?? permalink;
  const summary = readString(value.summary) ?? "AI HOT 暂未提供摘要，请打开原文查看详情。";
  const sourceName = cleanText(
    readString(value.sourceName) ?? readString(value.source) ?? "AI HOT 精选",
  );
  const cleanTitle = cleanText(title);
  const cleanSummary = truncateChineseSummary(summary);

  return {
    id: readString(value.id) ?? `${slug}-${permalink}`,
    number: 0,
    title: cleanTitle,
    summary: cleanSummary,
    sourceName,
    sourceUrl,
    permalink,
    publishedLabel: formatPublishedAt(value.publishedAt),
    watchlistHits: matchWatchlist(cleanTitle, cleanSummary, sourceName),
    isRadarAddition,
  };
}

function itemKeys(item: DailyItem): string[] {
  return [item.permalink, item.sourceUrl, item.title.toLocaleLowerCase("zh-CN")];
}

function mergeHits(left: WatchlistHit[], right: WatchlistHit[]): WatchlistHit[] {
  const merged = new Map(left.map((hit) => [hit.id, hit]));
  for (const hit of right) merged.set(hit.id, hit);
  return [...merged.values()];
}

function itemPriority(item: DailyItem): number {
  return watchlistScore(item.watchlistHits) + (item.isRadarAddition ? 8 : 0);
}

function finalizeSections(sections: DailySection[]): { sections: DailySection[]; total: number } {
  let globalNumber = 1;
  const finalized = sections.map((section) => {
    const items = section.items
      .map((item, index) => ({ item, index }))
      .sort(
        (left, right) =>
          itemPriority(right.item) - itemPriority(left.item) || left.index - right.index,
      )
      .map(({ item }) => ({ ...item, number: globalNumber++ }));

    return { ...section, count: items.length, items };
  });

  return { sections: finalized, total: globalNumber - 1 };
}

function buildRadar(sections: DailySection[]): RadarOverview {
  const watched = sections
    .flatMap((section) => section.items)
    .filter((item) => item.watchlistHits.length > 0);
  const signals = [...watched]
    .sort((left, right) => itemPriority(right) - itemPriority(left) || left.number - right.number)
    .slice(0, 6);

  return {
    total: watched.length,
    personCount: watched.filter((item) =>
      item.watchlistHits.some((hit) => hit.kind === "person"),
    ).length,
    domesticCount: watched.filter((item) =>
      item.watchlistHits.some((hit) => hit.kind === "domestic"),
    ).length,
    addedCount: watched.filter((item) => item.isRadarAddition).length,
    personTargets: WATCHLIST_COUNTS.people,
    domesticTargets: WATCHLIST_COUNTS.domestic,
    signals,
  };
}

function normalizeDaily(raw: unknown, requestedDate: string, isFallback: boolean): DailyReport {
  if (!isRecord(raw)) throw new AihotRequestError("AI HOT 日报返回格式无效");

  const date = readString(raw.date);
  if (!isCalendarDate(date)) throw new AihotRequestError("AI HOT 日报缺少有效日期");

  const rawAttribution = isRecord(raw.attribution) ? raw.attribution : {};
  const canonical =
    readHttpUrl(rawAttribution.canonical) ?? `https://aihot.virxact.com/daily/${date}`;
  const source = cleanText(readString(rawAttribution.source) ?? "AI HOT");
  const rawSections = Array.isArray(raw.sections) ? raw.sections : [];
  const rawFlashes = Array.isArray(raw.flashes) ? raw.flashes : [];

  const itemsByCategory = new Map<CategorySlug, unknown[]>();
  for (const definition of CATEGORY_DEFINITIONS) itemsByCategory.set(definition.slug, []);

  for (const rawSection of rawSections) {
    if (!isRecord(rawSection)) continue;
    const slug = categoryFromValue(rawSection.label ?? rawSection.category);
    const items = Array.isArray(rawSection.items) ? rawSection.items : [];
    itemsByCategory.get(slug)?.push(...items);
  }

  for (const flash of rawFlashes) {
    if (!isRecord(flash)) continue;
    const slug = categoryFromValue(flash.category ?? flash.label);
    itemsByCategory.get(slug)?.push(flash);
  }

  const baseSections: DailySection[] = CATEGORY_DEFINITIONS.map((definition) => {
    const items = (itemsByCategory.get(definition.slug) ?? [])
      .map((item) => normalizeRawItem(item, definition.slug, canonical))
      .filter((item): item is DailyItem => item !== null);
    return { ...definition, count: items.length, items };
  });
  const finalized = finalizeSections(baseSections);
  const formattedDate = formatCalendarDate(date);

  return {
    date,
    requestedDate,
    isFallback,
    dateLabel: formattedDate.long,
    dateCompact: formattedDate.compact,
    generatedLabel: formatGeneratedAt(raw.generatedAt, date),
    total: finalized.total,
    sections: finalized.sections,
    radar: buildRadar(finalized.sections),
    attribution: { source, canonical },
  };
}

async function requestJson(path: string, fresh: boolean): Promise<unknown> {
  const headers = {
    Accept: "application/json",
    "User-Agent":
      process.env.AIHOT_USER_AGENT ??
      "ai-daily-studio/1.0 (Next.js server; contact: local operator)",
  };

  const cacheOptions: RequestInit & { next?: { revalidate: number } } = fresh
    ? { cache: "no-store" }
    : { next: { revalidate: CACHE_SECONDS } };

  let response: Response;
  try {
    response = await fetch(`${AIHOT_API_BASE}${path}`, {
      ...cacheOptions,
      headers,
      signal: AbortSignal.timeout(12_000),
    });
  } catch (error) {
    throw new AihotRequestError(
      error instanceof Error ? error.message : "AI HOT 请求失败",
    );
  }

  if (!response.ok) {
    throw new AihotRequestError(`AI HOT 返回 ${response.status}`, response.status);
  }

  return response.json();
}

async function latestAvailableDate(fresh: boolean): Promise<string> {
  const raw = await requestJson("/dailies?take=1", fresh);
  if (!isRecord(raw) || !Array.isArray(raw.items) || !isRecord(raw.items[0])) {
    throw new AihotRequestError("AI HOT 日报归档为空");
  }

  const date = readString(raw.items[0].date);
  if (!isCalendarDate(date)) throw new AihotRequestError("AI HOT 最新日报日期无效");
  return date;
}

async function fetchRadarAdditions(
  report: DailyReport,
  fresh: boolean,
): Promise<Array<{ slug: CategorySlug; item: DailyItem }>> {
  if (report.requestedDate !== getBeijingToday()) return [];

  const since = encodeURIComponent(beijingDayStartIso(report.requestedDate));
  const raw = await requestJson(`/items?mode=selected&since=${since}&take=100`, fresh);
  if (!isRecord(raw) || !Array.isArray(raw.items)) return [];

  return raw.items
    .map((value) => {
      if (!isRecord(value)) return null;
      const slug = categoryFromValue(value.category);
      const item = normalizeRawItem(value, slug, report.attribution.canonical, true);
      if (!item || item.watchlistHits.length === 0) return null;
      return { slug, item };
    })
    .filter(
      (addition): addition is { slug: CategorySlug; item: DailyItem } => addition !== null,
    );
}

function mergeRadarAdditions(
  report: DailyReport,
  additions: Array<{ slug: CategorySlug; item: DailyItem }>,
): DailyReport {
  const sections = report.sections.map((section) => ({
    ...section,
    items: section.items.map((item) => ({ ...item })),
  }));
  const itemIndex = new Map<string, DailyItem>();

  for (const item of sections.flatMap((section) => section.items)) {
    for (const key of itemKeys(item)) itemIndex.set(key, item);
  }

  for (const addition of additions) {
    const existing = itemKeys(addition.item)
      .map((key) => itemIndex.get(key))
      .find((item): item is DailyItem => Boolean(item));

    if (existing) {
      existing.watchlistHits = mergeHits(existing.watchlistHits, addition.item.watchlistHits);
      continue;
    }

    const section = sections.find((candidate) => candidate.slug === addition.slug);
    if (!section) continue;
    section.items.push(addition.item);
    for (const key of itemKeys(addition.item)) itemIndex.set(key, addition.item);
  }

  const finalized = finalizeSections(sections);
  return {
    ...report,
    sections: finalized.sections,
    total: finalized.total,
    radar: buildRadar(finalized.sections),
  };
}

async function enrichWithRadar(report: DailyReport, fresh: boolean): Promise<DailyReport> {
  try {
    const additions = await fetchRadarAdditions(report, fresh);
    return mergeRadarAdditions(report, additions);
  } catch {
    return report;
  }
}

export async function getDailyReport(options?: {
  date?: string;
  fresh?: boolean;
}): Promise<DailyReport> {
  const requestedDate = isCalendarDate(options?.date)
    ? options.date
    : getBeijingToday();
  const fresh = options?.fresh ?? false;
  let report: DailyReport;

  try {
    const raw = await requestJson(`/daily/${requestedDate}`, fresh);
    report = normalizeDaily(raw, requestedDate, false);
  } catch (error) {
    if (error instanceof AihotRequestError && error.status !== 404) {
      try {
        const latest = await requestJson("/daily", false);
        report = normalizeDaily(latest, requestedDate, true);
      } catch {
        throw error;
      }
    } else {
      const fallbackDate = await latestAvailableDate(fresh);
      const fallback = await requestJson(`/daily/${fallbackDate}`, fresh);
      report = normalizeDaily(fallback, requestedDate, fallbackDate !== requestedDate);
    }
  }

  return enrichWithRadar(report, fresh);
}

export function normalizeRequestedDate(value: string | undefined): string | undefined {
  return isCalendarDate(value) ? value : undefined;
}
