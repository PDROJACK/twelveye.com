import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";
  const oauthError = searchParams.get("error");

  // Use x-forwarded-host in production (Vercel's internal URL != public URL)
  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocalhost = (forwardedHost ?? origin).includes("localhost");
  const host = forwardedHost ? `${isLocalhost ? "http" : "https"}://${forwardedHost}` : origin;

  console.error("[AuthCallback] origin:", origin);
  console.error("[AuthCallback] forwardedHost:", forwardedHost);
  console.error("[AuthCallback] host:", host);
  console.error("[AuthCallback] Received:", { code: !!code, next, oauthError });

  if (oauthError) {
    console.error("[AuthCallback] OAuth error:", oauthError);
    return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(oauthError)}`, host));
  }

  if (code) {
    console.error("[AuthCallback] Exchanging code for session");
    const cookieStore = await cookies();

    // Capture cookies supabase wants to set so we can attach them to the redirect response
    const pendingCookies: Array<{ name: string; value: string; options: Record<string, unknown> }> = [];

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: (cookiesToSet) => {
            cookiesToSet.forEach((c) => pendingCookies.push(c));
          },
        },
      }
    );

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Ensure a profile row exists for OAuth users (trigger may not have run)
      if (data?.user) {
        const { data: existing } = await supabase
          .from("profiles")
          .select("id")
          .eq("id", data.user.id)
          .single();
        if (!existing) {
          await supabase.from("profiles").insert({
            id: data.user.id,
            email: data.user.email,
            full_name: data.user.user_metadata?.full_name ?? data.user.email?.split("@")[0] ?? "",
          });
        }
      }
      console.error("[AuthCallback] Success, user:", data?.user?.id, "session:", !!data?.session, "cookies to set:", pendingCookies.length);
      const response = NextResponse.redirect(new URL(next, host));
      // Attach session cookies to the redirect so the browser stores them before hitting /dashboard
      pendingCookies.forEach(({ name, value, options }) => {
        response.cookies.set(name, value, options as Parameters<typeof response.cookies.set>[2]);
      });
      return response;
    }
    console.error("[AuthCallback] Exchange error:", error.message);
    return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(error.message)}`, host));
  }

  console.error("[AuthCallback] No code");
  return NextResponse.redirect(new URL("/login?error=no_code", host));
}
