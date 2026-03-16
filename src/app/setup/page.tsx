"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const FONT_MONO = "'JetBrains Mono', monospace";
const FONT_SANS = "'Satoshi', sans-serif";

const C = {
  base: "#050505",
  panel: "#0A0A0A",
  hover: "#141414",
  border: "#1C1C1C",
  borderFocus: "#FFFFFF",
  text: "#F0F0F0",
  muted: "#666666",
  dim: "#333333",
};

// ─── Shared input style ───────────────────────────────────────────────────────

function Field({
  label,
  hint,
  required,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
        <span style={{ fontFamily: FONT_MONO, fontSize: 10, color: C.muted, letterSpacing: "0.15em" }}>
          {label}
        </span>
        {required && (
          <span style={{ fontFamily: FONT_MONO, fontSize: 9, color: C.dim }}>REQUIRED</span>
        )}
        {hint && (
          <span style={{ fontFamily: FONT_MONO, fontSize: 9, color: C.dim }}>{hint}</span>
        )}
      </div>
      {children}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  background: C.base,
  border: `1px solid ${C.border}`,
  color: C.text,
  fontFamily: FONT_MONO,
  fontSize: 12,
  padding: "9px 12px",
  outline: "none",
  width: "100%",
  transition: "border-color 150ms ease-in-out",
  letterSpacing: "0.02em",
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SetupPage() {
  const router = useRouter();
  const [brandName, setBrandName] = useState("");
  const [domain, setDomain] = useState("");
  const [competitors, setCompetitors] = useState<string[]>(["", ""]);
  const [questions, setQuestions] = useState<string[]>(["", "", ""]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const payload = {
      name: brandName,
      domain: domain || undefined,
      competitors: competitors.filter((c) => c.trim()).map((name) => ({ name })),
      questions: questions.filter((q) => q.trim()),
    };

    if (!payload.questions.length) {
      setError("Add at least one question.");
      setLoading(false);
      return;
    }

    const res = await fetch("/api/brands", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json() as { brand?: { id: string }; error?: string };

    if (!res.ok) {
      setError(data.error ?? "Something went wrong.");
      setLoading(false);
      return;
    }

    router.push(`/?brandId=${data.brand!.id}&new=1`);
  };

  const filledQuestions = questions.filter((q) => q.trim()).length;

  return (
    <div style={{ minHeight: "100vh", background: C.base, color: C.text, fontFamily: FONT_SANS, display: "flex", flexDirection: "column" }}>

      {/* Header */}
      <header style={{
        height: 48, background: C.panel, borderBottom: `1px solid ${C.border}`,
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "0 24px", flexShrink: 0,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 10, height: 10, background: C.text }} />
          <Link href="/" style={{ fontFamily: FONT_MONO, fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", color: C.text, textDecoration: "none" }}>
            TWELVEYE
          </Link>
        </div>
        <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: C.muted, letterSpacing: "0.06em" }}>
          WORKSPACE / <span style={{ color: C.text }}>NEW BRAND</span>
        </div>
        <Link href="/" style={{
          fontFamily: FONT_MONO, fontSize: 11, color: C.muted,
          textDecoration: "none", letterSpacing: "0.06em",
          border: `1px solid ${C.border}`, padding: "5px 12px",
          transition: "all 150ms ease-in-out",
        }}>
          ← BACK
        </Link>
      </header>

      {/* Body */}
      <div style={{ flex: 1, display: "flex" }}>

        {/* Left panel — info */}
        <div style={{
          width: 280, borderRight: `1px solid ${C.border}`,
          background: C.panel, padding: "32px 24px",
          display: "flex", flexDirection: "column", gap: 0,
          flexShrink: 0,
        }}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 10, color: C.muted, letterSpacing: "0.15em", marginBottom: 20 }}>
            SETUP GUIDE
          </div>

          {[
            {
              step: "01",
              title: "Brand name",
              body: "The name exactly as you want LLMs to recognise it.",
            },
            {
              step: "02",
              title: "Questions",
              body: "The questions your customers ask before buying. E.g. \"What is the best CRM for startups?\"",
            },
            {
              step: "03",
              title: "Competitors",
              body: "Optional. We track their mention rate alongside yours for share-of-voice.",
            },
          ].map((s, i) => (
            <div key={s.step} style={{ paddingBottom: 24, marginBottom: 24, borderBottom: i < 2 ? `1px solid ${C.border}` : undefined }}>
              <div style={{ fontFamily: FONT_MONO, fontSize: 9, color: C.dim, letterSpacing: "0.15em", marginBottom: 8 }}>
                STEP {s.step}
              </div>
              <div style={{ fontFamily: FONT_SANS, fontSize: 14, fontWeight: 600, color: C.text, marginBottom: 6 }}>
                {s.title}
              </div>
              <div style={{ fontFamily: FONT_SANS, fontSize: 13, color: C.muted, lineHeight: 1.6 }}>
                {s.body}
              </div>
            </div>
          ))}

          {/* Live preview */}
          <div style={{ marginTop: "auto", border: `1px solid ${C.border}`, padding: "14px" }}>
            <div style={{ fontFamily: FONT_MONO, fontSize: 9, color: C.dim, letterSpacing: "0.15em", marginBottom: 10 }}>
              PREVIEW
            </div>
            <div style={{ fontFamily: FONT_MONO, fontSize: 13, color: brandName ? C.text : C.dim, marginBottom: 4 }}>
              {brandName || "BRAND NAME"}
            </div>
            {domain && (
              <div style={{ fontFamily: FONT_MONO, fontSize: 10, color: C.muted, marginBottom: 8 }}>{domain}</div>
            )}
            <div style={{ fontFamily: FONT_MONO, fontSize: 10, color: C.muted }}>
              {filledQuestions} QUESTION{filledQuestions !== 1 ? "S" : ""} · {competitors.filter(c => c.trim()).length} COMPETITOR{competitors.filter(c => c.trim()).length !== 1 ? "S" : ""}
            </div>
          </div>
        </div>

        {/* Right panel — form */}
        <div style={{ flex: 1, padding: "40px 48px", maxWidth: 640 }}>

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 36 }}>

            {/* Brand */}
            <Field label="BRAND NAME" required>
              <input
                type="text"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="e.g. Acme CRM"
                required
                className="terminal-input"
                style={inputStyle}
              />
            </Field>

            <Field label="WEBSITE DOMAIN" hint="OPTIONAL">
              <input
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="acme.com"
                className="terminal-input"
                style={inputStyle}
              />
            </Field>

            {/* Questions */}
            <Field label="QUESTIONS TO TRACK" required hint={`${filledQuestions} ADDED`}>
              <div style={{ display: "flex", flexDirection: "column", gap: 0, border: `1px solid ${C.border}` }}>
                {questions.map((q, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", borderBottom: i < questions.length - 1 ? `1px solid ${C.border}` : undefined }}>
                    <span style={{
                      fontFamily: FONT_MONO, fontSize: 10, color: C.dim,
                      padding: "0 10px", borderRight: `1px solid ${C.border}`,
                      alignSelf: "stretch", display: "flex", alignItems: "center",
                      minWidth: 28, justifyContent: "center",
                    }}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <input
                      type="text"
                      value={q}
                      onChange={(e) => {
                        const next = [...questions];
                        next[i] = e.target.value;
                        setQuestions(next);
                      }}
                      placeholder={`What is the best ${i === 0 ? "CRM for startups" : i === 1 ? "tool for remote teams" : "alternative to Salesforce"}?`}
                      className="terminal-input"
                      style={{ ...inputStyle, border: "none", flex: 1 }}
                    />
                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setQuestions(questions.filter((_, j) => j !== i))}
                        style={{
                          fontFamily: FONT_MONO, fontSize: 11, color: C.dim,
                          background: "transparent", border: "none", cursor: "pointer",
                          padding: "0 12px", alignSelf: "stretch",
                          borderLeft: `1px solid ${C.border}`,
                          transition: "color 150ms ease-in-out",
                        }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setQuestions([...questions, ""])}
                style={{
                  alignSelf: "flex-start", fontFamily: FONT_MONO, fontSize: 11,
                  color: C.muted, background: "transparent",
                  border: `1px solid ${C.border}`, padding: "5px 12px",
                  cursor: "pointer", letterSpacing: "0.06em",
                  transition: "all 150ms ease-in-out",
                }}
              >
                + ADD QUESTION
              </button>
            </Field>

            {/* Competitors */}
            <Field label="COMPETITORS" hint="OPTIONAL">
              <div style={{ display: "flex", flexDirection: "column", gap: 0, border: `1px solid ${C.border}` }}>
                {competitors.map((comp, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", borderBottom: i < competitors.length - 1 ? `1px solid ${C.border}` : undefined }}>
                    <span style={{
                      fontFamily: FONT_MONO, fontSize: 10, color: C.dim,
                      padding: "0 10px", borderRight: `1px solid ${C.border}`,
                      alignSelf: "stretch", display: "flex", alignItems: "center",
                      minWidth: 28, justifyContent: "center",
                    }}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <input
                      type="text"
                      value={comp}
                      onChange={(e) => {
                        const next = [...competitors];
                        next[i] = e.target.value;
                        setCompetitors(next);
                      }}
                      placeholder={`Competitor ${i + 1}`}
                      className="terminal-input"
                      style={{ ...inputStyle, border: "none", flex: 1 }}
                    />
                    {competitors.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setCompetitors(competitors.filter((_, j) => j !== i))}
                        style={{
                          fontFamily: FONT_MONO, fontSize: 11, color: C.dim,
                          background: "transparent", border: "none", cursor: "pointer",
                          padding: "0 12px", alignSelf: "stretch",
                          borderLeft: `1px solid ${C.border}`,
                          transition: "color 150ms ease-in-out",
                        }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setCompetitors([...competitors, ""])}
                style={{
                  alignSelf: "flex-start", fontFamily: FONT_MONO, fontSize: 11,
                  color: C.muted, background: "transparent",
                  border: `1px solid ${C.border}`, padding: "5px 12px",
                  cursor: "pointer", letterSpacing: "0.06em",
                  transition: "all 150ms ease-in-out",
                }}
              >
                + ADD COMPETITOR
              </button>
            </Field>

            {error && (
              <div style={{
                fontFamily: FONT_MONO, fontSize: 11, color: C.text,
                border: `1px solid ${C.dim}`, padding: "10px 14px",
                background: C.panel, letterSpacing: "0.04em",
              }}>
                ERROR: {error.toUpperCase()}
              </div>
            )}

            {/* Submit */}
            <div style={{ display: "flex", alignItems: "center", gap: 12, paddingTop: 8, borderTop: `1px solid ${C.border}` }}>
              <button
                type="submit"
                disabled={loading || !brandName.trim()}
                style={{
                  background: C.text, color: "#000", border: "none",
                  padding: "11px 28px", fontFamily: FONT_MONO, fontSize: 12,
                  fontWeight: 700, letterSpacing: "0.08em", cursor: "pointer",
                  opacity: (loading || !brandName.trim()) ? 0.4 : 1,
                  transition: "opacity 150ms ease-in-out",
                }}
              >
                {loading ? "SETTING UP..." : "START TRACKING"}
              </button>
              <Link href="/" style={{
                fontFamily: FONT_MONO, fontSize: 11, color: C.muted,
                textDecoration: "none", letterSpacing: "0.06em",
              }}>
                CANCEL
              </Link>
            </div>

          </form>
        </div>
      </div>

      <style>{`
        .terminal-input::placeholder { color: #333333; }
        .terminal-input:focus { border-color: #FFFFFF !important; outline: none; }
      `}</style>
    </div>
  );
}
