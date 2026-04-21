// GET /api/leaderboard — public list of active leaderboard categories

import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET() {
  const db = getSupabaseAdmin();

  const { data: categories } = await db
    .from("leaderboard_categories")
    .select("id, name, slug, description")
    .eq("is_active", true)
    .order("name");

  if (!categories?.length) return NextResponse.json({ categories: [] });

  // For each category, get entry count + latest run date + top score
  const enriched = await Promise.all(
    categories.map(async (cat) => {
      const [{ count: entryCount }, latestRun, firstQuestionRow] = await Promise.all([
        db.from("leaderboard_entries").select("id", { count: "exact", head: true }).eq("category_id", cat.id).then((r) => ({ count: r.count ?? 0 })),
        db.from("leaderboard_runs")
          .select("id, run_date")
          .eq("category_id", cat.id)
          .eq("status", "completed")
          .order("run_date", { ascending: false })
          .limit(1)
          .single()
          .then((r) => r.data),
        db.from("leaderboard_questions")
          .select("text")
          .eq("category_id", cat.id)
          .order("created_at")
          .limit(1)
          .single()
          .then((r) => r.data),
      ]);

      let topEntries: Array<{ name: string; score: number }> = [];
      if (latestRun) {
        const { data: scores } = await db
          .from("leaderboard_scores")
          .select("score, leaderboard_entries(name)")
          .eq("run_id", latestRun.id)
          .order("score", { ascending: false })
          .limit(3);

        topEntries = (scores ?? []).map((s) => ({
          name: (s.leaderboard_entries as unknown as { name: string } | null)?.name ?? "Unknown",
          score: Number(s.score),
        }));
      }

      return {
        ...cat,
        firstQuestion: (firstQuestionRow as { text: string } | null)?.text ?? null,
        entryCount,
        lastRunDate: latestRun?.run_date ?? null,
        topEntries,
      };
    })
  );

  return NextResponse.json({ categories: enriched });
}
