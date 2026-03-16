"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowser } from "@/lib/supabase/client";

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

        </form>
      </div>

      <style>{`
        .auth-input::placeholder { color: #333333; }
        .auth-input:focus { border-color: #FFFFFF !important; outline: none; }
      `}</style>
    </div>
  );
}
