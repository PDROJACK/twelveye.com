"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { getSupabaseBrowser } from "@/lib/supabase/client";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Competitor { id: string; name: string; }
interface Question { id: string; text: string; }
interface Brand {
  id: string;
  name: string;
  domain: string | null;
  competitors: Competitor[];
  questions: Question[];
}

interface LLMResponse {
  rawResponseId: string;
  provider: string;
  model: string;
  rawText: string | null;
  brandMentioned: boolean | null;
  sentiment: "positive" | "neutral" | "negative" | null;
  position: number | null;
  quote: string | null;
  competitorMentions: Array<{ name: string; position: number | null }>;
}

interface QuestionResult {
  id: string;
  text: string;
  responses: LLMResponse[];
}

interface RunResult {
  run: { id: string; runDate: string; status: string } | null;
  score: {
    score: number;
    mentionRate: number;
    sentimentScore: number;
    positionScore: number;
    shareOfVoice: number;
    llmCount: number;
  } | null;
  questions: QuestionResult[];
}

interface RunSummary {
  id: string;
  runDate: string;
  status: string;
  score: number | null;
  mentionRate: number | null;
  llmCount: number | null;
}

type ActiveView = "overview" | "questions" | "runs";

const PROVIDER_LABELS: Record<string, string> = {
  "openai": "Azure OpenAI",
  "claude-consumer": "Claude",
  "chatgpt-consumer": "ChatGPT",
};

function providerLabel(p: string) {
  return PROVIDER_LABELS[p] ?? p;
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }).toUpperCase();
}

// ─── Theme ────────────────────────────────────────────────────────────────────

interface Colors {
  base: string; panel: string; hover: string;
  borderDim: string; borderFocus: string;
  textPrimary: string; textMuted: string;
  accentBg: string; accentText: string;
  chartLine: string; chartGrid: string;
  chartCrosshair: string; chartTagBg: string;
  scoreHigh: string;  // green  — ≥70
  scoreMid: string;   // amber  — 40–69
  scoreLow: string;   // red    — <40
}

const DARK: Colors = {
  base: "#0A0A0A", panel: "#161616", hover: "#1E1E1E",
  borderDim: "#2A2A2A", borderFocus: "#444444",
  textPrimary: "#EDEDED", textMuted: "#777777",
  accentBg: "#FFFFFF", accentText: "#000000",
  chartLine: "#DDDDDD", chartGrid: "#222222",
  chartCrosshair: "#3A3A3A", chartTagBg: "#161616",
  scoreHigh: "#4CAF72", scoreMid: "#C99228", scoreLow: "#E05252",
};

const LIGHT: Colors = {
  base: "#E8E8E5", panel: "#F2F2EF", hover: "#E0E0DC",
  borderDim: "#CACAC6", borderFocus: "#888888",
  textPrimary: "#111111", textMuted: "#444444",
  accentBg: "#111111", accentText: "#FFFFFF",
  chartLine: "#111111", chartGrid: "#CACAC6",
  chartCrosshair: "#888888", chartTagBg: "#F2F2EF",
  scoreHigh: "#2A7D4A", scoreMid: "#9A6E10", scoreLow: "#C43232",
};

// ─── Semantic color helpers ────────────────────────────────────────────────────

function scoreColor(val: number, c: Colors): string {
  if (val >= 70) return c.scoreHigh;
  if (val >= 40) return c.scoreMid;
  return c.scoreLow;
}

function sentimentColor(s: string | null, c: Colors): string {
  if (s === "positive") return c.scoreHigh;
  if (s === "neutral")  return c.scoreMid;
  if (s === "negative") return c.scoreLow;
  return c.textMuted;
}

function positionColor(p: number | null, c: Colors): string {
  if (p === null) return c.textMuted;
  if (p <= 2) return c.scoreHigh;
  if (p === 3) return c.scoreMid;
  return c.scoreLow;
}

// ─── SVG Line Chart ───────────────────────────────────────────────────────────

function periodCutoff(period: string): Date | null {
  const now = new Date();
  if (period === "1H") return new Date(now.getTime() - 60 * 60 * 1000);
  if (period === "1D") return new Date(now.getTime() - 24 * 60 * 60 * 1000);
  if (period === "1W") return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  if (period === "1M") return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  return null; // ALL
}

