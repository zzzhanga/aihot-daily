import { getDailyReport, normalizeRequestedDate } from "@/lib/aihot";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawDate = url.searchParams.get("date") ?? undefined;
  const date = normalizeRequestedDate(rawDate);

  if (rawDate && !date) {
    return Response.json(
      { message: "date 必须是有效的 YYYY-MM-DD 日期" },
      { status: 400 },
    );
  }

  try {
    const report = await getDailyReport({
      date,
      fresh: url.searchParams.get("fresh") === "1",
    });
    return Response.json(report, {
      headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" },
    });
  } catch (error) {
    return Response.json(
      {
        message: "AI HOT 暂时无法生成日报，请稍后重试。",
        detail: error instanceof Error ? error.message : undefined,
      },
      { status: 503 },
    );
  }
}
