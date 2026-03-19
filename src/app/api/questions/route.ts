// POST   /api/questions        — add a question to a brand
// PATCH  /api/questions        — update question text
// DELETE /api/questions?id=xxx — delete a question

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, getUser } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { brandId, text } = await request.json() as { brandId?: string; text?: string };
  if (!brandId || !text?.trim()) {
    return NextResponse.json({ error: "brandId and text are required" }, { status: 400 });
  }

  const db = getSupabaseAdmin();

  // Verify brand belongs to user
  const { data: brand } = await db
    .from("brands")
    .select("id")
    .eq("id", brandId)
    .eq("user_id", user.id)
    .single();

  if (!brand) return NextResponse.json({ error: "Brand not found" }, { status: 404 });

  const { data: question, error } = await db
    .from("questions")
    .insert({ brand_id: brandId, text: text.trim() })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ question }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, text } = await request.json() as { id?: string; text?: string };
  if (!id || !text?.trim()) {
    return NextResponse.json({ error: "id and text are required" }, { status: 400 });
  }

  const db = getSupabaseAdmin();

  // Verify ownership via brand join
  const { data: existing } = await db
    .from("questions")
    .select("id, brands!inner(user_id)")
    .eq("id", id)
    .single();

  const brand = (existing?.brands as unknown as { user_id: string } | null);
  if (!existing || brand?.user_id !== user.id) {
    return NextResponse.json({ error: "Question not found" }, { status: 404 });
  }

  const { data: question, error } = await db
    .from("questions")
    .update({ text: text.trim() })
    .eq("id", id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ question });
}

export async function DELETE(request: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  const db = getSupabaseAdmin();

  // Verify ownership via brand join
  const { data: existing } = await db
    .from("questions")
    .select("id, brands!inner(user_id)")
    .eq("id", id)
    .single();

  const brand = (existing?.brands as unknown as { user_id: string } | null);
  if (!existing || brand?.user_id !== user.id) {
    return NextResponse.json({ error: "Question not found" }, { status: 404 });
  }

  const { error } = await db.from("questions").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