function LineChart({ runs, period, c }: { runs: RunSummary[]; period: string; c: Colors }) {
  const W = 600; const H = 160;
  const PAD = { top: 16, right: 16, bottom: 24, left: 44 };
  const cW = W - PAD.left - PAD.right;
  const cH = H - PAD.top - PAD.bottom;
  const [mouse, setMouse] = useState<{ x: number; y: number; val: number; date: string } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const data = useMemo(() => {
    const cutoff = periodCutoff(period);
    return runs
      .filter((r) => r.score !== null && r.status === "completed")
      .filter((r) => !cutoff || new Date(r.runDate) >= cutoff)
      .sort((a, b) => new Date(a.runDate).getTime() - new Date(b.runDate).getTime())
      .map((r) => ({ val: r.score!, date: r.runDate }));
  }, [runs, period]);

  const toX = (i: number) =>
    data.length === 1 ? PAD.left + cW / 2 : PAD.left + (i / (data.length - 1)) * cW;
  const toY = (v: number) => PAD.top + cH - (v / 100) * cH;

  const lineColor = data.length > 0 ? scoreColor(data[data.length - 1]!.val, c) : c.textMuted;
  const points = data.map((d, i) => `${toX(i)},${toY(d.val)}`).join(" ");

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || data.length === 0) return;
    const rawX = (e.clientX - rect.left) * (W / rect.width);
    const clX = Math.max(PAD.left, Math.min(PAD.left + cW, rawX));
    const idx = Math.round(((clX - PAD.left) / cW) * (data.length - 1));
    const pt = data[Math.max(0, Math.min(data.length - 1, idx))]!;
    setMouse({ x: toX(idx), y: toY(pt.val), val: pt.val, date: pt.date });
  };

  return (
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: H, display: "block", cursor: data.length > 0 ? "crosshair" : "default" }}
      onMouseMove={handleMouseMove} onMouseLeave={() => setMouse(null)}>
      {/* Grid lines */}
      {[0, 25, 50, 75, 100].map((pct) => {
        const y = PAD.top + cH - (pct / 100) * cH;
        return (
          <g key={pct}>
            <line x1={PAD.left} y1={y} x2={PAD.left + cW} y2={y} stroke={c.chartGrid} strokeWidth="1" strokeDasharray="2 4" />
            <text x={PAD.left - 6} y={y + 4} textAnchor="end" fill={c.textMuted} fontSize={10} fontFamily="JetBrains Mono, monospace">{pct}</text>
          </g>
        );
      })}

      {data.length === 0 ? (
        <text x={PAD.left + cW / 2} y={PAD.top + cH / 2} textAnchor="middle"
          fill={c.textMuted} fontSize={10} fontFamily="JetBrains Mono, monospace" letterSpacing="2">
          NO SCAN DATA IN THIS PERIOD
        </text>
      ) : (
        <>
          {/* Colored score zone bands */}
          <rect x={PAD.left} y={PAD.top} width={cW} height={cH * 0.3} fill={c.scoreHigh} fillOpacity={0.04} />
          <rect x={PAD.left} y={PAD.top + cH * 0.3} width={cW} height={cH * 0.3} fill={c.scoreMid} fillOpacity={0.04} />
          <rect x={PAD.left} y={PAD.top + cH * 0.6} width={cW} height={cH * 0.4} fill={c.scoreLow} fillOpacity={0.04} />

          {/* Line */}
          {data.length > 1 && (
            <polyline points={points} fill="none" stroke={lineColor} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          )}

          {/* Data point dots */}
          {data.map((d, i) => (
            <circle key={i} cx={toX(i)} cy={toY(d.val)} r={data.length === 1 ? 4 : 2.5}
              fill={lineColor} stroke={c.base} strokeWidth="1.5" />
          ))}

          {/* Date labels on x-axis for first and last */}
          {data.length >= 2 && (() => {
            const fmt = (s: string) => new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase();
            return (
              <>
                <text x={toX(0)} y={H - 4} textAnchor="middle" fill={c.textMuted} fontSize={8} fontFamily="JetBrains Mono, monospace">{fmt(data[0]!.date)}</text>
                <text x={toX(data.length - 1)} y={H - 4} textAnchor="middle" fill={c.textMuted} fontSize={8} fontFamily="JetBrains Mono, monospace">{fmt(data[data.length - 1]!.date)}</text>
              </>
            );
          })()}

          {/* Crosshair tooltip */}
          {mouse && (
            <>
              <line x1={mouse.x} y1={PAD.top} x2={mouse.x} y2={PAD.top + cH} stroke={c.chartCrosshair} strokeWidth="1" strokeDasharray="2 4" />
              <line x1={PAD.left} y1={mouse.y} x2={PAD.left + cW} y2={mouse.y} stroke={c.chartCrosshair} strokeWidth="1" strokeDasharray="2 4" />
              <rect x={mouse.x + 6} y={mouse.y - 26} width={68} height={24} fill={c.chartTagBg} stroke={lineColor} strokeWidth="1" />
              <text x={mouse.x + 40} y={mouse.y - 14} textAnchor="middle" fill={lineColor} fontSize={11} fontFamily="JetBrains Mono, monospace" fontWeight="700">{Math.round(mouse.val)}</text>
              <text x={mouse.x + 40} y={mouse.y - 4} textAnchor="middle" fill={c.textMuted} fontSize={7} fontFamily="JetBrains Mono, monospace">
                {new Date(mouse.date).toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase()}
              </text>
            </>
          )}
        </>
      )}
    </svg>
  );
}

// ─── Mode Toggle Icon ─────────────────────────────────────────────────────────

