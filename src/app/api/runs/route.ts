// GET /api/runs?brandId=xxx
// Returns all runs for a brand, newest first, with their visibility score summary.

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const brandId = request.nextUrl.searchParams.get("brandId");
  if (!brandId) {
    return NextResponse.json({ error: "brandId is required" }, { status: 400 });
  }

  const db = getSupabaseAdmin();

  const { data: runs, error } = await db
    .from("daily_runs")
    .select("*, visibility_scores(*)")
    .eq("brand_id", brandId)
    .order("run_date", { ascending: false })
    .limit(90); // 3 months max

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const result = (runs ?? []).map((r) => {
    const score = (r.visibility_scores as unknown[])?.[0] as Record<string, unknown> | undefined;
    return {
      id: r.id as string,
      runDate: r.run_date as string,
      status: r.status as string,
      score: score?.score ?? null,
      mentionRate: score?.mention_rate ?? null,
      llmCount: score?.llm_count ?? null,
    };
  });

  return NextResponse.json({ runs: result });
}
