"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { getURL } from "@/lib/url";

const FONT_MONO = "'JetBrains Mono', monospace";

const C = {
  base: "#050505",
  panel: "#0A0A0A",
  border: "#1C1C1C",
  borderFocus: "#FFFFFF",
  text: "#F0F0F0",
  muted: "#666666",
  dim: "#333333",
};

const inputStyle: React.CSSProperties = {
  background: C.base,
  border: `1px solid ${C.border}`,
  color: C.text,
  fontFamily: FONT_MONO,
  fontSize: 12,
  padding: "10px 12px",
  outline: "none",
  width: "100%",
  letterSpacing: "0.02em",
  transition: "border-color 150ms ease-in-out",
};

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleGoogle = async () => {
    setError(null);
    const supabase = getSupabaseBrowser();
    const { error, data } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${getURL()}auth/callback` },
    });
    console.log("Google sign-in response:", { error, data });
    if (error) setError(error.message);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    const supabase = getSupabaseBrowser();

    if (mode === "signup") {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) {
        setError(error.message);
      } else {
        setSuccess("CHECK YOUR EMAIL TO CONFIRM YOUR ACCOUNT.");
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError(error.message);
      } else {
        router.push("/");
        router.refresh();
      }
    }

    setLoading(false);
  };

  return (
    <div style={{
      minHeight: "100vh", background: C.base, color: C.text,
      fontFamily: FONT_MONO, display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
    }}>

      {/* Logo */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 48 }}>
        <div style={{ width: 10, height: 10, background: C.text }} />
        <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.12em" }}>TWELVEYE</span>
      </div>

      {/* Card */}
      <div style={{
        width: 360, background: C.panel,
        border: `1px solid ${C.border}`,
      }}>

        {/* Tabs */}
        <div style={{ display: "flex", borderBottom: `1px solid ${C.border}` }}>
          {(["signin", "signup"] as const).map((m) => (
            <button
              key={m}
              onClick={() => { setMode(m); setError(null); setSuccess(null); }}
              style={{
                flex: 1, padding: "12px 0",
                fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.1em",
                background: mode === m ? C.base : "transparent",
                color: mode === m ? C.text : C.muted,
                border: "none",
                borderBottom: mode === m ? `1px solid ${C.base}` : "none",
                marginBottom: mode === m ? -1 : 0,
                cursor: "pointer",
                transition: "all 150ms ease-in-out",
              }}
            >
              {m === "signin" ? "SIGN IN" : "SIGN UP"}
            </button>
          ))}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{ fontSize: 10, color: C.muted, letterSpacing: "0.15em" }}>EMAIL</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              required
              className="auth-input"
              style={inputStyle}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label style={{ fontSize: 10, color: C.muted, letterSpacing: "0.15em" }}>PASSWORD</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="auth-input"
              style={inputStyle}
            />
          </div>

          {error && (
            <div style={{
              fontSize: 11, color: C.text, border: `1px solid ${C.dim}`,
              padding: "8px 12px", background: C.base, letterSpacing: "0.04em",
            }}>
              ERROR: {error.toUpperCase()}
            </div>
          )}

          {success && (
            <div style={{
              fontSize: 11, color: C.text, border: `1px solid ${C.border}`,
              padding: "8px 12px", background: C.base, letterSpacing: "0.04em",
            }}>
              {success}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              background: C.text, color: "#000", border: "none",
              padding: "11px", fontFamily: FONT_MONO, fontSize: 12,
              fontWeight: 700, letterSpacing: "0.1em", cursor: "pointer",
              opacity: loading ? 0.4 : 1, marginTop: 4,
              transition: "opacity 150ms ease-in-out",
            }}
          >
            {loading ? "..." : mode === "signin" ? "SIGN IN →" : "CREATE ACCOUNT →"}
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ flex: 1, height: 1, background: C.dim }} />
            <span style={{ fontSize: 10, color: C.muted, letterSpacing: "0.1em" }}>OR</span>
            <div style={{ flex: 1, height: 1, background: C.dim }} />
          </div>

          <button
            type="button"
            onClick={handleGoogle}
            style={{
              background: "transparent", color: C.text,
              border: `1px solid ${C.border}`, padding: "11px",
              fontFamily: FONT_MONO, fontSize: 12, fontWeight: 700,
              letterSpacing: "0.1em", cursor: "pointer",
              transition: "border-color 150ms ease-in-out",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            }}
            className="google-btn"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            CONTINUE WITH GOOGLE
          </button>

        </form>
      </div>

      <style>{`
        .auth-input::placeholder { color: #333333; }
        .auth-input:focus { border-color: #FFFFFF !important; outline: none; }
        .google-btn:hover { border-color: #FFFFFF !important; }
      `}</style>
    </div>
  );
}
