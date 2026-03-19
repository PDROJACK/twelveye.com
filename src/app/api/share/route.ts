// POST /api/share — create a shareable link for a run
// Body: { runId: string, brandId: string }
// Returns: { token: string, url: string }

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, getUser } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { runId, brandId } = (await req.json()) as { runId: string; brandId: string };
  if (!runId || !brandId) return NextResponse.json({ error: "runId and brandId are required" }, { status: 400 });

  const db = getSupabaseAdmin();

  // Verify brand belongs to this user
  const { data: brand } = await db
    .from("brands")
    .select("id")
    .eq("id", brandId)
    .eq("user_id", user.id)
    .single();

  if (!brand) return NextResponse.json({ error: "Brand not found" }, { status: 404 });

  // Upsert: one share token per run (idempotent)
  const { data: share, error } = await db
    .from("shared_reports")
    .upsert({ run_id: runId, brand_id: brandId }, { onConflict: "run_id" })
    .select("id")
    .single();

  if (error || !share) {
    console.error("[share] failed to create share", error);
    return NextResponse.json({ error: "Failed to create share link" }, { status: 500 });
  }

  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return NextResponse.json({ token: share.id, url: `${base}/share/${share.id}` });
}
