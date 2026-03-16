import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, getUser } from "@/lib/supabase/server";

export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getSupabaseAdmin();
  const { data: brands, error } = await db
    .from("brands")
    .select("*, competitors(*), questions(*)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ brands });
}

export async function POST(request: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getSupabaseAdmin();
  const body = await request.json() as {
    name: string;
    domain?: string;
    competitors?: Array<{ name: string; domain?: string }>;
    questions?: string[];
  };

  if (!body.name?.trim()) {
    return NextResponse.json({ error: "Brand name is required" }, { status: 400 });
  }

  const { data: brand, error: brandError } = await db
    .from("brands")
    .insert({ name: body.name.trim(), domain: body.domain ?? null, user_id: user.id })
    .select()
    .single();

  if (brandError || !brand) {
    return NextResponse.json({ error: brandError?.message ?? "Failed to create brand" }, { status: 500 });
  }

  if (body.competitors?.length) {
    const { error: compError } = await db.from("competitors").insert(
      body.competitors.map((c) => ({ brand_id: brand.id, name: c.name.trim(), domain: c.domain ?? null }))
    );
    if (compError) return NextResponse.json({ error: compError.message }, { status: 500 });
  }

  if (body.questions?.length) {
    const { error: qError } = await db.from("questions").insert(
      body.questions.filter((q) => q.trim()).map((q) => ({ brand_id: brand.id, text: q.trim() }))
    );
    if (qError) return NextResponse.json({ error: qError.message }, { status: 500 });
  }

  return NextResponse.json({ brand }, { status: 201 });
}
