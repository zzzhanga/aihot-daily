import { XMLParser } from "fast-xml-parser";

export type FeedEntry = {
  title: string;
  url: string;
  summary: string;
  publishedAt?: string;
  author?: string;
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  cdataPropName: "#cdata",
  trimValues: true,
});

function list<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function text(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  if (!value || typeof value !== "object") return "";

  const record = value as Record<string, unknown>;
  return text(record["#text"] ?? record["#cdata"] ?? record.name ?? "");
}

function httpUrl(value: unknown): string | undefined {
  const candidate = text(value);
  if (!candidate) return undefined;

  try {
    const url = new URL(candidate);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function atomLink(value: unknown): string | undefined {
  for (const link of list(value)) {
    if (typeof link === "string") {
      const url = httpUrl(link);
      if (url) return url;
      continue;
    }
    if (!link || typeof link !== "object") continue;
    const record = link as Record<string, unknown>;
    const rel = text(record["@_rel"]);
    const url = httpUrl(record["@_href"]);
    if (url && (!rel || rel === "alternate")) return url;
  }
  return undefined;
}

function normalizeEntry(value: unknown, atom: boolean): FeedEntry | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  const title = text(item.title).replace(/\s+/g, " ").trim();
  const url = atom
    ? atomLink(item.link) ?? httpUrl(item.id)
    : httpUrl(item.link) ?? httpUrl(item.guid);
  if (!title || !url) return null;

  return {
    title,
    url,
    summary: text(item.description ?? item.summary ?? item.content ?? item["content:encoded"]),
    publishedAt: text(item.pubDate ?? item.published ?? item.updated ?? item.date) || undefined,
    author: text(item.author ?? item.creator ?? item["dc:creator"]) || undefined,
  };
}

export function parseFeed(xml: string): FeedEntry[] {
  const parsed = parser.parse(xml) as Record<string, unknown>;
  const rss = parsed.rss as Record<string, unknown> | undefined;
  const channel = rss?.channel as Record<string, unknown> | undefined;
  if (channel) {
    return list(channel.item)
      .map((entry) => normalizeEntry(entry, false))
      .filter((entry): entry is FeedEntry => entry !== null);
  }

  const feed = parsed.feed as Record<string, unknown> | undefined;
  return list(feed?.entry)
    .map((entry) => normalizeEntry(entry, true))
    .filter((entry): entry is FeedEntry => entry !== null);
}

export async function fetchFeed(url: string, fresh = false): Promise<FeedEntry[]> {
  const cacheOptions: RequestInit & { next?: { revalidate: number } } = fresh
    ? { cache: "no-store" }
    : { next: { revalidate: 30 * 60 } };
  const response = await fetch(url, {
    ...cacheOptions,
    headers: {
      Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml",
      "User-Agent": "AIHotDaily/1.0 (+https://github.com/zzzhanga/aihot-daily)",
    },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`Feed returned ${response.status}`);
  return parseFeed(await response.text());
}
