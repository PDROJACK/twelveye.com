import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";
  const oauthError = searchParams.get("error");

  console.error("[AuthCallback] Raw URL:", request.url);
  console.error("[AuthCallback] nextUrl:", request.nextUrl.toString());
  console.error("[AuthCallback] Received:", { code: !!code, next, origin, oauthError });

  if (oauthError) {
    console.error("[AuthCallback] OAuth error from provider:", oauthError);
    return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(oauthError)}`, origin));
  }

  if (code) {
    console.error("[AuthCallback] Exchanging code for session");
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: (cookiesToSet) => {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          },
        },
      }
    );

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      console.error("[AuthCallback] Session exchange successful, user:", data?.user?.id);
      console.error("[AuthCallback] Redirecting to:", new URL(next, origin).toString());
      return NextResponse.redirect(new URL(next, origin));
    }
    console.error("[AuthCallback] Exchange error:", error.message);
    return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(error.message)}`, origin));
  }

  console.error("[AuthCallback] No code provided");
  return NextResponse.redirect(new URL("/login?error=no_code", origin));
}
