// GET /api/results?brandId=xxx[&runId=xxx]
// Returns the latest (or specific) run's scores and per-question LLM responses.
// Includes rawText and rawResponseId for expandable response detail.

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const brandId = request.nextUrl.searchParams.get("brandId");
  const runId = request.nextUrl.searchParams.get("runId");

  if (!brandId) {
    return NextResponse.json({ error: "brandId is required" }, { status: 400 });
  }

  const db = getSupabaseAdmin();

  let run: Record<string, unknown> | null = null;

  if (runId) {
    const { data } = await db
      .from("daily_runs")
      .select("*")
      .eq("id", runId)
      .eq("brand_id", brandId)
      .single();
    run = data;
  } else {
    // Latest completed run for this brand
    const { data } = await db
      .from("daily_runs")
      .select("*")
      .eq("brand_id", brandId)
      .eq("status", "completed")
      .order("run_date", { ascending: false })
      .limit(1)
      .single();
    run = data;
  }

  if (!run) {
    return NextResponse.json({ run: null, score: null, questions: [] });
  }

  // Visibility score for this run
  const { data: score } = await db
    .from("visibility_scores")
    .select("*")
    .eq("run_id", run.id)
    .single();

  // Fetch raw responses for this run
  const { data: rawResponses } = await db
    .from("llm_raw_responses")
    .select("*, questions(id, text)")
    .eq("run_id", run.id);

  // Fetch parsed responses separately (avoids FK join reliability issues)
  const rawIds = (rawResponses ?? []).map((r) => r.id as string);
  const { data: parsedResponses } = rawIds.length
    ? await db.from("llm_parsed_responses").select("*").in("raw_response_id", rawIds)
    : { data: [] };

  // Build lookup map: raw_response_id → parsed row
  const parsedMap = new Map<string, Record<string, unknown>>();
  for (const p of parsedResponses ?? []) {
    parsedMap.set((p as Record<string, unknown>).raw_response_id as string, p as Record<string, unknown>);
  }

  // Group by question
  const questionMap = new Map<string, { id: string; text: string; responses: unknown[] }>();

  for (const r of rawResponses ?? []) {
    const q = r.questions as { id: string; text: string } | null;
    if (!q) continue;

    if (!questionMap.has(q.id)) {
      questionMap.set(q.id, { id: q.id, text: q.text, responses: [] });
    }

    const parsed = parsedMap.get(r.id as string) ?? null;
    questionMap.get(q.id)!.responses.push({
      rawResponseId: r.id as string,
      provider: r.llm_provider,
      model: r.llm_model,
      rawText: r.raw_text ?? null,
      brandMentioned: parsed?.brand_mentioned ?? null,
      sentiment: parsed?.sentiment ?? null,
      position: parsed?.position ?? null,
      quote: parsed?.quote ?? null,
      competitorMentions: parsed?.competitor_mentions ?? [],
    });
  }

  return NextResponse.json({
    run: { id: run.id, runDate: run.run_date, status: run.status },
    score: score
      ? {
          score: (score as Record<string, unknown>).score,
          mentionRate: (score as Record<string, unknown>).mention_rate,
          sentimentScore: (score as Record<string, unknown>).sentiment_score,
          positionScore: (score as Record<string, unknown>).position_score,
          shareOfVoice: (score as Record<string, unknown>).share_of_voice,
          llmCount: (score as Record<string, unknown>).llm_count,
        }
      : null,
    questions: Array.from(questionMap.values()),
  });
}
