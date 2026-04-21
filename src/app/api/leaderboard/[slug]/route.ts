// GET /api/leaderboard/[slug] — public leaderboard data for a category
// Returns latest run scores + per-LLM scores + 30-day history per entry

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const db = getSupabaseAdmin();

  const { data: category } = await db
    .from("leaderboard_categories")
    .select("id, name, slug, description")
    .eq("slug", slug)
    .eq("is_active", true)
    .single();

  if (!category) return NextResponse.json({ error: "Category not found" }, { status: 404 });

  // Questions for this category
  const { data: questionsData } = await db
    .from("leaderboard_questions")
    .select("id, text")
    .eq("category_id", category.id)
    .order("created_at");

  const questions = (questionsData ?? []).map((q) => q.text as string);

  // Latest completed run
  const { data: latestRun } = await db
    .from("leaderboard_runs")
    .select("id, run_date")
    .eq("category_id", category.id)
    .eq("status", "completed")
    .order("run_date", { ascending: false })
    .limit(1)
    .single();

  // All entries
  const { data: entries } = await db
    .from("leaderboard_entries")
    .select("id, name, domain")
    .eq("category_id", category.id)
    .order("name");

  // Aggregate scores (for overall ranking)
  let rankings: Array<{
    entryId: string; name: string; domain: string | null;
    score: number; mentionRate: number; sentimentScore: number;
    positionScore: number; shareOfVoice: number; llmCount: number;
  }> = [];

  // Per-LLM scores: entryId → { [provider]: score }
  let llmScores: Record<string, Record<string, number>> = {};

  if (latestRun && entries) {
    const { data: scores } = await db
      .from("leaderboard_scores")
      .select("*, leaderboard_entries(id, name, domain)")
      .eq("run_id", latestRun.id)
      .order("score", { ascending: false });

    rankings = (scores ?? []).map((s) => {
      const entry = s.leaderboard_entries as { id: string; name: string; domain: string | null } | null;
      return {
        entryId:        entry?.id ?? s.entry_id,
        name:           entry?.name ?? "Unknown",
        domain:         entry?.domain ?? null,
        score:          Number(s.score),
        mentionRate:    Number(s.mention_rate),
        sentimentScore: Number(s.sentiment_score),
        positionScore:  Number(s.position_score),
        shareOfVoice:   Number(s.share_of_voice),
        llmCount:       Number(s.llm_count),
      };
    });

    // Try to fetch per-LLM scores — table may not exist yet, fail silently
    try {
      const { data: perLlm } = await db
        .from("leaderboard_llm_scores")
        .select("entry_id, llm_provider, score")
        .eq("run_id", latestRun.id);

      if (perLlm?.length) {
        for (const row of perLlm) {
          if (!llmScores[row.entry_id]) llmScores[row.entry_id] = {};
          llmScores[row.entry_id]![row.llm_provider] = Number(row.score);
        }
      }
    } catch {
      // leaderboard_llm_scores table not yet created — grid will show dashes
    }
  }

  // 30-day history per entry (for sparklines)
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
  const { data: runs30 } = await db
    .from("leaderboard_runs")
    .select("id, run_date")
    .eq("category_id", category.id)
    .eq("status", "completed")
    .gte("run_date", thirtyDaysAgo!)
    .order("run_date", { ascending: true });

  let history: Array<{ runDate: string; scores: Array<{ entryId: string; score: number }> }> = [];
  if (runs30?.length) {
    history = await Promise.all(
      runs30.map(async (run) => {
        const { data: scores } = await db
          .from("leaderboard_scores")
          .select("entry_id, score")
          .eq("run_id", run.id);
        return {
          runDate: run.run_date,
          scores: (scores ?? []).map((s) => ({ entryId: s.entry_id, score: Number(s.score) })),
        };
      })
    );
  }

  return NextResponse.json({
    category,
    questions,
    lastRunDate: latestRun?.run_date ?? null,
    rankings,
    llmScores,
    history,
    totalEntries: entries?.length ?? 0,
  });
}