function ModeIcon({ isDark }: { isDark: boolean }) {
  if (isDark) return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <circle cx="7" cy="7" r="2.5" stroke="#666666" strokeWidth="1" />
      <path d="M7 1v1.5M7 11.5V13M1 7h1.5M11.5 7H13M2.93 2.93l1.06 1.06M10.01 10.01l1.06 1.06M2.93 11.07l1.06-1.06M10.01 3.99l1.06-1.06" stroke="#666666" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path d="M11.5 8.5A5 5 0 0 1 5.5 2.5a5 5 0 1 0 6 6z" stroke="#888888" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

// ─── LLM Response Log (shared between Overview and Runs) ─────────────────────

function ResponseLog({
  questions, expandedId, onToggleExpand, c,
}: {
  questions: QuestionResult[];
  expandedId: string | null;
  onToggleExpand: (id: string) => void;
  c: Colors;
}) {
  return (
    <>
      {questions.map((q, qi) => (
        <div key={q.id} style={qi !== 0 ? { borderTop: `1px solid ${c.borderDim}` } : {}}>
          <div style={{
            padding: "10px 14px", background: c.base,
            display: "flex", alignItems: "flex-start", gap: 12,
            borderBottom: `1px solid ${c.borderDim}`,
          }}>
            <span style={{ fontFamily: FONT_MONO, fontSize: 10, color: c.textMuted, letterSpacing: "0.1em", marginTop: 2, flexShrink: 0 }}>Q{qi + 1}</span>
            <span style={{ color: c.textPrimary, fontSize: 13, fontWeight: 500 }}>{q.text}</span>
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                {["PROVIDER", "MODEL", "MENTIONED", "SENTIMENT", "POSITION", "QUOTE", ""].map((h) => (
                  <th key={h} style={{
                    fontFamily: FONT_MONO, fontSize: 10, color: c.textMuted, letterSpacing: "0.12em",
                    padding: "8px 14px", textAlign: h === "POSITION" ? "right" : "left",
                    borderBottom: `1px solid ${c.borderDim}`, fontWeight: 400, background: c.base,
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {q.responses.map((r) => {
                const rowId = `${q.id}__${r.provider}`;
                const isExpanded = expandedId === rowId;
                const rowAccent = r.brandMentioned === true ? c.scoreHigh : r.brandMentioned === false ? c.scoreLow : c.borderFocus;
                return (
                  <>
                    <tr
                      key={rowId}
                      className="data-row"
                      onClick={() => onToggleExpand(rowId)}
                      style={{
                        borderBottom: isExpanded ? "none" : `1px solid ${c.borderDim}`,
                        cursor: r.rawText ? "pointer" : "default",
                        transition: "background 150ms ease-in-out",
                      }}
                    >
                      {/* Left accent border via first cell */}
                      <td style={{ padding: "10px 14px", fontSize: 13, color: c.textPrimary, fontWeight: 500, borderLeft: `3px solid ${rowAccent}` }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ width: 6, height: 6, borderRadius: "50%", background: rowAccent, flexShrink: 0, display: "inline-block" }} />
                          {providerLabel(r.provider)}
                        </div>
                      </td>
                      <td style={{ padding: "10px 14px", fontFamily: FONT_MONO, fontSize: 11, color: c.textMuted }}>{r.model}</td>
                      <td style={{ padding: "10px 14px" }}>
                        <span style={{
                          fontFamily: FONT_MONO, fontSize: 10, letterSpacing: "0.08em",
                          padding: "2px 6px", display: "inline-block",
                          color: r.brandMentioned === true ? c.scoreHigh : r.brandMentioned === false ? c.scoreLow : c.textMuted,
                          border: `1px solid ${r.brandMentioned === true ? c.scoreHigh : r.brandMentioned === false ? c.scoreLow : c.borderFocus}`,
                        }}>
                          {r.brandMentioned === null ? "—" : r.brandMentioned ? "YES" : "NO"}
                        </span>
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        {r.sentiment
                          ? <span style={{ fontFamily: FONT_MONO, fontSize: 10, color: sentimentColor(r.sentiment, c), border: `1px solid ${sentimentColor(r.sentiment, c)}`, padding: "2px 6px", letterSpacing: "0.08em", display: "inline-block" }}>{r.sentiment.toUpperCase()}</span>
                          : <span style={mono(c, 11, true)}>—</span>}
                      </td>
                      <td style={{ padding: "10px 14px", fontFamily: FONT_MONO, fontSize: 12, fontWeight: 600, color: positionColor(r.position, c), textAlign: "right" }}>
                        {r.position != null ? `#${r.position}` : "—"}
                      </td>
                      <td style={{ padding: "10px 14px", fontSize: 12, fontStyle: "italic", maxWidth: 280, color: r.quote ? c.textPrimary : c.textMuted }}>
                        {r.quote ? `"${r.quote.substring(0, 80)}${r.quote.length > 80 ? "..." : ""}"` : "—"}
                      </td>
                      <td style={{ padding: "10px 14px", textAlign: "right" }}>
                        {r.rawText && (
                          <span style={{ fontFamily: FONT_MONO, fontSize: 9, color: c.textMuted, letterSpacing: "0.1em", userSelect: "none" }}>
                            {isExpanded ? "▲ HIDE" : "▼ RAW"}
                          </span>
                        )}
                      </td>
                    </tr>
                    {isExpanded && r.rawText && (
                      <tr key={`${rowId}__raw`} style={{ borderBottom: `1px solid ${c.borderDim}` }}>
                        <td colSpan={7} style={{ padding: "0" }}>
                          <div style={{
                            padding: "14px 16px",
                            background: c.hover,
                            borderTop: `1px solid ${c.borderDim}`,
                            borderLeft: `2px solid ${c.borderFocus}`,
                          }}>
                            <div style={{ fontFamily: FONT_MONO, fontSize: 9, color: c.textMuted, letterSpacing: "0.15em", marginBottom: 8 }}>
                              RAW LLM RESPONSE · {providerLabel(r.provider).toUpperCase()} · {r.model}
                            </div>
                            <pre style={{
                              fontFamily: FONT_MONO, fontSize: 11, color: c.textPrimary,
                              whiteSpace: "pre-wrap", wordBreak: "break-word",
                              lineHeight: 1.6, margin: 0,
                              maxHeight: 320, overflowY: "auto",
                            }}>
                              {r.rawText}
                            </pre>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
    </>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function DashboardClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const brandIdParam = searchParams.get("brandId");
  const isNew = searchParams.get("new") === "1";

  // ── Core state
  const [brands, setBrands] = useState<Brand[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string | null>(brandIdParam);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(true);
  const [activePeriod, setActivePeriod] = useState<"1H" | "1D" | "1W" | "1M" | "ALL">("ALL");
  const [activeView, setActiveView] = useState<ActiveView>("overview");

  // ── Share state
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  const handleShare = async () => {
    if (!selectedBrandId || !runResult?.run?.id) return;
    setSharing(true);
    const res = await fetch("/api/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ runId: runResult.run.id, brandId: selectedBrandId }),
    });
    const data = await res.json() as { url?: string };
    if (data.url) {
      setShareUrl(data.url);
      await navigator.clipboard.writeText(data.url).catch(() => null);
    }
    setSharing(false);
  };

  // ── Raw text expansion
  const [expandedRawId, setExpandedRawId] = useState<string | null>(null);
  const toggleExpand = (id: string) => setExpandedRawId((prev) => (prev === id ? null : id));

  // ── Questions view state
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [addingQuestion, setAddingQuestion] = useState(false);
  const [newQuestionText, setNewQuestionText] = useState("");

  // ── Runs view state
  const [runs, setRuns] = useState<RunSummary[]>([]);
  const [runsLoading, setRunsLoading] = useState(false);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [runsResult, setRunsResult] = useState<RunResult | null>(null);
  const [runsResultLoading, setRunsResultLoading] = useState(false);
  const [runsFilterDate, setRunsFilterDate] = useState("");
  const [runsFilterLLM, setRunsFilterLLM] = useState("");
  const [runsFilterQuestion, setRunsFilterQuestion] = useState("");
  const [runsExpandedId, setRunsExpandedId] = useState<string | null>(null);

  const c = isDark ? DARK : LIGHT;

  // ── Data fetching
  const fetchResults = useCallback(async (brandId: string) => {
    const res = await fetch(`/api/results?brandId=${brandId}`);
    const data = await res.json() as RunResult;
    setRunResult(data.run ? data : null);
  }, []);

  const fetchRuns = useCallback(async (brandId: string) => {
    setRunsLoading(true);
    const res = await fetch(`/api/runs?brandId=${brandId}`);
    const data = await res.json() as { runs?: RunSummary[] };
    setRuns(data.runs ?? []);
    setRunsLoading(false);
  }, []);

  const fetchBrands = useCallback(async () => {
    const res = await fetch("/api/brands");
    const data = await res.json() as { brands?: Brand[] };
    if (data.brands) {
      setBrands(data.brands);
      const id = selectedBrandId ?? data.brands[0]?.id ?? null;
      setSelectedBrandId(id);
      if (id) await Promise.all([fetchResults(id), fetchRuns(id)]);
    }
    setLoading(false);
  }, [selectedBrandId, fetchResults, fetchRuns]);

  useEffect(() => { void fetchBrands(); }, [fetchBrands]);

  const fetchRunResult = useCallback(async (brandId: string, runId: string) => {
    setRunsResultLoading(true);
    const res = await fetch(`/api/results?brandId=${brandId}&runId=${runId}`);
    const data = await res.json() as RunResult;
    setRunsResult(data.run ? data : null);
    setRunsResultLoading(false);
  }, []);

  // Load runs when switching to runs view
  useEffect(() => {
    if (activeView === "runs" && selectedBrandId) {
      void fetchRuns(selectedBrandId);
    }
  }, [activeView, selectedBrandId, fetchRuns]);

  // Load run detail when a run is selected
  useEffect(() => {
    if (selectedRunId && selectedBrandId) {
      void fetchRunResult(selectedBrandId, selectedRunId);
    }
  }, [selectedRunId, selectedBrandId, fetchRunResult]);

  const handleLogout = async () => {
    await getSupabaseBrowser().auth.signOut();
    router.push("/login");
  };

  const handleBrandChange = async (id: string) => {
    setSelectedBrandId(id);
    setRunResult(null);
    setSelectedRunId(null);
    setRunsResult(null);
    setRuns([]);
    router.replace(`/?brandId=${id}`);
    await Promise.all([fetchResults(id), fetchRuns(id)]);
  };

  const handleRun = async () => {
    if (!selectedBrandId) return;
    setRunning(true); setError(null);
    const res = await fetch("/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brandId: selectedBrandId }),
    });
    const data = await res.json() as { error?: string };
    if (!res.ok) { setError(data.error ?? "Run failed."); }
    else { await fetchResults(selectedBrandId); }
    setRunning(false);
  };

  // ── Questions CRUD
  const handleSaveQuestion = async (id: string) => {
    if (!editingText.trim()) return;
    setSavingQuestion(true);
    const res = await fetch("/api/questions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, text: editingText }),
    });
    if (res.ok) {
      setBrands((prev) => prev.map((b) => ({
        ...b,
        questions: b.questions.map((q) => q.id === id ? { ...q, text: editingText.trim() } : q),
      })));
      setEditingQuestionId(null);
    }
    setSavingQuestion(false);
  };

  const handleDeleteQuestion = async (id: string) => {
    const res = await fetch(`/api/questions?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setBrands((prev) => prev.map((b) => ({
        ...b,
        questions: b.questions.filter((q) => q.id !== id),
      })));
    }
  };

  const handleAddQuestion = async () => {
    if (!newQuestionText.trim() || !selectedBrandId) return;
    setAddingQuestion(true);
    const res = await fetch("/api/questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brandId: selectedBrandId, text: newQuestionText }),
    });
    const data = await res.json() as { question?: Question };
    if (res.ok && data.question) {
      setBrands((prev) => prev.map((b) =>
        b.id === selectedBrandId ? { ...b, questions: [...b.questions, data.question!] } : b
      ));
      setNewQuestionText("");
    }
    setAddingQuestion(false);
  };

  const selectedBrand = brands.find((b) => b.id === selectedBrandId);

  // ── Runs view: derived filtered data
  const filteredRunsResult = useMemo((): RunResult | null => {
    if (!runsResult) return null;
    let questions = runsResult.questions;
    if (runsFilterLLM) {
      questions = questions.map((q) => ({
        ...q,
        responses: q.responses.filter((r) => r.provider === runsFilterLLM),
      })).filter((q) => q.responses.length > 0);
    }
    if (runsFilterQuestion) {
      questions = questions.filter((q) => q.id === runsFilterQuestion);
    }
    return { ...runsResult, questions };
  }, [runsResult, runsFilterLLM, runsFilterQuestion]);

  const filteredRuns = useMemo(() => {
    if (!runsFilterDate) return runs;
    return runs.filter((r) => r.runDate === runsFilterDate);
  }, [runs, runsFilterDate]);

  // All providers seen in the selected run (for LLM filter dropdown)
  const runProviders = useMemo(() => {
    if (!runsResult) return [];
    const seen = new Set<string>();
    runsResult.questions.forEach((q) => q.responses.forEach((r) => seen.add(r.provider)));
    return Array.from(seen);
  }, [runsResult]);

  // ── Loading / empty states
  if (loading) return (
    <div style={{ ...makeShell(c), alignItems: "center", justifyContent: "center" }}>
      <span style={mono(c, 11, true)}>INITIALIZING...</span>
    </div>
  );

  if (brands.length === 0) return (
    <div style={{ ...makeShell(c), alignItems: "center", justifyContent: "center" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ ...mono(c, 10, true), marginBottom: 16 }}>TWELVEYE / NO BRANDS CONFIGURED</div>
        <div style={{ fontSize: 22, fontWeight: 700, color: c.textPrimary, marginBottom: 6 }}>Twelveye</div>
        <div style={{ color: c.textMuted, fontSize: 13, marginBottom: 28 }}>No brands tracked yet.</div>
        <Link href="/setup" style={makeBtnPrimary(c)}>TRACK YOUR FIRST BRAND</Link>
      </div>
    </div>
  );

  const score = runResult?.score;
  const metrics = [
    { label: "VISIBILITY SCORE", value: score ? score.score.toString() : "—", raw: score?.score ?? null },
    { label: "MENTION RATE", value: score ? `${score.mentionRate}%` : "—", raw: score?.mentionRate ?? null },
    { label: "SENTIMENT", value: score ? score.sentimentScore.toString() : "—", raw: score?.sentimentScore ?? null },
    { label: "SHARE OF VOICE", value: score ? `${score.shareOfVoice}%` : "—", raw: score?.shareOfVoice ?? null },
  ];
  const uniqueProviderCount = new Set(
    runResult?.questions.flatMap((q) => q.responses.map((r) => r.provider)) ?? []
  ).size;
  const displayLLMCount = uniqueProviderCount || score?.llmCount || 0;
  const questionCount = runResult?.questions.length ?? 0;
  const modelCount = score
    ? `${displayLLMCount} MODEL${displayLLMCount !== 1 ? "S" : ""} · ${questionCount} QUESTION${questionCount !== 1 ? "S" : ""}`
    : "NO DATA";
  const lastRunDate = runResult?.run ? fmtDate(runResult.run.runDate) : null;

  const NAV_ITEMS: Array<{ label: string; view: ActiveView }> = [
    { label: "OVERVIEW", view: "overview" },
    { label: "QUESTIONS", view: "questions" },
    { label: "RUNS", view: "runs" },
  ];

  return (
    <div style={makeShell(c)}>

      {/* ── Sidebar ── */}
      <aside style={{
        width: 220, background: c.panel, borderRight: `1px solid ${c.borderDim}`,
        display: "flex", flexDirection: "column", flexShrink: 0, overflow: "hidden",
      }}>
        <div style={{
          padding: "16px", display: "flex", alignItems: "center", gap: 10,
          borderBottom: `1px solid ${c.borderDim}`, flexShrink: 0,
        }}>
          <div style={{ width: 12, height: 12, background: c.textPrimary, flexShrink: 0 }} />
          <span style={{ fontFamily: FONT_MONO, fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", color: c.textPrimary }}>
            TWELVEYE
          </span>
        </div>

        {/* Brands list */}
        <div style={{ borderBottom: `1px solid ${c.borderDim}`, flexShrink: 0 }}>
          <div style={{ padding: "10px 16px 6px", fontFamily: FONT_MONO, fontSize: 9, color: c.textMuted, letterSpacing: "0.18em" }}>
            BRANDS
          </div>
          <div style={{ overflow: "auto", maxHeight: 180 }}>
            {brands.map((b) => {
              const isActive = b.id === selectedBrandId;
              return (
                <div key={b.id} onClick={() => void handleBrandChange(b.id)} style={{
                  padding: "8px 16px", cursor: "pointer",
                  fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.04em",
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  transition: "all 150ms ease-in-out",
                  background: isActive ? c.hover : "transparent",
                  borderLeft: isActive ? `1px solid ${c.textPrimary}` : `1px solid transparent`,
                  color: isActive ? c.textPrimary : c.textMuted,
                }}>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.name}</span>
                  {isActive && <span style={{ fontFamily: FONT_MONO, fontSize: 8, color: c.textMuted, letterSpacing: "0.1em", flexShrink: 0, marginLeft: 6 }}>ACTIVE</span>}
                </div>
              );
            })}
          </div>
          <Link href="/setup" style={{
            display: "flex", alignItems: "center", gap: 8, padding: "8px 16px", textDecoration: "none",
            fontFamily: FONT_MONO, fontSize: 11, color: c.textMuted, letterSpacing: "0.06em",
            transition: "all 150ms ease-in-out", borderTop: `1px solid ${c.borderDim}`,
          }}>
            <span style={{ fontSize: 14, lineHeight: 1 }}>+</span>
            <span>ADD BRAND</span>
          </Link>
        </div>

        {/* Nav */}
        <nav style={{ padding: "8px 0", flex: 1 }}>
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.view;
            return (
              <div key={item.view} onClick={() => setActiveView(item.view)} style={{
                padding: "9px 16px", cursor: "pointer",
                fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.08em",
                color: isActive ? c.textPrimary : c.textMuted,
                background: isActive ? c.hover : "transparent",
                borderLeft: isActive ? `1px solid ${c.textPrimary}` : `1px solid transparent`,
                transition: "all 150ms ease-in-out",
              }}>
                {item.label}
              </div>
            );
          })}
          {/* Placeholder items */}
          {["COMPETITORS", "SETTINGS"].map((label) => (
            <div key={label} style={{
              padding: "9px 16px", fontFamily: FONT_MONO, fontSize: 11,
              color: c.borderFocus, letterSpacing: "0.08em", cursor: "not-allowed",
            }}>
              {label}
            </div>
          ))}
        </nav>

        <div style={{ padding: "12px 16px", borderTop: `1px solid ${c.borderDim}`, flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
            <div className="pulse" style={{ width: 6, height: 6, background: c.textPrimary, borderRadius: "50%", flexShrink: 0 }} />
            <span style={mono(c, 11, false)}>{running ? "SCANNING..." : "SYSTEM READY"}</span>
          </div>
          {lastRunDate && <div style={mono(c, 10, true)}>LAST RUN: {lastRunDate}</div>}
          <div style={{ ...mono(c, 10, true), marginTop: 3 }}>
            {score ? `${displayLLMCount} LLM${displayLLMCount !== 1 ? "S" : ""} QUERIED` : "AWAITING SCAN"}
          </div>
          <button onClick={() => void handleLogout()} style={{
            marginTop: 10, width: "100%", background: "transparent",
            border: `1px solid ${c.borderDim}`, color: c.textMuted,
            fontFamily: FONT_MONO, fontSize: 10, letterSpacing: "0.1em",
            padding: "6px 0", cursor: "pointer", transition: "all 150ms ease-in-out",
          }}>
            SIGN OUT
          </button>
        </div>
      </aside>

      {/* ── Main ── */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>

        {/* ── Header ── */}
        <header style={{
          height: 48, background: c.panel, borderBottom: `1px solid ${c.borderDim}`,
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "0 20px", flexShrink: 0,
        }}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: c.textMuted, letterSpacing: "0.06em" }}>
            WORKSPACE / <span style={{ color: c.textPrimary }}>{selectedBrand?.name?.toUpperCase() ?? "ANALYTICS"}</span>
            <span style={{ marginLeft: 8, color: c.borderFocus }}>/ {activeView.toUpperCase()}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {selectedBrandId && runResult?.run && (
              <button onClick={() => void handleShare()} disabled={sharing} style={{
                fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.08em",
                color: shareUrl ? c.scoreHigh : c.textMuted,
                background: "transparent", cursor: sharing ? "wait" : "pointer",
                border: `1px solid ${shareUrl ? c.scoreHigh : c.borderDim}`, padding: "0 12px",
                height: 28, display: "flex", alignItems: "center", gap: 6,
                transition: "all 150ms ease-in-out",
              }}>
                <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
                  <circle cx="9" cy="2" r="1.5" stroke="currentColor" strokeWidth="1" />
                  <circle cx="2" cy="5.5" r="1.5" stroke="currentColor" strokeWidth="1" />
                  <circle cx="9" cy="9" r="1.5" stroke="currentColor" strokeWidth="1" />
                  <line x1="3.4" y1="4.7" x2="7.6" y2="2.8" stroke="currentColor" strokeWidth="1" />
                  <line x1="3.4" y1="6.3" x2="7.6" y2="8.2" stroke="currentColor" strokeWidth="1" />
                </svg>
                {sharing ? "SHARING..." : shareUrl ? "LINK COPIED ✓" : "SHARE"}
              </button>
            )}
            {selectedBrandId && (
              <a href={`/report?brandId=${selectedBrandId}`} target="_blank" rel="noopener noreferrer" style={{
                fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.08em",
                color: c.textMuted, textDecoration: "none",
                border: `1px solid ${c.borderDim}`, padding: "0 12px",
                height: 28, display: "flex", alignItems: "center", gap: 6,
                transition: "all 150ms ease-in-out",
              }}>
                <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
                  <path d="M2 9.5h7M5.5 1v7M2.5 4l3-3 3 3" stroke={c.textMuted} strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                EXPORT PDF
              </a>
            )}
            <div className="search-bar" style={{
              width: 256, background: c.base, border: `1px solid ${c.borderDim}`,
              display: "flex", alignItems: "center", gap: 8, padding: "0 10px",
              height: 28, transition: "border-color 150ms ease-in-out",
            }}>
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" style={{ flexShrink: 0 }}>
                <circle cx="5" cy="5" r="3.5" stroke={c.textMuted} strokeWidth="1" />
                <line x1="7.8" y1="7.8" x2="11" y2="11" stroke={c.textMuted} strokeWidth="1" />
              </svg>
              <input type="text" placeholder="CMD+K to search..." style={{
                background: "transparent", border: "none", outline: "none",
                fontFamily: FONT_MONO, fontSize: 11, color: c.textPrimary, width: "100%",
              }} />
            </div>
            <button onClick={() => setIsDark(!isDark)} style={{
              width: 28, height: 28, border: `1px solid ${c.borderDim}`,
              background: "transparent", display: "flex", alignItems: "center",
              justifyContent: "center", cursor: "pointer", transition: "background 150ms ease-in-out",
            }}>
              <ModeIcon isDark={isDark} />
            </button>
          </div>
        </header>

        {/* ── View content ── */}
        <div style={{ flex: 1, overflow: "auto", display: "flex", flexDirection: "column" }}>

          {/* ════════ OVERVIEW ════════ */}
          {activeView === "overview" && (
            <>
              {isNew && (
                <div style={{ background: c.panel, borderBottom: `1px solid ${c.borderFocus}`, padding: "10px 20px", color: c.textPrimary, flexShrink: 0 }}>
                  <span style={mono(c, 11, false)}>BRAND ADDED — RUN SCAN TO CHECK LLM VISIBILITY</span>
                </div>
              )}

              {/* Metrics grid */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", borderBottom: `1px solid ${c.borderDim}`, flexShrink: 0 }}>
                {metrics.map((m) => (
                  <div key={m.label} style={{ background: c.panel, borderRight: `1px solid ${c.borderDim}`, padding: "16px 20px" }}>
                    <div style={{ fontFamily: FONT_MONO, fontSize: 10, color: c.textMuted, letterSpacing: "0.15em", marginBottom: 10 }}>{m.label}</div>
                    <div style={{ fontFamily: FONT_MONO, fontSize: 28, fontWeight: 500, letterSpacing: "-0.02em", lineHeight: 1, marginBottom: 10, color: m.raw !== null ? scoreColor(m.raw, c) : c.textPrimary }}>{m.value}</div>
                    <div style={{ borderTop: `1px solid ${c.borderDim}`, paddingTop: 8 }}>
                      <span style={mono(c, 11, true)}>{modelCount}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Chart + scan control */}
              <div style={{ display: "flex", borderBottom: `1px solid ${c.borderDim}`, flexShrink: 0 }}>
                <div style={{ flex: "2 1 0", background: c.panel, borderRight: `1px solid ${c.borderDim}` }}>
                  <div style={makePanelHeader(c)}>
                    <span style={mono(c, 10, true, "0.15em")}>PERFORMANCE</span>
                    <div style={{ display: "flex" }}>
                      {(["1H", "1D", "1W", "1M", "ALL"] as const).map((p) => (
                        <button key={p} onClick={() => setActivePeriod(p)} style={p === activePeriod ? {
                          fontFamily: FONT_MONO, fontSize: 11, color: c.accentText, background: c.accentBg,
                          border: `1px solid ${c.accentBg}`, borderLeft: "none", padding: "3px 8px", cursor: "pointer", lineHeight: 1,
                        } : {
                          fontFamily: FONT_MONO, fontSize: 11, color: c.textMuted, background: "transparent",
                          border: `1px solid ${c.borderDim}`, borderLeft: "none", padding: "3px 8px", cursor: "pointer",
                          transition: "all 150ms ease-in-out", lineHeight: 1,
                        }}>{p}</button>
                      ))}
                    </div>
                  </div>
                  <div style={{ padding: "12px 16px 16px" }}>
                    <LineChart runs={runs} period={activePeriod} c={c} />
                  </div>
                </div>
                <div style={{ flex: "1 1 0", background: c.panel, display: "flex", flexDirection: "column", minWidth: 200 }}>
                  <div style={makePanelHeader(c)}>
                    <span style={mono(c, 10, true, "0.15em")}>SCAN CONTROL</span>
                  </div>
                  <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 0, flex: 1 }}>
                    {[
                      { key: "BRAND", val: selectedBrand?.name ?? "—" },
                      { key: "QUESTIONS", val: (selectedBrand?.questions?.length ?? 0).toString() },
                      { key: "COMPETITORS", val: (selectedBrand?.competitors?.length ?? 0).toString() },
                      { key: "STATUS", val: running ? "SCANNING..." : score ? `SCORE ${score.score}` : "AWAITING SCAN" },
                    ].map(({ key, val }) => (
                      <div key={key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: `1px solid ${c.borderDim}` }}>
                        <span style={mono(c, 10, true)}>{key}</span>
                        <span style={mono(c, 12, false)}>{val}</span>
                      </div>
                    ))}
                    <div style={{ flex: 1 }} />
                    <button onClick={() => void handleRun()} disabled={running || !selectedBrandId} style={{
                      ...makeBtnPrimary(c), width: "100%", display: "block", textAlign: "center",
                      opacity: (running || !selectedBrandId) ? 0.4 : 1,
                      cursor: (running || !selectedBrandId) ? "not-allowed" : "pointer",
                    }}>
                      {running ? "SCANNING..." : "RUN SCAN"}
                    </button>
                    {running && <div style={{ ...mono(c, 10, true), marginTop: 8, textAlign: "center" }}>QUERYING LLMS...</div>}
                    {error && (
                      <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: c.textPrimary, border: `1px solid ${c.borderFocus}`, padding: "8px 10px", background: c.panel, marginTop: 8 }}>
                        {error.toUpperCase()}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* LLM response log */}
              {runResult?.questions && runResult.questions.length > 0 && (
                <div style={{ background: c.panel, flex: 1 }}>
                  <div style={makePanelHeader(c)}>
                    <span style={mono(c, 10, true, "0.15em")}>LLM RESPONSE LOG</span>
                    <span style={mono(c, 10, true)}>{runResult.questions.length} QUESTION{runResult.questions.length !== 1 ? "S" : ""}</span>
                  </div>
                  <ResponseLog questions={runResult.questions} expandedId={expandedRawId} onToggleExpand={toggleExpand} c={c} />
                </div>
              )}

              {!runResult && (
                <div style={{ background: c.panel, padding: 48, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", flex: 1 }}>
                  <div style={mono(c, 10, true)}>NO SCAN DATA AVAILABLE</div>
                  <div style={{ color: c.textPrimary, fontSize: 20, fontWeight: 700, margin: "8px 0" }}>{selectedBrand?.name ?? "—"}</div>
                  <div style={mono(c, 10, true)}>
                    {selectedBrand?.questions?.length ?? 0} QUESTION{(selectedBrand?.questions?.length ?? 0) !== 1 ? "S" : ""} CONFIGURED
                  </div>
                </div>
              )}
            </>
          )}

          {/* ════════ QUESTIONS VIEW ════════ */}
          {activeView === "questions" && (
            <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
              <div style={makePanelHeader(c)}>
                <span style={mono(c, 10, true, "0.15em")}>
                  QUESTIONS · {selectedBrand?.questions?.length ?? 0} TRACKED
                </span>
                <button
                  onClick={() => { setNewQuestionText(""); setEditingQuestionId(null); }}
                  style={{ ...makeBtnPrimary(c), fontSize: 11, padding: "5px 14px" }}
                >
                  + ADD
                </button>
              </div>

              <div style={{ flex: 1, overflow: "auto" }}>
                {/* Add new question row */}
                <div style={{
                  display: "flex", alignItems: "center", gap: 0,
                  borderBottom: `1px solid ${c.borderDim}`,
                  background: c.hover,
                }}>
                  <span style={{ fontFamily: FONT_MONO, fontSize: 10, color: c.borderFocus, padding: "0 14px", minWidth: 44, textAlign: "center" }}>NEW</span>
                  <input
                    type="text"
                    value={newQuestionText}
                    onChange={(e) => setNewQuestionText(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") void handleAddQuestion(); }}
                    placeholder="Type a question and press Enter..."
                    style={{
                      flex: 1, background: "transparent", border: "none", outline: "none",
                      fontFamily: FONT_MONO, fontSize: 12, color: c.textPrimary,
                      padding: "12px 0", letterSpacing: "0.02em",
                    }}
                  />
                  <button
                    onClick={() => void handleAddQuestion()}
                    disabled={!newQuestionText.trim() || addingQuestion}
                    style={{
                      fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.08em",
                      background: (!newQuestionText.trim() || addingQuestion) ? "transparent" : c.accentBg,
                      color: (!newQuestionText.trim() || addingQuestion) ? c.borderFocus : c.accentText,
                      border: "none", padding: "0 16px", height: "100%", cursor: "pointer",
                      borderLeft: `1px solid ${c.borderDim}`,
                    }}
                  >
                    {addingQuestion ? "ADDING..." : "ADD"}
                  </button>
                </div>

                {/* Existing questions */}
                {(selectedBrand?.questions ?? []).length === 0 && (
                  <div style={{ padding: "48px 24px", textAlign: "center", color: c.textMuted, fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.1em" }}>
                    NO QUESTIONS YET. ADD ONE ABOVE.
                  </div>
                )}

                {(selectedBrand?.questions ?? []).map((q, qi) => {
                  const isEditing = editingQuestionId === q.id;
                  return (
                    <div key={q.id} style={{
                      display: "flex", alignItems: "stretch", gap: 0,
                      borderBottom: `1px solid ${c.borderDim}`,
                      background: isEditing ? c.hover : "transparent",
                      transition: "background 100ms ease-in-out",
                    }}>
                      <span style={{
                        fontFamily: FONT_MONO, fontSize: 10, color: c.borderFocus,
                        padding: "0 14px", minWidth: 44, display: "flex", alignItems: "center", justifyContent: "center",
                        borderRight: `1px solid ${c.borderDim}`, flexShrink: 0,
                      }}>
                        {String(qi + 1).padStart(2, "0")}
                      </span>
                      <div style={{ flex: 1, display: "flex", alignItems: "center", padding: "0 14px" }}>
                        {isEditing ? (
                          <input
                            autoFocus
                            type="text"
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") void handleSaveQuestion(q.id);
                              if (e.key === "Escape") setEditingQuestionId(null);
                            }}
                            style={{
                              flex: 1, background: "transparent", border: "none", outline: "none",
                              fontFamily: FONT_MONO, fontSize: 12, color: c.textPrimary,
                              padding: "12px 0", letterSpacing: "0.02em",
                            }}
                          />
                        ) : (
                          <span style={{ fontSize: 13, color: c.textPrimary, lineHeight: 1.5, padding: "12px 0" }}>{q.text}</span>
                        )}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 0, flexShrink: 0, borderLeft: `1px solid ${c.borderDim}` }}>
                        {isEditing ? (
                          <>
                            <button onClick={() => void handleSaveQuestion(q.id)} disabled={savingQuestion} style={{
                              fontFamily: FONT_MONO, fontSize: 10, letterSpacing: "0.08em",
                              background: c.accentBg, color: c.accentText, border: "none",
                              padding: "0 14px", height: "100%", cursor: "pointer",
                            }}>
                              {savingQuestion ? "..." : "SAVE"}
                            </button>
                            <button onClick={() => setEditingQuestionId(null)} style={{
                              fontFamily: FONT_MONO, fontSize: 10, color: c.textMuted,
                              background: "transparent", border: "none", borderLeft: `1px solid ${c.borderDim}`,
                              padding: "0 14px", height: "100%", cursor: "pointer",
                            }}>
                              ESC
                            </button>
                          </>
                        ) : (
                          <>
                            <button onClick={() => { setEditingQuestionId(q.id); setEditingText(q.text); }} style={{
                              fontFamily: FONT_MONO, fontSize: 10, color: c.textMuted, letterSpacing: "0.08em",
                              background: "transparent", border: "none",
                              padding: "0 14px", height: "100%", cursor: "pointer",
                              transition: "color 150ms ease-in-out",
                            }}>
                              EDIT
                            </button>
                            <button onClick={() => void handleDeleteQuestion(q.id)} style={{
                              fontFamily: FONT_MONO, fontSize: 10, color: c.borderFocus, letterSpacing: "0.08em",
                              background: "transparent", border: "none", borderLeft: `1px solid ${c.borderDim}`,
                              padding: "0 14px", height: "100%", cursor: "pointer",
                              transition: "color 150ms ease-in-out",
                            }}>
                              DEL
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ════════ RUNS VIEW ════════ */}
          {activeView === "runs" && (
            <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>

              {/* Run list panel */}
              <div style={{
                width: 260, borderRight: `1px solid ${c.borderDim}`,
                background: c.panel, display: "flex", flexDirection: "column", flexShrink: 0,
              }}>
                <div style={makePanelHeader(c)}>
                  <span style={mono(c, 10, true, "0.15em")}>SCANS</span>
                  {runsLoading && <span style={mono(c, 9, true)}>LOADING...</span>}
                </div>

                {/* Date filter */}
                <div style={{ padding: "10px 14px", borderBottom: `1px solid ${c.borderDim}`, flexShrink: 0 }}>
                  <div style={{ fontFamily: FONT_MONO, fontSize: 9, color: c.textMuted, letterSpacing: "0.15em", marginBottom: 6 }}>DATE FILTER</div>
                  <input
                    type="date"
                    value={runsFilterDate}
                    onChange={(e) => setRunsFilterDate(e.target.value)}
                    style={{
                      width: "100%", background: c.base, border: `1px solid ${c.borderDim}`,
                      color: c.textPrimary, fontFamily: FONT_MONO, fontSize: 11,
                      padding: "6px 8px", outline: "none",
                    }}
                  />
                  {runsFilterDate && (
                    <button onClick={() => setRunsFilterDate("")} style={{
                      marginTop: 6, fontFamily: FONT_MONO, fontSize: 9, color: c.textMuted,
                      background: "transparent", border: "none", cursor: "pointer", letterSpacing: "0.08em",
                    }}>
                      × CLEAR
                    </button>
                  )}
                </div>

                {/* Run list */}
                <div style={{ flex: 1, overflow: "auto" }}>
                  {filteredRuns.length === 0 && !runsLoading && (
                    <div style={{ padding: "32px 14px", textAlign: "center", fontFamily: FONT_MONO, fontSize: 10, color: c.textMuted, letterSpacing: "0.1em" }}>
                      {runsFilterDate ? "NO SCANS ON THIS DATE" : "NO SCANS YET"}
                    </div>
                  )}
                  {filteredRuns.map((run) => {
                    const isSelected = selectedRunId === run.id;
                    return (
                      <div key={run.id} onClick={() => {
                        setSelectedRunId(run.id);
                        setRunsFilterLLM("");
                        setRunsFilterQuestion("");
                        setRunsExpandedId(null);
                      }} style={{
                        padding: "10px 14px", cursor: "pointer",
                        borderBottom: `1px solid ${c.borderDim}`,
                        background: isSelected ? c.hover : "transparent",
                        borderLeft: isSelected ? `2px solid ${c.textPrimary}` : `2px solid transparent`,
                        transition: "all 100ms ease-in-out",
                      }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                          <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: isSelected ? c.textPrimary : c.textMuted }}>
                            {fmtDate(run.runDate)}
                          </span>
                          {run.score !== null && (
                            <span style={{
                              fontFamily: FONT_MONO, fontSize: 11, fontWeight: 700,
                              color: scoreColor(run.score, c),
                            }}>
                              {run.score}
                            </span>
                          )}
                        </div>
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <span style={{
                            fontFamily: FONT_MONO, fontSize: 8, letterSpacing: "0.08em",
                            color: run.status === "completed" ? c.textMuted : c.borderFocus,
                          }}>
                            {run.status.toUpperCase()}
                          </span>
                          {run.llmCount !== null && (
                            <span style={{ fontFamily: FONT_MONO, fontSize: 8, color: c.borderFocus, letterSpacing: "0.06em" }}>
                              {run.llmCount} LLM{run.llmCount !== 1 ? "S" : ""}
                            </span>
                          )}
                          {run.mentionRate !== null && (
                            <span style={{ fontFamily: FONT_MONO, fontSize: 8, color: c.borderFocus }}>
                              {run.mentionRate}% MENTION
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Run detail panel */}
              <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
                {!selectedRunId ? (
                  <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 8 }}>
                    <div style={mono(c, 10, true)}>SELECT A SCAN TO VIEW DETAILS</div>
                  </div>
                ) : runsResultLoading ? (
                  <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <span style={mono(c, 11, true)}>LOADING...</span>
                  </div>
                ) : runsResult ? (
                  <>
                    {/* Run score bar */}
                    <div style={{
                      display: "grid", gridTemplateColumns: "repeat(4, 1fr)",
                      borderBottom: `1px solid ${c.borderDim}`, flexShrink: 0,
                    }}>
                      {[
                        { label: "SCORE", value: runsResult.score?.score.toString() ?? "—", raw: runsResult.score?.score ?? null },
                        { label: "MENTION RATE", value: runsResult.score ? `${runsResult.score.mentionRate}%` : "—", raw: runsResult.score?.mentionRate ?? null },
                        { label: "SENTIMENT", value: runsResult.score?.sentimentScore.toString() ?? "—", raw: runsResult.score?.sentimentScore ?? null },
                        { label: "SHARE OF VOICE", value: runsResult.score ? `${runsResult.score.shareOfVoice}%` : "—", raw: runsResult.score?.shareOfVoice ?? null },
                      ].map((m) => (
                        <div key={m.label} style={{ background: c.panel, borderRight: `1px solid ${c.borderDim}`, padding: "12px 16px" }}>
                          <div style={mono(c, 9, true)}>{m.label}</div>
                          <div style={{ fontFamily: FONT_MONO, fontSize: 22, fontWeight: 500, letterSpacing: "-0.02em", marginTop: 6, color: m.raw !== null ? scoreColor(m.raw, c) : c.textPrimary }}>{m.value}</div>
                        </div>
                      ))}
                    </div>

                    {/* Filters */}
                    <div style={{
                      display: "flex", gap: 0, borderBottom: `1px solid ${c.borderDim}`,
                      background: c.panel, flexShrink: 0,
                    }}>
                      {/* LLM filter */}
                      <div style={{ padding: "8px 14px", borderRight: `1px solid ${c.borderDim}` }}>
                        <div style={{ fontFamily: FONT_MONO, fontSize: 8, color: c.textMuted, letterSpacing: "0.12em", marginBottom: 4 }}>LLM</div>
                        <select
                          value={runsFilterLLM}
                          onChange={(e) => setRunsFilterLLM(e.target.value)}
                          style={{
                            background: c.base, border: `1px solid ${c.borderDim}`,
                            color: c.textPrimary, fontFamily: FONT_MONO, fontSize: 11,
                            padding: "4px 8px", outline: "none", cursor: "pointer",
                          }}
                        >
                          <option value="">ALL LLMs</option>
                          {runProviders.map((p) => (
                            <option key={p} value={p}>{providerLabel(p)}</option>
                          ))}
                        </select>
                      </div>

                      {/* Question filter */}
                      <div style={{ padding: "8px 14px" }}>
                        <div style={{ fontFamily: FONT_MONO, fontSize: 8, color: c.textMuted, letterSpacing: "0.12em", marginBottom: 4 }}>QUESTION</div>
                        <select
                          value={runsFilterQuestion}
                          onChange={(e) => setRunsFilterQuestion(e.target.value)}
                          style={{
                            background: c.base, border: `1px solid ${c.borderDim}`,
                            color: c.textPrimary, fontFamily: FONT_MONO, fontSize: 11,
                            padding: "4px 8px", outline: "none", cursor: "pointer",
                            maxWidth: 320,
                          }}
                        >
                          <option value="">ALL QUESTIONS</option>
                          {runsResult.questions.map((q, qi) => (
                            <option key={q.id} value={q.id}>Q{qi + 1}: {q.text.substring(0, 50)}{q.text.length > 50 ? "…" : ""}</option>
                          ))}
                        </select>
                      </div>

                      <div style={{ flex: 1 }} />
                      <div style={{ padding: "8px 14px", display: "flex", alignItems: "flex-end" }}>
                        <span style={mono(c, 9, true)}>
                          {(filteredRunsResult?.questions ?? []).length} Q · {(filteredRunsResult?.questions ?? []).reduce((n, q) => n + q.responses.length, 0)} RESPONSES
                        </span>
                      </div>
                    </div>

                    {/* Response log */}
                    <div style={{ flex: 1, overflow: "auto", background: c.panel }}>
                      {(filteredRunsResult?.questions ?? []).length > 0 ? (
                        <ResponseLog
                          questions={filteredRunsResult!.questions}
                          expandedId={runsExpandedId}
                          onToggleExpand={(id) => setRunsExpandedId((prev) => prev === id ? null : id)}
                          c={c}
                        />
                      ) : (
                        <div style={{ padding: 48, textAlign: "center", fontFamily: FONT_MONO, fontSize: 10, color: c.textMuted, letterSpacing: "0.1em" }}>
                          NO RESULTS MATCH THE CURRENT FILTERS
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <span style={mono(c, 10, true)}>NO DATA FOR THIS SCAN</span>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </div>

      <style>{`
        .data-row:hover { background: ${c.hover} !important; }
        .search-bar:focus-within { border-color: ${c.borderFocus} !important; }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
        .pulse { animation: pulse 2s ease-in-out infinite; }
      `}</style>
    </div>
  );
}

// ─── Style helpers ────────────────────────────────────────────────────────────

const FONT_MONO = "'JetBrains Mono', monospace";

function makeShell(c: Colors): React.CSSProperties {
  return { display: "flex", height: "100vh", background: c.base, color: c.textPrimary, fontFamily: "'Satoshi', sans-serif", overflow: "hidden" };
}
function makePanelHeader(c: Colors): React.CSSProperties {
  return { height: 48, borderBottom: `1px solid ${c.borderDim}`, padding: "0 16px", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 };
}
function makeBtnPrimary(c: Colors): React.CSSProperties {
  return { background: c.accentBg, color: c.accentText, border: "none", padding: "9px 16px", fontFamily: FONT_MONO, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", cursor: "pointer", transition: "opacity 150ms ease-in-out", textDecoration: "none" };
}
function mono(c: Colors, size: number, muted: boolean, tracking?: string): React.CSSProperties {
  return { fontFamily: FONT_MONO, fontSize: size, color: muted ? c.textMuted : c.textPrimary, letterSpacing: tracking ?? (muted ? "0.08em" : "0.06em") };
}
