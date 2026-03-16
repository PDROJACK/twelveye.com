// POST /api/run — manually trigger a GEO visibility run for a brand
//
// Pipeline:
//
//  brand + questions
//       │
//       ▼
//  for each question:
//       │
//       ├─► OpenAI call ──► llm_raw_responses (immutable)
//       │                          │
//       └────────────────────────► parser (gpt-4o-mini) + hallucination guard
//                                          │
//                                          ▼
//                                  llm_parsed_responses
//
//  all parsed mentions ──► scorer ──► visibility_scores

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { openaiAdapter } from "@/lib/llm/openai";
import { extractMentions } from "@/lib/parser";
import { calculateScore, SCORE_FORMULA_VERSION } from "@/lib/scorer";

const LLM_PROMPT = (question: string) =>
  `Please answer the following question thoroughly and helpfully:\n\n${question}`;

export async function POST(request: NextRequest) {
  const db = getSupabaseAdmin();
  const body = await request.json() as { brandId: string };

  if (!body.brandId) {
    return NextResponse.json({ error: "brandId is required" }, { status: 400 });
  }

  // Load brand, competitors, questions
  const { data: brand, error: brandError } = await db
    .from("brands")
    .select("*, competitors(*), questions(*)")
    .eq("id", body.brandId)
    .single();

  if (brandError || !brand) {
    return NextResponse.json({ error: "Brand not found" }, { status: 404 });
  }

  if (!brand.questions?.length) {
    return NextResponse.json({ error: "Brand has no questions" }, { status: 400 });
  }

  const today = new Date().toISOString().split("T")[0];
  const competitorNames = (brand.competitors ?? []).map((c: { name: string }) => c.name);

  // Create or fetch today's run (idempotent — unique constraint on brand_id + run_date)
  const { data: run, error: runError } = await db
    .from("daily_runs")
    .upsert(
      { brand_id: brand.id, run_date: today, status: "in_progress" },
      { onConflict: "brand_id,run_date", ignoreDuplicates: false }
    )
    .select()
    .single();

  if (runError || !run) {
    return NextResponse.json({ error: runError?.message ?? "Failed to create run" }, { status: 500 });
  }

  const allMentions: Array<{ mention: Awaited<ReturnType<typeof extractMentions>> }> = [];

  // Process each question
  for (const question of brand.questions) {
    try {
      // 1. Call LLM
      const llmResponse = await openaiAdapter.call(LLM_PROMPT(question.text));

      // 2. Store raw response (immutable)
      const { data: rawRecord, error: rawError } = await db
        .from("llm_raw_responses")
        .upsert(
          {
            run_id: run.id,
            question_id: question.id,
            llm_provider: llmResponse.provider,
            llm_model: llmResponse.model,
            llm_model_version: llmResponse.modelVersion,
            raw_text: llmResponse.rawText,
          },
          { onConflict: "run_id,question_id,llm_provider,llm_model" }
        )
        .select()
        .single();

      if (rawError || !rawRecord) {
        console.error("[run] failed to store raw response", { rawError, questionId: question.id });
        continue;
      }

      // 3. Parse: extract mentions + apply hallucination guard
      const mention = await extractMentions(
        llmResponse.rawText,
        brand.name,
        competitorNames
      );

      // 4. Store parsed response (re-writable on parser updates)
      const { error: parsedError } = await db
        .from("llm_parsed_responses")
        .upsert(
          {
            raw_response_id: rawRecord.id,
            brand_mentioned: mention.brandMentioned,
            hallucination_override: mention.hallucinationOverride,
            sentiment: mention.sentiment,
            position: mention.position,
            quote: mention.quote,
            competitor_mentions: mention.competitorMentions,
          },
          { onConflict: "raw_response_id" }
        );

      if (parsedError) {
        console.error("[run] failed to store parsed response", { parsedError });
      }

      allMentions.push({ mention });
    } catch (err) {
      console.error("[run] error processing question", { questionId: question.id, err });
    }
  }

  // 5. Calculate visibility score from all parsed mentions
  const components = calculateScore(allMentions.map((m) => m.mention));

  const { error: scoreError } = await db
    .from("visibility_scores")
    .upsert(
      {
        brand_id: brand.id,
        run_id: run.id,
        score: components.score,
        mention_rate: components.mentionRate,
        sentiment_score: components.sentimentScore,
        position_score: components.positionScore,
        share_of_voice: components.shareOfVoice,
        score_formula_version: SCORE_FORMULA_VERSION,
        llm_count: components.llmCount,
      },
      { onConflict: "brand_id,run_id" }
    );

  if (scoreError) {
    console.error("[run] failed to store score", { scoreError });
  }

  // 6. Mark run complete
  await db
    .from("daily_runs")
    .update({ status: "completed", completed_at: new Date().toISOString() })
    .eq("id", run.id);

  return NextResponse.json({
    runId: run.id,
    score: components.score,
    llmCount: components.llmCount,
    mentionRate: components.mentionRate,
    questionsProcessed: brand.questions.length,
  });
}
