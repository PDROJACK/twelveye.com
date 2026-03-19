/**
 * Runs the Claude consumer pipeline for ALL brands via Anthropic API + web search.
 * No browser, no sessions — scales to any number of customers.
 *
 * Run manually:   npm run chatgpt:run
 * Scheduled via:  npm run chatgpt:cron
 */
import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { createClient } from "@supabase/supabase-js";
import { claudeWebAdapter } from "../src/lib/llm/claude-web";
import { extractMentions } from "../src/lib/parser";
import { calculateScore, SCORE_FORMULA_VERSION } from "../src/lib/scorer";

const ts = () => new Date().toISOString();

function log(level: "info" | "error" | "warn", ...args: unknown[]) {
  const prefix = { info: "ℹ", error: "✗", warn: "⚠" }[level];
  console[level === "info" ? "log" : level](`[${ts()}] ${prefix}`, ...args);
}

function getDB() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase env vars");
  return createClient(url, key);
}

async function runBrand(
  db: ReturnType<typeof getDB>,
  brand: {
    id: string;
    name: string;
    competitors: Array<{ name: string }>;
    questions: Array<{ id: string; text: string }>;
  }
) {
  const today = new Date().toISOString().split("T")[0];
  const competitorNames = brand.competitors.map((c) => c.name);

  log("info", `━━ Brand: "${brand.name}" | ${brand.questions.length} questions | ${competitorNames.length} competitors`);

  // Create / resume today's run
  const { data: run, error: runError } = await db
    .from("daily_runs")
    .upsert(
      { brand_id: brand.id, run_date: today, status: "in_progress" },
      { onConflict: "brand_id,run_date", ignoreDuplicates: false }
    )
    .select()
    .single();

  if (runError || !run) {
    log("error", `Failed to create daily run for "${brand.name}":`, runError?.message);
    return;
  }
  log("info", `  Run ID: ${run.id} (${today})`);

  const allMentions = [];
  let questionIdx = 0;

  for (const question of brand.questions) {
    questionIdx++;
    log("info", `  [${questionIdx}/${brand.questions.length}] "${question.text.slice(0, 80)}${question.text.length > 80 ? "…" : ""}"`);

    try {
      // 1. Query Claude (web-grounded)
      log("info", `    → Querying ${claudeWebAdapter.provider}/${claudeWebAdapter.model}...`);
      const t0 = Date.now();
      const llmResponse = await claudeWebAdapter.call(question.text);
      log("info", `    ✓ Response received (${Date.now() - t0}ms, ${llmResponse.rawText.length} chars)`);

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
        log("error", `    Failed to store raw response:`, rawError?.message);
        continue;
      }
      log("info", `    ✓ Raw response stored (id: ${rawRecord.id})`);

      // 3. Parse mentions
      log("info", `    → Parsing mentions for "${brand.name}"...`);
      const mention = await extractMentions(llmResponse.rawText, llmResponse.cleanText, brand.name, competitorNames);
      log("info", `    ✓ Parsed — mentioned=${mention.brandMentioned} sentiment=${mention.sentiment ?? "n/a"} position=${mention.position ?? "n/a"}`);

      if (mention.hallucinationOverride) {
        log("warn", `    Hallucination detected — parser said yes, indexOf said no`);
      }
      if (mention.competitorMentions.length > 0) {
        log("info", `    Competitors found: ${mention.competitorMentions.map((c) => c.name).join(", ")}`);
      }

      // 4. Store parsed response
      const { error: parsedError } = await db.from("llm_parsed_responses").upsert(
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
        log("error", `    Failed to store parsed response:`, parsedError.message);
      } else {
        log("info", `    ✓ Parsed response stored`);
      }

      allMentions.push(mention);
    } catch (err) {
      log("error", `    Question failed:`, err instanceof Error ? err.message : err);
    }
  }

  // 5. Score
  const components = calculateScore(allMentions);
  log("info", `  → Scoring: mention_rate=${components.mentionRate}% sentiment=${components.sentimentScore} sov=${components.shareOfVoice}%`);

  const { error: scoreError } = await db.from("visibility_scores").upsert(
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
    log("error", `  Failed to store score:`, scoreError.message);
  }

  await db
    .from("daily_runs")
    .update({ status: "completed", completed_at: new Date().toISOString() })
    .eq("id", run.id);

  log("info", `  ✓ "${brand.name}" complete — score=${components.score}/100`);
}

export async function runAll() {
  log("info", "══════════════════════════════════════════");
  log("info", "Claude consumer runner starting");
  log("info", "══════════════════════════════════════════");

  const db = getDB();

  const { data: brands, error } = await db
    .from("brands")
    .select("*, competitors(*), questions(*)");

  if (error) {
    log("error", "Failed to load brands:", error.message);
    return;
  }
  if (!brands?.length) {
    log("warn", "No brands found — nothing to do");
    return;
  }

  const active = brands.filter((b) => b.questions?.length > 0);
  const skipped = brands.length - active.length;

  log("info", `Brands: ${active.length} active, ${skipped} skipped (no questions)`);

  for (const brand of brands) {
    if (!brand.questions?.length) {
      log("warn", `Skipping "${brand.name}" — no questions`);
      continue;
    }
    await runBrand(db, brand);
  }

  log("info", "══════════════════════════════════════════");
  log("info", `All ${active.length} brand(s) complete`);
  log("info", "══════════════════════════════════════════");
}

if (require.main === module) {
  runAll().catch((err) => {
    log("error", "Fatal error:", err);
    process.exit(1);
  });
}
