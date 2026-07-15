import { getFirstPartyReport } from "@/lib/first-party";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const report = await getFirstPartyReport({ fresh: url.searchParams.get("fresh") === "1" });
  return Response.json(report, {
    headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" },
  });
}
