import { CATEGORY_DEFINITIONS, type CategorySlug } from "@/lib/aihot";
import { truncateChineseSummary } from "@/lib/aihot";
import type { WatchlistHit } from "@/lib/watchlist";

export type SignalChannel = "official" | "github" | "huggingface" | "arxiv";

export type SignalItem = {
  id: string;
  title: string;
  summary: string;
  url: string;
  sourceName: string;
  organization: string;
  channel: SignalChannel;
  channelLabel: string;
  category: CategorySlug;
  categoryLabel: string;
  publishedAt: string;
  publishedLabel: string;
  watchlistHits: WatchlistHit[];
  reasons: string[];
  score?: number;
  region?: "国内" | "海外";
};

export type SourceHealth = {
  name: string;
  channel: string;
  region?: "国内" | "海外";
  ok: boolean;
  count: number;
};

export type SignalSection = {
  id: string;
  label: string;
  mark: string;
  count: number;
  items: SignalItem[];
};

export function cleanMarkup(value: string): string {
  return value
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function safeDate(value: string | undefined, fallback = new Date()): Date {
  if (!value) return fallback;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

export function formatBeijingTime(value: string | Date, now = new Date()): string {
  const date = value instanceof Date ? value : safeDate(value);
  const diffMinutes = Math.max(0, Math.round((now.getTime() - date.getTime()) / 60_000));
  if (diffMinutes < 60) return `北京时间 · ${Math.max(1, diffMinutes)} 分钟前`;
  if (diffMinutes < 24 * 60) return `北京时间 · ${Math.floor(diffMinutes / 60)} 小时前`;

  const formatter = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `北京时间 · ${formatter.format(date)}`;
}

export function shortSubject(value: string, limit = 24): string {
  const clean = cleanMarkup(value).replace(/[。.!！?？]+$/g, "");
  const chars = Array.from(clean);
  return chars.length <= limit ? clean : `${chars.slice(0, limit - 1).join("")}…`;
}

export function chineseSignalSummary(
  channel: SignalChannel,
  organization: string,
  title: string,
): string {
  const subject = shortSubject(title);
  const copy = {
    official: `${organization}发布官方动态，重点涉及「${subject}」，具体能力与范围请以原文为准。`,
    github: `${organization}的开源项目近期更新，主要涉及「${subject}」，可前往仓库查看改动。`,
    huggingface: `${organization}更新模型或资源「${subject}」，权重、文件与用法以模型页为准。`,
    arxiv: `这篇论文围绕「${subject}」展开研究，方法、实验与结论请查看论文原文。`,
  }[channel];
  return truncateChineseSummary(copy);
}

export function categoryFor(text: string): CategorySlug {
  const value = text.toLocaleLowerCase("zh-CN");
  if (/paper|research|arxiv|论文|研究|benchmark|evaluation/.test(value)) return "paper";
  if (/release|model|checkpoint|weights|llm|vlm|embedding|模型|权重|参数/.test(value)) return "ai-models";
  if (/api|app|agent|assistant|platform|sdk|cli|product|产品|应用|工具/.test(value)) return "ai-products";
  if (/guide|how to|tutorial|prompt|技巧|观点|访谈|analysis/.test(value)) return "tip";
  return "industry";
}

export function categoryLabel(slug: CategorySlug): string {
  return CATEGORY_DEFINITIONS.find((item) => item.slug === slug)?.label ?? "行业动态";
}

export function dedupeSignals(items: SignalItem[]): SignalItem[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = item.title
      .toLocaleLowerCase("zh-CN")
      .replace(/[^\p{L}\p{N}]+/gu, "")
      .slice(0, 72);
    if (!key || seen.has(key) || seen.has(item.url)) return false;
    seen.add(key);
    seen.add(item.url);
    return true;
  });
}

export function freshnessScore(publishedAt: string, now = new Date()): number {
  const hours = Math.max(0, (now.getTime() - safeDate(publishedAt).getTime()) / 3_600_000);
  if (hours <= 24) return 10;
  if (hours <= 72) return 8;
  if (hours <= 168) return 5;
  return 2;
}
