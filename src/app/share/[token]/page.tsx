"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";

const FONT_MONO = "'JetBrains Mono', monospace";
const FONT_SANS = "'Satoshi', system-ui, sans-serif";

interface LLMResponse {
  provider: string;
  model: string;
  brandMentioned: boolean | null;
  sentiment: "positive" | "neutral" | "negative" | null;
  position: number | null;
  quote: string | null;
}
interface QuestionResult { id: string; text: string; responses: LLMResponse[]; }
interface Brand { id: string; name: string; domain: string | null; }
interface ShareData {
  brand: Brand;
  run: { id: string; runDate: string; status: string };
  score: {
    score: number; mentionRate: number; sentimentScore: number;
    positionScore: number; shareOfVoice: number; llmCount: number;
  } | null;
  questions: QuestionResult[];
}

// ── Colour helpers (same as report page) ──────────────────────────────────────
const R_HIGH = "#1A7A40";
const R_MID  = "#9A6800";
const R_LOW  = "#C02828";

function rScoreColor(val: number) { return val >= 70 ? R_HIGH : val >= 40 ? R_MID : R_LOW; }
function rSentimentColor(s: string | null) {
  if (s === "positive") return R_HIGH;
  if (s === "neutral")  return R_MID;
  if (s === "negative") return R_LOW;
  return "#555";
}
function rPositionColor(p: number | null) {
  if (p === null) return "#999";
  if (p <= 2) return R_HIGH;
  if (p === 3) return R_MID;
  return R_LOW;
}

const PROVIDER_LABELS: Record<string, string> = {
  openai: "Azure OpenAI",
  "claude-consumer": "Claude",
  "chatgpt-consumer": "ChatGPT",
};
function providerLabel(p: string) { return PROVIDER_LABELS[p] ?? p; }

// ── Share page ─────────────────────────────────────────────────────────────────

