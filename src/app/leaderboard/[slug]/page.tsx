"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

const F = { mono: "'JetBrains Mono', monospace", sans: "'Satoshi', sans-serif", display: "'Cabinet Grotesk', sans-serif" };
const C = { base: "#050505", panel: "#0A0A0A", border: "#1C1C1C", text: "#F0F0F0", muted: "#666", dim: "#333", cyan: "#00f2ff", lime: "#adff00", magenta: "#ff00e5" };

const LLM_PROVIDERS = ["chatgpt", "claude", "gemini"] as const;
const LLM_LABELS: Record<string, string> = { chatgpt: "ChatGPT", claude: "Claude", gemini: "Gemini" };

interface RankingEntry {
  entryId: string; name: string; domain: string | null;
  score: number; mentionRate: number; sentimentScore: number;
  positionScore: number; shareOfVoice: number; llmCount: number;
}
interface HistoryPoint { runDate: string; scores: Array<{ entryId: string; score: number }> }
interface LeaderboardData {
  category: { id: string; name: string; slug: string; description: string | null };
  questions: string[];
  lastRunDate: string | null;
  rankings: RankingEntry[];
  llmScores: Record<string, Record<string, number>>;
  history: HistoryPoint[];
  totalEntries: number;
}

function scoreColor(s: number) {
  if (s >= 70) return C.lime;
  if (s >= 40) return C.cyan;
  return C.magenta;
}

