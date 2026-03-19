// GET /api/share/[token] — public, no auth required
// Returns brand info + run results for a shared report token

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const db = getSupabaseAdmin();

  // Look up the shared report
  const { data: share } = await db
    .from("shared_reports")
    .select("run_id, brand_id")
    .eq("id", token)
    .single();

  if (!share) return NextResponse.json({ error: "Report not found" }, { status: 404 });

  // Fetch brand
  const { data: brand } = await db
    .from("brands")
    .select("id, name, domain")
    .eq("id", share.brand_id)
    .single();

  // Fetch run
  const { data: run } = await db
    .from("daily_runs")
    .select("id, run_date, status")
    .eq("id", share.run_id)
    .single();

  if (!run) return NextResponse.json({ error: "Run not found" }, { status: 404 });

  // Fetch score
  const { data: score } = await db
    .from("visibility_scores")
    .select("*")
    .eq("run_id", run.id)
    .single();

  // Fetch raw responses
  const { data: rawResponses } = await db
    .from("llm_raw_responses")
    .select("*, questions(id, text)")
    .eq("run_id", run.id);

  // Fetch parsed responses
  const rawIds = (rawResponses ?? []).map((r) => r.id as string);
  const { data: parsedResponses } = rawIds.length
    ? await db.from("llm_parsed_responses").select("*").in("raw_response_id", rawIds)
    : { data: [] };

  const parsedMap = new Map<string, Record<string, unknown>>();
  for (const p of parsedResponses ?? []) {
    parsedMap.set((p as Record<string, unknown>).raw_response_id as string, p as Record<string, unknown>);
  }

  const questionMap = new Map<string, { id: string; text: string; responses: unknown[] }>();
  for (const r of rawResponses ?? []) {
    const q = r.questions as { id: string; text: string } | null;
    if (!q) continue;
    if (!questionMap.has(q.id)) questionMap.set(q.id, { id: q.id, text: q.text, responses: [] });
    const parsed = parsedMap.get(r.id as string) ?? null;
    questionMap.get(q.id)!.responses.push({
      provider: r.llm_provider,
      model: r.llm_model,
      brandMentioned: parsed?.brand_mentioned ?? null,
      sentiment: parsed?.sentiment ?? null,
      position: parsed?.position ?? null,
      quote: parsed?.quote ?? null,
    });
  }

  return NextResponse.json({
    brand,
    run: { id: run.id, runDate: run.run_date, status: run.status },
    score: score ? {
      score: (score as Record<string, unknown>).score,
      mentionRate: (score as Record<string, unknown>).mention_rate,
      sentimentScore: (score as Record<string, unknown>).sentiment_score,
      positionScore: (score as Record<string, unknown>).position_score,
      shareOfVoice: (score as Record<string, unknown>).share_of_voice,
      llmCount: (score as Record<string, unknown>).llm_count,
    } : null,
    questions: Array.from(questionMap.values()),
  });
}
