// POST /api/admin/leaderboard/run — trigger a leaderboard run for a category
//
// Protected by LEADERBOARD_ADMIN_KEY env var.
// Body: { slug: string }
//
// Pipeline:
//   category questions
//        │
//        ▼
//   for each question → fan out to all enabled LLMs (parallel)
//        │
//        ▼
//   extractLeaderboardMentions(response, allEntryNames)  ← single analyser call
//        │
//        ▼
//   aggregate per entry (overall) + per entry per LLM → calculateScore
//        │
//        ▼
//   leaderboard_scores (overall) + leaderboard_llm_scores (per LLM)

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { chatgptWebAdapter } from "@/lib/llm/chatgpt-web";
import { geminiAdapter } from "@/lib/llm/gemini";
import { claudeWebAdapter } from "@/lib/llm/claude-web";
import type { LLMAdapter } from "@/lib/llm/types";
import { extractLeaderboardMentions } from "@/lib/parser/leaderboard";
import { calculateScore } from "@/lib/scorer";
import type { ParsedMention } from "@/lib/parser";

const ALL_ADAPTERS: LLMAdapter[] = [chatgptWebAdapter, geminiAdapter, claudeWebAdapter];

function getEnabledAdapters(): LLMAdapter[] {
  const raw = process.env.ENABLED_LLMS;
  if (!raw) return ALL_ADAPTERS;
  const enabled = new Set(raw.split(",").map((s) => s.trim().toLowerCase()));
  return ALL_ADAPTERS.filter((a) => enabled.has(a.provider));
}

function isAdmin(req: NextRequest): boolean {
  const adminKey = process.env.LEADERBOARD_ADMIN_KEY;
  if (!adminKey) return false;
  const auth = req.headers.get("x-admin-key") ?? req.nextUrl.searchParams.get("adminKey");
  return auth === adminKey;
}

const PROMPT = (question: string) =>
  `Please answer the following question thoroughly and helpfully:\n\n${question}`;

export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { slug } = (await req.json()) as { slug: string };
  if (!slug) return NextResponse.json({ error: "slug is required" }, { status: 400 });

  const db = getSupabaseAdmin();

  // Load category + questions + entries
  const { data: category } = await db
    .from("leaderboard_categories")
    .select("*, leaderboard_questions(*), leaderboard_entries(*)")
    .eq("slug", slug)
    .eq("is_active", true)
    .single();

  if (!category) return NextResponse.json({ error: "Category not found" }, { status: 404 });

  const questions = (category.leaderboard_questions ?? []) as Array<{ id: string; text: string }>;
  const entries   = (category.leaderboard_entries   ?? []) as Array<{ id: string; name: string }>;

  if (!questions.length) return NextResponse.json({ error: "Category has no questions" }, { status: 400 });
  if (!entries.length)   return NextResponse.json({ error: "Category has no entries" },   { status: 400 });

  const today = new Date().toISOString().split("T")[0]!;
  const entryNames = entries.map((e) => e.name);

  // Create or re-use today's run
  const { data: run, error: runError } = await db
    .from("leaderboard_runs")
    .upsert({ category_id: category.id, run_date: today, status: "in_progress" }, { onConflict: "category_id,run_date" })
    .select("id")
    .single();

  if (runError || !run) {
    return NextResponse.json({ error: runError?.message ?? "Failed to create run" }, { status: 500 });
  }

  const adapters = getEnabledAdapters();

  // mentionsByEntry[entryId] = ParsedMention[] (all LLMs, all questions — for overall score)
  const mentionsByEntry = new Map<string, ParsedMention[]>(entries.map((e) => [e.id, []]));

  // mentionsByEntryAndLlm[entryId][provider] = ParsedMention[] (per-LLM score)
  const mentionsByEntryAndLlm = new Map<string, Map<string, ParsedMention[]>>(
    entries.map((e) => [e.id, new Map(adapters.map((a) => [a.provider, []]))])
  );

  for (const question of questions) {
    const adapterResults = await Promise.allSettled(
      adapters.map((adapter) => adapter.call(PROMPT(question.text)))
    );

    for (const result of adapterResults) {
      if (result.status === "rejected") {
        console.error("[leaderboard-run] adapter error", { question: question.text, reason: result.reason });
        continue;
      }

      const llmResponse = result.value;
      const provider = llmResponse.provider;

      const mentions = await extractLeaderboardMentions(llmResponse.rawText, entryNames).catch((err) => {
        console.error("[leaderboard-run] parser error", err);
        return null;
      });
      if (!mentions) continue;

      // Distribute mentions into per-entry ParsedMention format
      for (const entry of entries) {
        const mention = mentions.find((m) => m.entryName.toLowerCase() === entry.name.toLowerCase());
        if (!mention) continue;

        // competitorMentions = all OTHER entries mentioned in this same response
        const competitorMentions = mentions
          .filter((m) => m.entryName !== entry.name && m.mentioned)
          .map((m) => ({ name: m.entryName, position: m.position }));

        const parsedMention: ParsedMention = {
          brandMentioned:        mention.mentioned,
          hallucinationOverride: false,
          sentiment:             mention.sentiment,
          position:              mention.position,
          quote:                 mention.quote,
          competitorMentions,
        };

        mentionsByEntry.get(entry.id)!.push(parsedMention);
        mentionsByEntryAndLlm.get(entry.id)?.get(provider)?.push(parsedMention);
      }
    }
  }

  // Calculate and store overall scores
  for (const entry of entries) {
    const mentions = mentionsByEntry.get(entry.id) ?? [];
    const components = calculateScore(mentions);

    const { error: scoreError } = await db
      .from("leaderboard_scores")
      .upsert(
        {
          run_id:          run.id,
          entry_id:        entry.id,
          score:           components.score,
          mention_rate:    components.mentionRate,
          sentiment_score: components.sentimentScore,
          position_score:  components.positionScore,
          share_of_voice:  components.shareOfVoice,
          llm_count:       components.llmCount,
        },
        { onConflict: "run_id,entry_id" }
      );

    if (scoreError) console.error("[leaderboard-run] failed to store score for", entry.name, scoreError);
  }

  // Calculate and store per-LLM scores
  const llmScoreRows: Array<{ run_id: string; entry_id: string; llm_provider: string; score: number }> = [];
  for (const entry of entries) {
    const byLlm = mentionsByEntryAndLlm.get(entry.id);
    if (!byLlm) continue;
    for (const [provider, mentions] of byLlm) {
      const { score } = calculateScore(mentions);
      llmScoreRows.push({ run_id: run.id, entry_id: entry.id, llm_provider: provider, score });
    }
  }

  if (llmScoreRows.length) {
    const { error: llmScoreError } = await db
      .from("leaderboard_llm_scores")
      .upsert(llmScoreRows, { onConflict: "run_id,entry_id,llm_provider" });
    if (llmScoreError) console.error("[leaderboard-run] failed to store LLM scores", llmScoreError);
  }

  // Mark complete
  await db.from("leaderboard_runs").update({ status: "completed", completed_at: new Date().toISOString() }).eq("id", run.id);

  return NextResponse.json({
    runId:      run.id,
    categoryId: category.id,
    entries:    entries.length,
    questions:  questions.length,
    adapters:   adapters.length,
  });
}