function Sparkline({ data, entryId, color }: { data: HistoryPoint[]; entryId: string; color: string }) {
  const vals = data.map((d) => d.scores.find((s) => s.entryId === entryId)?.score ?? 0);
  if (vals.length < 2) return <span style={{ fontFamily: F.mono, fontSize: 9, color: C.dim }}>—</span>;
  const W = 64; const H = 20;
  const max = Math.max(...vals, 1);
  const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * W},${H - (v / max) * H}`).join(" ");
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: "block" }}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" opacity="0.7" />
      <circle cx={W} cy={H - (vals[vals.length - 1]! / max) * H} r="2" fill={color} />
    </svg>
  );
}

function LLMCell({ score }: { score: number | undefined }) {
  if (score === undefined) {
    return <span style={{ fontFamily: F.mono, fontSize: 11, color: C.dim }}>—</span>;
  }
  const color = scoreColor(score);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
      <span style={{ fontFamily: F.mono, fontSize: 13, fontWeight: 700, color, textShadow: `0 0 10px ${color}40` }}>
        {score.toFixed(0)}
      </span>
      <div style={{ width: 32, height: 2, background: C.border, borderRadius: 1 }}>
        <div style={{ height: "100%", width: `${Math.min(score, 100)}%`, background: color, borderRadius: 1 }} />
      </div>
    </div>
  );
}

export default function LeaderboardPage() {
  const { slug } = useParams() as { slug: string };
  const [data, setData] = useState<LeaderboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/leaderboard/${slug}`)
      .then((r) => r.json())
      .then((d: LeaderboardData & { error?: string }) => {
        if (d.error) setError(d.error);
        else setData(d);
        setLoading(false);
      })
      .catch(() => { setError("Failed to load."); setLoading(false); });
  }, [slug]);

  const nav = (
    <nav style={{ height: 52, background: "rgba(5,5,5,0.9)", borderBottom: `1px solid ${C.border}`, display: "flex", alignItems: "center", padding: "0 40px", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 100, backdropFilter: "blur(16px)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: 8, textDecoration: "none" }}>
          <div style={{ width: 8, height: 8, background: C.cyan, boxShadow: `0 0 8px ${C.cyan}` }} />
          <span style={{ fontFamily: F.mono, fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", color: C.text }}>TWELVEYE</span>
        </Link>
        <span style={{ fontFamily: F.mono, fontSize: 11, color: C.dim }}>/</span>
        <Link href="/leaderboard" style={{ fontFamily: F.mono, fontSize: 11, color: C.muted, textDecoration: "none", letterSpacing: "0.08em" }}>LEADERBOARD</Link>
        {data && (
          <>
            <span style={{ fontFamily: F.mono, fontSize: 11, color: C.dim }}>/</span>
            <span style={{ fontFamily: F.mono, fontSize: 11, color: C.text, letterSpacing: "0.08em" }}>{data.category.name.toUpperCase()}</span>
          </>
        )}
      </div>
      <Link href="/login" style={{ fontFamily: F.mono, fontSize: 11, fontWeight: 700, color: "#000", background: C.text, padding: "7px 18px", textDecoration: "none", letterSpacing: "0.08em" }}>
        START TRACKING →
      </Link>
    </nav>
  );

  if (loading) return (
    <div style={{ background: C.base, minHeight: "100vh" }}>
      {nav}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "60vh", fontFamily: F.mono, fontSize: 11, color: C.muted, letterSpacing: "0.1em" }}>
        LOADING LEADERBOARD...
      </div>
    </div>
  );

  if (error || !data) return (
    <div style={{ background: C.base, minHeight: "100vh" }}>
      {nav}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "60vh", fontFamily: F.mono, fontSize: 11, color: C.muted }}>
        {error ?? "Not found."}
      </div>
    </div>
  );

  const { category, questions, lastRunDate, rankings, llmScores, history } = data;
  const hasLlmData = Object.keys(llmScores).length > 0;

  return (
    <div style={{ background: C.base, minHeight: "100vh", color: C.text, fontFamily: F.sans }}>
      <style>{`
        @keyframes pulse-dot { 0%,100%{opacity:1;box-shadow:0 0 6px ${C.cyan}} 50%{opacity:.5;box-shadow:0 0 14px ${C.cyan}} }
        .lb-row:hover { background: rgba(255,255,255,0.025) !important; }
      `}</style>
      {nav}

      {/* Track your own banner */}
      <div style={{ background: `linear-gradient(90deg, rgba(0,242,255,0.08) 0%, rgba(0,242,255,0.04) 100%)`, borderBottom: `1px solid ${C.cyan}20`, padding: "10px 40px", display: "flex", alignItems: "center", justifyContent: "center", gap: 16 }}>
        <span style={{ fontFamily: F.mono, fontSize: 11, color: C.muted, letterSpacing: "0.06em" }}>
          See how <em style={{ color: C.text, fontStyle: "normal" }}>your brand</em> ranks across ChatGPT, Claude, Gemini & Perplexity —
        </span>
        <Link href="/login" style={{ fontFamily: F.mono, fontSize: 11, fontWeight: 700, color: C.cyan, textDecoration: "none", letterSpacing: "0.08em", whiteSpace: "nowrap" }}>
          TRACK YOUR OWN BRAND →
        </Link>
      </div>

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "56px 40px" }}>
        {/* Header */}
        <div style={{ marginBottom: 40 }}>
          <div style={{ fontFamily: F.mono, fontSize: 10, color: C.cyan, letterSpacing: "0.2em", marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ width: 5, height: 5, borderRadius: "50%", background: C.cyan, display: "inline-block", animation: "pulse-dot 2s ease-in-out infinite" }} />
            LIVE RANKING · {lastRunDate ? `LAST UPDATED ${new Date(lastRunDate).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }).toUpperCase()}` : "NOT YET RUN"}
          </div>

          <h1 style={{ fontFamily: F.display, fontSize: "clamp(24px, 3.5vw, 44px)", fontWeight: 900, textTransform: "uppercase", letterSpacing: "-0.025em", lineHeight: 0.95, color: C.text, marginBottom: 20 }}>
            {category.name}
          </h1>

          {/* Questions being tracked */}
          {questions.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, maxWidth: 680 }}>
              <div style={{ fontFamily: F.mono, fontSize: 9, color: C.muted, letterSpacing: "0.15em", marginBottom: 4 }}>
                TRACKED QUESTIONS ({questions.length})
              </div>
              {questions.map((q, i) => (
                <div key={i} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                  <span style={{ fontFamily: F.mono, fontSize: 9, color: C.dim, marginTop: 3, flexShrink: 0 }}>{String(i + 1).padStart(2, "0")}</span>
                  <span style={{ fontSize: 13, color: C.muted, lineHeight: 1.5, fontStyle: "italic" }}>{q}</span>
                </div>
              ))}
            </div>
          )}

          {category.description && !questions.length && (
            <p style={{ fontFamily: F.sans, fontSize: 14, color: C.muted, lineHeight: 1.65, maxWidth: 520, marginTop: 12 }}>{category.description}</p>
          )}
        </div>

        {rankings.length === 0 ? (
          <div style={{ fontFamily: F.mono, fontSize: 11, color: C.muted, letterSpacing: "0.1em", border: `1px solid ${C.border}`, padding: "40px", textAlign: "center" }}>
            NO DATA YET — FIRST RUN PENDING
          </div>
        ) : (
          <div style={{ border: `1px solid ${C.border}`, background: C.panel, overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 700 }}>
              <thead>
                <tr style={{ background: C.base, borderBottom: `1px solid ${C.border}` }}>
                  {/* Rank */}
                  <th style={{ ...thStyle, width: 48, textAlign: "center" }}>#</th>
                  {/* Brand */}
                  <th style={{ ...thStyle, textAlign: "left", paddingLeft: 20 }}>BRAND</th>
                  {/* Per-LLM columns */}
                  {LLM_PROVIDERS.map((llm) => (
                    <th key={llm} style={{ ...thStyle, textAlign: "center", minWidth: 88 }}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                        <span style={{ color: C.cyan }}>{LLM_LABELS[llm]}</span>
                        {!hasLlmData && <span style={{ fontSize: 7, color: C.dim, letterSpacing: "0.05em" }}>COMING SOON</span>}
                      </div>
                    </th>
                  ))}
                  {/* Overall */}
                  <th style={{ ...thStyle, textAlign: "center", minWidth: 80, color: C.text }}>OVERALL</th>
                  {/* Trend */}
                  <th style={{ ...thStyle, textAlign: "left", minWidth: 80 }}>30D TREND</th>
                </tr>
              </thead>
              <tbody>
                {rankings.map((entry, i) => {
                  const color = scoreColor(entry.score);
                  const isLeader = i === 0;
                  const entryLlm = llmScores[entry.entryId] ?? {};

                  return (
                    <tr
                      key={entry.entryId}
                      className="lb-row"
                      style={{
                        borderBottom: i < rankings.length - 1 ? `1px solid ${C.border}` : undefined,
                        background: isLeader ? "rgba(0,242,255,0.03)" : "transparent",
                        transition: "background 120ms",
                      }}
                    >
                      {/* Rank */}
                      <td style={{ padding: "16px 8px", textAlign: "center" }}>
                        <span style={{ fontFamily: F.mono, fontSize: 14, fontWeight: 700, color: isLeader ? C.cyan : C.dim }}>
                          {i + 1}
                        </span>
                      </td>

                      {/* Brand */}
                      <td style={{ padding: "16px 20px", borderLeft: `3px solid ${color}` }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: C.text, letterSpacing: "-0.01em" }}>{entry.name}</div>
                        {entry.domain && <div style={{ fontFamily: F.mono, fontSize: 9, color: C.muted, marginTop: 2 }}>{entry.domain}</div>}
                      </td>

                      {/* Per-LLM scores */}
                      {LLM_PROVIDERS.map((llm) => (
                        <td key={llm} style={{ padding: "16px 8px", textAlign: "center" }}>
                          <LLMCell score={entryLlm[llm]} />
                        </td>
                      ))}

                      {/* Overall */}
                      <td style={{ padding: "16px 8px", textAlign: "center" }}>
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                          <span style={{ fontFamily: F.mono, fontSize: 18, fontWeight: 700, color, textShadow: `0 0 12px ${color}50` }}>
                            {entry.score.toFixed(0)}
                          </span>
                          <div style={{ width: 40, height: 2, background: C.border, borderRadius: 1 }}>
                            <div style={{ height: "100%", width: `${entry.score}%`, background: color, borderRadius: 1 }} />
                          </div>
                        </div>
                      </td>

                      {/* Trend */}
                      <td style={{ padding: "16px 16px" }}>
                        <Sparkline data={history} entryId={entry.entryId} color={color} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Footer row */}
            <div style={{ padding: "10px 20px", borderTop: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <div style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
                <span style={{ fontFamily: F.mono, fontSize: 9, color: C.dim, letterSpacing: "0.12em" }}>SCORE FORMULA</span>
                {[["40%", "MENTION RATE"], ["30%", "SENTIMENT"], ["20%", "POSITION"], ["10%", "SHARE OF VOICE"]].map(([w, l]) => (
                  <div key={l} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <span style={{ fontFamily: F.mono, fontSize: 10, fontWeight: 700, color: C.text }}>{w}</span>
                    <span style={{ fontFamily: F.mono, fontSize: 8, color: C.muted, letterSpacing: "0.1em" }}>{l}</span>
                  </div>
                ))}
              </div>
              <span style={{ fontFamily: F.mono, fontSize: 9, color: C.dim, letterSpacing: "0.1em" }}>
                UPDATED DAILY · TWELVEYE.COM
              </span>
            </div>
          </div>
        )}

        {/* Bottom CTA */}
        <div style={{ marginTop: 48, padding: "36px 40px", border: `1px solid ${C.border}`, background: C.panel, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 32, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontFamily: F.mono, fontSize: 9, color: C.cyan, letterSpacing: "0.2em", marginBottom: 8 }}>TRACK YOUR OWN BRAND</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: C.text, fontFamily: F.display, textTransform: "uppercase", letterSpacing: "-0.02em", marginBottom: 6 }}>
              Not on this list? Find out where you stand.
            </div>
            <p style={{ fontFamily: F.sans, fontSize: 13, color: C.muted, margin: 0 }}>
              Track your brand across ChatGPT, Claude, Gemini & Perplexity — daily, with full question-level breakdown.
            </p>
          </div>
          <Link href="/login" style={{
            display: "inline-block", fontFamily: F.mono, fontSize: 12, fontWeight: 700,
            letterSpacing: "0.08em", color: "#000", background: C.text,
            padding: "12px 28px", textDecoration: "none", whiteSpace: "nowrap", flexShrink: 0,
          }}>
            START TRACKING →
          </Link>
        </div>
      </div>
    </div>
  );
}

const thStyle: React.CSSProperties = {
  fontFamily: "'JetBrains Mono', monospace",
  fontSize: 9,
  color: "#666",
  letterSpacing: "0.12em",
  padding: "10px 8px",
  fontWeight: 400,
};