function ShareReport() {
  const params = useParams();
  const token = params.token as string;
  const [data, setData] = useState<ShareData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/share/${token}`)
      .then((r) => r.json())
      .then((d: ShareData & { error?: string }) => {
        if (d.error) { setError(d.error); }
        else { setData(d); }
        setLoading(false);
      })
      .catch(() => { setError("Failed to load report."); setLoading(false); });
  }, [token]);

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", fontFamily: FONT_MONO, fontSize: 12, color: "#555", letterSpacing: "0.1em" }}>
      LOADING REPORT...
    </div>
  );

  if (error || !data) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", fontFamily: FONT_MONO, fontSize: 12, color: "#555" }}>
      {error ?? "Report not found."}
    </div>
  );

  const { brand, run, score, questions } = data;
  const reportDate = new Date(run.runDate).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  const PAGE: React.CSSProperties = {
    maxWidth: 820, margin: "0 auto", padding: "40px 48px",
    minHeight: "100vh", display: "flex", flexDirection: "column",
  };

  return (
    <>
      <style>{`
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        html, body { background: #D4D4D0; color: #111; font-family: ${FONT_SANS}; }
        @media print {
          .no-print { display: none !important; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          @page { margin: 12mm 14mm; size: A4 portrait; }
          .print-page { page-break-before: always; }
        }
        .report-page { background: #fff; box-shadow: 0 2px 16px rgba(0,0,0,0.12); margin: 24px auto; }
        tr:hover td { background: #fafafa; }
      `}</style>

      {/* Action bar */}
      <div className="no-print" style={{
        position: "fixed", top: 0, left: 0, right: 0, zIndex: 100,
        background: "#D4D4D0", borderBottom: "1px solid #BEBEBA",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "0 24px", height: 48,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 8, height: 8, background: "#111" }} />
          <span style={{ fontFamily: FONT_MONO, fontSize: 11, fontWeight: 700, letterSpacing: "0.12em" }}>TWELVEYE</span>
          <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: "#555" }}>/ {brand.name.toUpperCase()} / SHARED REPORT</span>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{ fontFamily: FONT_MONO, fontSize: 10, color: "#888", letterSpacing: "0.08em" }}>READ-ONLY VIEW</span>
          <button onClick={() => window.print()} style={{
            fontFamily: FONT_MONO, fontSize: 11, fontWeight: 700, letterSpacing: "0.08em",
            background: "#111", color: "#fff", border: "none", padding: "6px 16px", cursor: "pointer",
          }}>SAVE AS PDF</button>
        </div>
      </div>

      {/* Report page */}
      <div className="report-page" style={{ ...PAGE, paddingTop: 88 }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 14, marginBottom: 24, borderBottom: "1px solid #E5E5E5" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 7, height: 7, background: "#111" }} />
            <span style={{ fontFamily: FONT_MONO, fontSize: 9, fontWeight: 700, letterSpacing: "0.18em", color: "#111" }}>TWELVEYE</span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 9, color: "#777" }}>·</span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 9, color: "#555", letterSpacing: "0.1em" }}>{brand.name.toUpperCase()}</span>
          </div>
          <span style={{ fontFamily: FONT_MONO, fontSize: 8, color: "#888", letterSpacing: "0.1em" }}>{reportDate.toUpperCase()}</span>
        </div>

        {/* Brand title */}
        <div style={{ marginBottom: 36 }}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 9, letterSpacing: "0.22em", color: "#555", marginBottom: 12 }}>AI VISIBILITY REPORT</div>
          <div style={{ fontSize: 40, fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1, color: "#111", marginBottom: 8 }}>{brand.name}</div>
          {brand.domain && <div style={{ fontFamily: FONT_MONO, fontSize: 12, color: "#555" }}>{brand.domain}</div>}
        </div>

        {/* Score metrics */}
        <div style={{ display: "flex", border: "1px solid #E5E5E5", marginBottom: 32 }}>
          {[
            { label: "VISIBILITY SCORE", value: score ? score.score.toString() : "—", raw: score?.score ?? null },
            { label: "MENTION RATE",     value: score ? `${score.mentionRate}%` : "—", raw: score?.mentionRate ?? null },
            { label: "SENTIMENT SCORE",  value: score ? score.sentimentScore.toString() : "—", raw: score?.sentimentScore ?? null },
            { label: "SHARE OF VOICE",   value: score ? `${score.shareOfVoice}%` : "—", raw: score?.shareOfVoice ?? null },
          ].map((m, i) => (
            <div key={m.label} style={{ flex: 1, padding: "20px 20px", borderRight: i < 3 ? "1px solid #E5E5E5" : undefined }}>
              <div style={{ fontFamily: FONT_MONO, fontSize: 8, letterSpacing: "0.15em", color: "#555", marginBottom: 10 }}>{m.label}</div>
              <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1, color: m.raw !== null ? rScoreColor(m.raw) : "#111" }}>{m.value}</div>
            </div>
          ))}
        </div>

        {/* Questions */}
        {questions.map((q, qi) => (
          <div key={q.id} style={{ marginBottom: 28 }}>
            <div style={{ display: "flex", gap: 10, marginBottom: 8, alignItems: "flex-start" }}>
              <span style={{ fontFamily: FONT_MONO, fontSize: 9, color: "#777", flexShrink: 0, marginTop: 3 }}>Q{qi + 1}</span>
              <span style={{ fontSize: 14, color: "#222", fontWeight: 500, lineHeight: 1.4 }}>{q.text}</span>
            </div>
            <div style={{ border: "1px solid #E5E5E5" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "#FAFAFA" }}>
                    {["PROVIDER", "MODEL", "MENTIONED", "SENTIMENT", "POSITION", "QUOTE"].map((h) => (
                      <th key={h} style={{
                        fontFamily: FONT_MONO, fontSize: 7, letterSpacing: "0.14em", color: "#666",
                        padding: "9px 12px", textAlign: "left", fontWeight: 400,
                        borderBottom: "1px solid #E5E5E5",
                      }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {q.responses.map((r, ri) => (
                    <tr key={`${r.provider}-${ri}`} style={{ borderBottom: ri < q.responses.length - 1 ? "1px solid #F5F5F5" : undefined }}>
                      <td style={{ padding: "9px 12px", fontSize: 13, color: "#111", fontWeight: 500 }}>{providerLabel(r.provider)}</td>
                      <td style={{ padding: "9px 12px", fontFamily: FONT_MONO, fontSize: 9, color: "#555" }}>{r.model}</td>
                      <td style={{ padding: "9px 12px" }}>
                        <span style={{
                          fontFamily: FONT_MONO, fontSize: 8, letterSpacing: "0.08em", padding: "2px 7px",
                          border: `1px solid ${r.brandMentioned === true ? R_HIGH : r.brandMentioned === false ? R_LOW : "#DDD"}`,
                          color: r.brandMentioned === true ? R_HIGH : r.brandMentioned === false ? R_LOW : "#999",
                        }}>
                          {r.brandMentioned === null ? "—" : r.brandMentioned ? "YES" : "NO"}
                        </span>
                      </td>
                      <td style={{ padding: "9px 12px", fontFamily: FONT_MONO, fontSize: 9, color: rSentimentColor(r.sentiment ?? null), fontWeight: 600 }}>
                        {r.sentiment?.toUpperCase() ?? "—"}
                      </td>
                      <td style={{ padding: "9px 12px", fontFamily: FONT_MONO, fontSize: 11, fontWeight: 700, color: rPositionColor(r.position) }}>
                        {r.position != null ? `#${r.position}` : "—"}
                      </td>
                      <td style={{ padding: "9px 12px", fontSize: 11, color: "#888", fontStyle: "italic", lineHeight: 1.4, maxWidth: 240 }}>
                        {r.quote ? `"${r.quote.substring(0, 100)}${r.quote.length > 100 ? "…" : ""}"` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}

        {/* Footer */}
        <div style={{ marginTop: "auto", paddingTop: 16, borderTop: "1px solid #F0F0F0", display: "flex", justifyContent: "space-between" }}>
          <span style={{ fontFamily: FONT_MONO, fontSize: 7, color: "#888", letterSpacing: "0.14em" }}>TWELVEYE.COM · AI VISIBILITY INTELLIGENCE</span>
          <span style={{ fontFamily: FONT_MONO, fontSize: 7, color: "#888", letterSpacing: "0.14em" }}>GENERATED {reportDate.toUpperCase()}</span>
        </div>
      </div>
    </>
  );
}

export default function SharePage() {
  return (
    <Suspense fallback={
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: "#555", letterSpacing: "0.1em" }}>
        LOADING...
      </div>
    }>
      <ShareReport />
    </Suspense>
  );
}
