// GET /api/results?brandId=xxx
// Returns the latest run's scores and per-question LLM responses for a brand.

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const brandId = request.nextUrl.searchParams.get("brandId");
  if (!brandId) {
    return NextResponse.json({ error: "brandId is required" }, { status: 400 });
  }

  const db = getSupabaseAdmin();

  // Latest completed run for this brand
  const { data: run, error: runError } = await db
    .from("daily_runs")
    .select("*")
    .eq("brand_id", brandId)
    .eq("status", "completed")
    .order("run_date", { ascending: false })
    .limit(1)
    .single();

  if (runError || !run) {
    return NextResponse.json({ run: null, score: null, questions: [] });
  }

  // Visibility score for this run
  const { data: score } = await db
    .from("visibility_scores")
    .select("*")
    .eq("run_id", run.id)
    .single();

  // All raw responses for this run, with parsed mentions
  const { data: rawResponses } = await db
    .from("llm_raw_responses")
    .select(`*, llm_parsed_responses(*), questions(id, text)`)
    .eq("run_id", run.id);

  // Group by question
  const questionMap = new Map<string, { id: string; text: string; responses: unknown[] }>();

  for (const r of rawResponses ?? []) {
    const q = r.questions;
    if (!q) continue;

    if (!questionMap.has(q.id)) {
      questionMap.set(q.id, { id: q.id, text: q.text, responses: [] });
    }

    const parsed = r.llm_parsed_responses?.[0] ?? null;
    questionMap.get(q.id)!.responses.push({
      provider: r.llm_provider,
      model: r.llm_model,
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
          score: score.score,
          mentionRate: score.mention_rate,
          sentimentScore: score.sentiment_score,
          positionScore: score.position_score,
          shareOfVoice: score.share_of_voice,
          llmCount: score.llm_count,
        }
      : null,
    questions: Array.from(questionMap.values()),
  });
}
