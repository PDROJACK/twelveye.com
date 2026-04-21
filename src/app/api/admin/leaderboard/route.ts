// POST /api/admin/leaderboard — create or update a leaderboard category
//
// Protected by LEADERBOARD_ADMIN_KEY env var.
//
// Body:
// {
//   name: string,
//   slug: string,
//   description?: string,
//   questions: string[],
//   entries: Array<{ name: string, domain?: string }>
// }

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

function isAdmin(req: NextRequest): boolean {
  const adminKey = process.env.LEADERBOARD_ADMIN_KEY;
  if (!adminKey) return false;
  const auth = req.headers.get("x-admin-key") ?? req.nextUrl.searchParams.get("adminKey");
  return auth === adminKey;
}

export async function POST(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json() as {
    name: string;
    slug: string;
    description?: string;
    questions: string[];
    entries: Array<{ name: string; domain?: string }>;
  };

  if (!body.name || !body.slug || !body.questions?.length || !body.entries?.length) {
    return NextResponse.json({ error: "name, slug, questions and entries are required" }, { status: 400 });
  }

  const db = getSupabaseAdmin();

  // Upsert category
  const { data: category, error: catError } = await db
    .from("leaderboard_categories")
    .upsert({
      name: body.name,
      slug: body.slug,
      description: body.description ?? null,
    }, { onConflict: "slug" })
    .select("id")
    .single();

  if (catError || !category) {
    return NextResponse.json({ error: catError?.message ?? "Failed to create category" }, { status: 500 });
  }

  // Replace questions
  await db.from("leaderboard_questions").delete().eq("category_id", category.id);
  const { error: qError } = await db.from("leaderboard_questions").insert(
    body.questions.map((text) => ({ category_id: category.id, text }))
  );
  if (qError) return NextResponse.json({ error: qError.message }, { status: 500 });

  // Upsert entries (by name within this category)
  for (const entry of body.entries) {
    await db.from("leaderboard_entries").upsert(
      { category_id: category.id, name: entry.name, domain: entry.domain ?? null },
      { onConflict: "id" }
    );
  }

  // Fetch final state
  const { data: entries } = await db.from("leaderboard_entries").select("*").eq("category_id", category.id);
  const { data: questions } = await db.from("leaderboard_questions").select("*").eq("category_id", category.id);

  return NextResponse.json({ categoryId: category.id, slug: body.slug, entries, questions });
}

// GET /api/admin/leaderboard — list all categories with entry/question counts
export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = getSupabaseAdmin();
  const { data } = await db
    .from("leaderboard_categories")
    .select("*, leaderboard_entries(id), leaderboard_questions(id)")
    .order("created_at", { ascending: false });
  return NextResponse.json({ categories: data ?? [] });
}
