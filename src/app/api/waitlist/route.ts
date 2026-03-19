import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const { email } = await req.json();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  console.log("Waitlist: inserting email", email);
  const { data, error } = await supabase
    .from("waitlist")
    .insert({ email: email.toLowerCase().trim() })
    .select();
  console.log("Waitlist: result", { data, error });

  if (error) {
    console.error("Waitlist insert error:", error);
    if (error.code === "23505") {
      // unique violation — already on the list
      return NextResponse.json({ message: "Already on the list" }, { status: 200 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ message: "Added to waitlist" }, { status: 201 });
}
