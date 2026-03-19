// POST /api/run — manually trigger a GEO visibility run for a brand
//
// Pipeline:
//
//  brand + questions
//       │
//       ▼
//  for each question:
//       │
//       ├─► ChatGPT call ──┐
//       ├─► Gemini call ───┤
//       ├─► Claude call ───┼──► llm_raw_responses (immutable)
//       └─► Perplexity ───┘          │
//                                    ▼
//                         parser (gpt-4o) + hallucination guard (cleanText)
//                                    │
//                                    ▼
//                           llm_parsed_responses
//
//  all parsed mentions ──► scorer ──► visibility_scores

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, getUser } from "@/lib/supabase/server";
import { chatgptWebAdapter } from "@/lib/llm/chatgpt-web";
import { geminiAdapter } from "@/lib/llm/gemini";
import { claudeWebAdapter } from "@/lib/llm/claude-web";
import { perplexityAdapter } from "@/lib/llm/perplexity";
import type { LLMAdapter } from "@/lib/llm/types";
import { extractMentions } from "@/lib/parser";
import { calculateScore, SCORE_FORMULA_VERSION } from "@/lib/scorer";

const ALL_ADAPTERS: LLMAdapter[] = [
  chatgptWebAdapter,
  geminiAdapter,
  claudeWebAdapter,
  perplexityAdapter,
];

// Filter adapters by ENABLED_LLMS env var (comma-separated provider names).
// If unset, all adapters run.
function getEnabledAdapters(): LLMAdapter[] {
  const raw = process.env.ENABLED_LLMS;
  if (!raw) return ALL_ADAPTERS;
  const enabled = new Set(raw.split(",").map((s) => s.trim().toLowerCase()));
  return ALL_ADAPTERS.filter((a) => enabled.has(a.provider));
}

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

  // Rate limit: 1 run per day per account (exempt: pdthedev@gmail.com)
  const user = await getUser();
  const unlimitedEmails = (process.env.UNLIMITED_RUN_EMAILS ?? "").split(",").map(s => s.trim()).filter(Boolean);
  if (!unlimitedEmails.includes(user?.email ?? "")) {
    const { data: existingRun } = await db
      .from("daily_runs")
      .select("id")
      .eq("brand_id", brand.id)
      .eq("run_date", today)
      .maybeSingle();

    if (existingRun) {
      return NextResponse.json(
        { error: "Daily run limit reached. Only 1 run per day is allowed." },
        { status: 429 }
      );
    }
  }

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

  const adapters = getEnabledAdapters();

  // Process each question across enabled LLMs
  for (const question of brand.questions) {
    // Fan out to all enabled adapters in parallel
    const adapterResults = await Promise.allSettled(
      adapters.map(async (adapter) => {
        // 1. Call LLM
        const llmResponse = await adapter.call(LLM_PROMPT(question.text));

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
          console.error("[run] failed to store raw response", {
            rawError,
            questionId: question.id,
            provider: llmResponse.provider,
          });
          return;
        }

        // 3. Parse: extract mentions + apply hallucination guard on cleanText
        const mention = await extractMentions(
          llmResponse.rawText,
          llmResponse.cleanText,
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

        return mention;
      })
    );

    // Collect successful mentions
    for (const result of adapterResults) {
      if (result.status === "fulfilled" && result.value) {
        allMentions.push({ mention: result.value });
      } else if (result.status === "rejected") {
        console.error("[run] adapter error", { questionId: question.id, reason: result.reason });
      }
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
