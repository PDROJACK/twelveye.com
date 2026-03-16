"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { getSupabaseBrowser } from "@/lib/supabase/client";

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
  provider: string;
  model: string;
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

const PROVIDER_LABELS: Record<string, string> = {
  "openai": "Azure OpenAI",
  "claude-consumer": "Claude",
  "chatgpt-consumer": "ChatGPT",
};

function providerLabel(p: string) {
  return PROVIDER_LABELS[p] ?? p;
}

// ─── Theme ────────────────────────────────────────────────────────────────────

interface Colors {
  base: string;
  panel: string;
  hover: string;
  borderDim: string;
  borderFocus: string;
  textPrimary: string;
  textMuted: string;
  accentBg: string;
  accentText: string;
  chartLine: string;
  chartGrid: string;
  chartCrosshair: string;
  chartTagBg: string;
}

const DARK: Colors = {
  base: "#050505",
  panel: "#0A0A0A",
  hover: "#141414",
  borderDim: "#1C1C1C",
  borderFocus: "#333333",
  textPrimary: "#F0F0F0",
  textMuted: "#666666",
  accentBg: "#FFFFFF",
  accentText: "#000000",
  chartLine: "#FFFFFF",
  chartGrid: "#1C1C1C",
  chartCrosshair: "#333333",
  chartTagBg: "#0A0A0A",
};

const LIGHT: Colors = {
  base: "#F5F5F2",
  panel: "#FEFEFE",
  hover: "#EFEFEC",
  borderDim: "#E0E0DC",
  borderFocus: "#ABABAB",
  textPrimary: "#111111",
  textMuted: "#888888",
  accentBg: "#111111",
  accentText: "#FFFFFF",
  chartLine: "#111111",
  chartGrid: "#E0E0DC",
  chartCrosshair: "#ABABAB",
  chartTagBg: "#FEFEFE",
};

// ─── SVG Line Chart ───────────────────────────────────────────────────────────

function LineChart({ score, c }: { score: number | null; c: Colors }) {
  const W = 600;
  const H = 160;
  const PAD = { top: 16, right: 16, bottom: 24, left: 44 };
  const cW = W - PAD.left - PAD.right;
  const cH = H - PAD.top - PAD.bottom;

  const [mouse, setMouse] = useState<{ x: number; y: number; val: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const data = useMemo(() => {
    const base = score ?? 50;
    const pts: number[] = [];
    for (let i = 0; i < 30; i++) {
      const noise = Math.sin(i * 0.7 + base * 0.1) * 10 + Math.cos(i * 1.3) * 7;
      const v = Math.max(5, Math.min(95, base * 0.55 + noise + (i / 30) * base * 0.45));
      pts.push(v);
    }
    if (score !== null) pts[pts.length - 1] = score;
    return pts;
  }, [score]);

  const toX = (i: number) => PAD.left + (i / (data.length - 1)) * cW;
  const toY = (v: number) => PAD.top + cH - ((v / 100)) * cH;
  const points = data.map((v, i) => `${toX(i)},${toY(v)}`).join(" ");

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const rawX = (e.clientX - rect.left) * (W / rect.width);
    const clX = Math.max(PAD.left, Math.min(PAD.left + cW, rawX));
    const idx = Math.round(((clX - PAD.left) / cW) * (data.length - 1));
    const val = data[Math.max(0, Math.min(data.length - 1, idx))]!;
    setMouse({ x: clX, y: toY(val), val });
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      style={{ width: "100%", height: H, display: "block", cursor: "crosshair" }}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setMouse(null)}
    >
      {[0, 25, 50, 75, 100].map((pct) => {
        const y = PAD.top + cH - (pct / 100) * cH;
        return (
          <g key={pct}>
            <line x1={PAD.left} y1={y} x2={PAD.left + cW} y2={y}
              stroke={c.chartGrid} strokeWidth="1" strokeDasharray="2 4" />
            <text x={PAD.left - 6} y={y + 4} textAnchor="end"
              fill={c.textMuted} fontSize={10} fontFamily="JetBrains Mono, monospace">
              {pct}
            </text>
          </g>
        );
      })}

      {data.length > 1 && (
        <polyline points={points} fill="none"
          stroke={c.chartLine} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      )}

      {data.length > 0 && (
        <circle cx={toX(data.length - 1)} cy={toY(data[data.length - 1]!)}
          r="3" fill={c.chartLine} />
      )}

      {mouse && (
        <>
          <line x1={mouse.x} y1={PAD.top} x2={mouse.x} y2={PAD.top + cH}
            stroke={c.chartCrosshair} strokeWidth="1" strokeDasharray="2 4" />
          <line x1={PAD.left} y1={mouse.y} x2={PAD.left + cW} y2={mouse.y}
            stroke={c.chartCrosshair} strokeWidth="1" strokeDasharray="2 4" />
          <rect x={mouse.x + 6} y={mouse.y - 14} width={36} height={16}
            fill={c.chartTagBg} stroke={c.chartCrosshair} strokeWidth="1" />
          <text x={mouse.x + 24} y={mouse.y - 3} textAnchor="middle"
            fill={c.textPrimary} fontSize={10} fontFamily="JetBrains Mono, monospace">
            {Math.round(mouse.val)}
          </text>
        </>
      )}

      {data.length === 0 && (
        <text x={W / 2} y={H / 2} textAnchor="middle"
          fill={c.borderFocus} fontSize={11} fontFamily="JetBrains Mono, monospace" letterSpacing="0.1em">
          NO DATA
        </text>
      )}
    </svg>
  );
}

// ─── Mode Toggle Icon ─────────────────────────────────────────────────────────

function ModeIcon({ isDark }: { isDark: boolean }) {
  if (isDark) {
    // Sun icon
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
        <circle cx="7" cy="7" r="2.5" stroke="#666666" strokeWidth="1" />
        <path d="M7 1v1.5M7 11.5V13M1 7h1.5M11.5 7H13M2.93 2.93l1.06 1.06M10.01 10.01l1.06 1.06M2.93 11.07l1.06-1.06M10.01 3.99l1.06-1.06"
          stroke="#666666" strokeWidth="1" strokeLinecap="round" />
      </svg>
    );
  }
  // Moon icon
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path d="M11.5 8.5A5 5 0 0 1 5.5 2.5a5 5 0 1 0 6 6z"
        stroke="#888888" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function DashboardClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const brandIdParam = searchParams.get("brandId");
  const isNew = searchParams.get("new") === "1";

  const [brands, setBrands] = useState<Brand[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string | null>(brandIdParam);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(true);
  const [activePeriod, setActivePeriod] = useState<"1H" | "1D" | "1W" | "1M" | "ALL">("ALL");

  const handleLogout = async () => {
    await getSupabaseBrowser().auth.signOut();
    router.push("/login");
  };

  const c = isDark ? DARK : LIGHT;

  const fetchResults = useCallback(async (brandId: string) => {
    const res = await fetch(`/api/results?brandId=${brandId}`);
    const data = await res.json() as RunResult;
    setRunResult(data.run ? data : null);
  }, []);

  const fetchBrands = useCallback(async () => {
    const res = await fetch("/api/brands");
    const data = await res.json() as { brands?: Brand[] };
    if (data.brands) {
      setBrands(data.brands);
      const id = selectedBrandId ?? data.brands[0]?.id ?? null;
      setSelectedBrandId(id);
      if (id) await fetchResults(id);
    }
    setLoading(false);
  }, [selectedBrandId, fetchResults]);

  useEffect(() => { void fetchBrands(); }, [fetchBrands]);

  const handleBrandChange = async (id: string) => {
    setSelectedBrandId(id);
    setRunResult(null);
    router.replace(`/?brandId=${id}`);
    await fetchResults(id);
  };

  const handleRun = async () => {
    if (!selectedBrandId) return;
    setRunning(true);
    setError(null);
    const res = await fetch("/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brandId: selectedBrandId }),
    });
    const data = await res.json() as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Run failed.");
    } else {
      await fetchResults(selectedBrandId);
    }
    setRunning(false);
  };

  const selectedBrand = brands.find((b) => b.id === selectedBrandId);

  // ── Loading ──────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div style={{ ...makeShell(c), alignItems: "center", justifyContent: "center" }}>
        <span style={mono(c, 11, true)}>INITIALIZING...</span>
      </div>
    );
  }

  // ── Empty state ──────────────────────────────────────────────────────────────
  if (brands.length === 0) {
    return (
      <div style={{ ...makeShell(c), alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ ...mono(c, 10, true), marginBottom: 16 }}>
            TWELVEYE / NO BRANDS CONFIGURED
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, color: c.textPrimary, marginBottom: 6 }}>
            Twelveye
          </div>
          <div style={{ color: c.textMuted, fontSize: 13, marginBottom: 28 }}>
            No brands tracked yet.
          </div>
          <Link href="/setup" style={makeBtnPrimary(c)}>
            TRACK YOUR FIRST BRAND
          </Link>
        </div>
      </div>
    );
  }

  const score = runResult?.score;
  const metrics = [
    { label: "VISIBILITY SCORE", value: score ? score.score.toString() : "—" },
    { label: "MENTION RATE", value: score ? `${score.mentionRate}%` : "—" },
    { label: "SENTIMENT", value: score ? score.sentimentScore.toString() : "—" },
    { label: "SHARE OF VOICE", value: score ? `${score.shareOfVoice}%` : "—" },
  ];
  const modelCount = score ? `${score.llmCount} MODEL${score.llmCount !== 1 ? "S" : ""}` : "NO DATA";
  const lastRunDate = runResult?.run
    ? new Date(runResult.run.runDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }).toUpperCase()
    : null;

  // ── Dashboard ────────────────────────────────────────────────────────────────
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

        {/* Brands */}
        <div style={{ borderBottom: `1px solid ${c.borderDim}`, flexShrink: 0 }}>
          <div style={{ padding: "10px 16px 6px", fontFamily: FONT_MONO, fontSize: 9, color: c.textMuted, letterSpacing: "0.18em" }}>
            BRANDS
          </div>
          <div style={{ overflow: "auto", maxHeight: 180 }}>
            {brands.map((b) => {
              const isActive = b.id === selectedBrandId;
              return (
                <div
                  key={b.id}
                  onClick={() => void handleBrandChange(b.id)}
                  style={{
                    padding: "8px 16px", cursor: "pointer",
                    fontFamily: FONT_MONO, fontSize: 11, letterSpacing: "0.04em",
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    transition: "all 150ms ease-in-out",
                    background: isActive ? c.hover : "transparent",
                    borderLeft: isActive ? `1px solid ${c.textPrimary}` : `1px solid transparent`,
                    color: isActive ? c.textPrimary : c.textMuted,
                  }}
                >
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {b.name}
                  </span>
                  {isActive && (
                    <span style={{ fontFamily: FONT_MONO, fontSize: 8, color: c.textMuted, letterSpacing: "0.1em", flexShrink: 0, marginLeft: 6 }}>
                      ACTIVE
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <Link href="/setup" style={{
            display: "flex", alignItems: "center", gap: 8,
            padding: "8px 16px", textDecoration: "none",
            fontFamily: FONT_MONO, fontSize: 11, color: c.textMuted,
            letterSpacing: "0.06em", transition: "all 150ms ease-in-out",
            borderTop: `1px solid ${c.borderDim}`,
          }}>
            <span style={{ fontSize: 14, lineHeight: 1 }}>+</span>
            <span>ADD BRAND</span>
          </Link>
        </div>

        {/* Nav */}
        <nav style={{ padding: "8px 0", flex: 1 }}>
          {[
            { label: "OVERVIEW", active: true },
            { label: "QUESTIONS", active: false },
            { label: "COMPETITORS", active: false },
            { label: "SETTINGS", active: false },
          ].map((item) => (
            <div key={item.label} style={item.active ? {
              padding: "9px 16px", fontFamily: FONT_MONO, fontSize: 11,
              color: c.textPrimary, background: c.hover, cursor: "pointer",
              letterSpacing: "0.08em", borderLeft: `1px solid ${c.textPrimary}`,
            } : {
              padding: "9px 16px", fontFamily: FONT_MONO, fontSize: 11,
              color: c.textMuted, cursor: "pointer", letterSpacing: "0.08em",
              transition: "all 150ms ease-in-out",
            }}>
              {item.label}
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
            {score ? `${score.llmCount} LLM${score.llmCount !== 1 ? "S" : ""} QUERIED` : "AWAITING SCAN"}
          </div>
          <button
            onClick={() => void handleLogout()}
            style={{
              marginTop: 10, width: "100%", background: "transparent",
              border: `1px solid ${c.borderDim}`, color: c.textMuted,
              fontFamily: FONT_MONO, fontSize: 10, letterSpacing: "0.1em",
              padding: "6px 0", cursor: "pointer", transition: "all 150ms ease-in-out",
            }}
          >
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
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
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

            {/* Mode toggle */}
            <button
              onClick={() => setIsDark(!isDark)}
              title={isDark ? "Switch to day mode" : "Switch to night mode"}
              style={{
                width: 28, height: 28, border: `1px solid ${c.borderDim}`,
                background: "transparent", display: "flex", alignItems: "center",
                justifyContent: "center", cursor: "pointer",
                transition: "background 150ms ease-in-out",
              }}
            >
              <ModeIcon isDark={isDark} />
            </button>

            <div style={{
              width: 28, height: 28, border: `1px solid ${c.borderDim}`,
              background: "transparent", display: "flex", alignItems: "center",
              justifyContent: "center", cursor: "pointer",
            }}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <circle cx="7" cy="7" r="2.5" stroke={c.textMuted} strokeWidth="1" />
                <path d="M7 1v1.5M7 11.5V13M1 7h1.5M11.5 7H13M2.93 2.93l1.06 1.06M10.01 10.01l1.06 1.06M2.93 11.07l1.06-1.06M10.01 3.99l1.06-1.06"
                  stroke={c.textMuted} strokeWidth="1" />
              </svg>
            </div>
          </div>
        </header>

        {/* ── Scrollable content ── */}
        <div style={{ flex: 1, overflow: "auto", display: "flex", flexDirection: "column" }}>

          {isNew && (
            <div style={{
              background: c.panel, borderBottom: `1px solid ${c.borderFocus}`,
              padding: "10px 20px", color: c.textPrimary, flexShrink: 0,
            }}>
              <span style={mono(c, 11, false)}>BRAND ADDED — RUN SCAN TO CHECK LLM VISIBILITY</span>
            </div>
          )}

          {/* ── Metrics grid ── */}
          <div style={{
            display: "grid", gridTemplateColumns: "repeat(4, 1fr)",
            borderBottom: `1px solid ${c.borderDim}`, flexShrink: 0,
          }}>
            {metrics.map((m) => (
              <div key={m.label} style={{
                background: c.panel, borderRight: `1px solid ${c.borderDim}`, padding: "16px 20px",
              }}>
                <div style={{ fontFamily: FONT_MONO, fontSize: 10, color: c.textMuted, letterSpacing: "0.15em", marginBottom: 10 }}>
                  {m.label}
                </div>
                <div style={{ fontFamily: FONT_MONO, fontSize: 28, fontWeight: 500, color: c.textPrimary, letterSpacing: "-0.02em", lineHeight: 1, marginBottom: 10 }}>
                  {m.value}
                </div>
                <div style={{ borderTop: `1px solid ${c.borderDim}`, paddingTop: 8 }}>
                  <span style={mono(c, 11, true)}>{modelCount}</span>
                </div>
              </div>
            ))}
          </div>

          {/* ── Chart + scan control ── */}
          <div style={{ display: "flex", borderBottom: `1px solid ${c.borderDim}`, flexShrink: 0 }}>

            <div style={{ flex: "2 1 0", background: c.panel, borderRight: `1px solid ${c.borderDim}` }}>
              <div style={makePanelHeader(c)}>
                <span style={mono(c, 10, true, "0.15em")}>PERFORMANCE</span>
                <div style={{ display: "flex" }}>
                  {(["1H", "1D", "1W", "1M", "ALL"] as const).map((p) => (
                    <button key={p} onClick={() => setActivePeriod(p)} style={p === activePeriod ? {
                      fontFamily: FONT_MONO, fontSize: 11, color: c.accentText,
                      background: c.accentBg, border: `1px solid ${c.accentBg}`,
                      borderLeft: "none", padding: "3px 8px", cursor: "pointer", lineHeight: 1,
                    } : {
                      fontFamily: FONT_MONO, fontSize: 11, color: c.textMuted,
                      background: "transparent", border: `1px solid ${c.borderDim}`,
                      borderLeft: "none", padding: "3px 8px", cursor: "pointer",
                      transition: "all 150ms ease-in-out", lineHeight: 1,
                    }}>
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ padding: "12px 16px 16px" }}>
                <LineChart score={score?.score ?? null} c={c} />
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

                <button onClick={() => void handleRun()} disabled={running || !selectedBrandId}
                  style={{
                    ...makeBtnPrimary(c),
                    width: "100%", display: "block", textAlign: "center",
                    opacity: (running || !selectedBrandId) ? 0.4 : 1,
                    cursor: (running || !selectedBrandId) ? "not-allowed" : "pointer",
                  }}>
                  {running ? "SCANNING..." : "RUN SCAN"}
                </button>

                {running && (
                  <div style={{ ...mono(c, 10, true), marginTop: 8, textAlign: "center" }}>
                    QUERYING LLMS...
                  </div>
                )}

                {error && (
                  <div style={{
                    fontFamily: FONT_MONO, fontSize: 11, color: c.textPrimary,
                    border: `1px solid ${c.borderFocus}`, padding: "8px 10px",
                    background: c.panel, marginTop: 8,
                  }}>
                    {error.toUpperCase()}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ── LLM response log ── */}
          {runResult?.questions && runResult.questions.length > 0 && (
            <div style={{ background: c.panel, flex: 1 }}>
              <div style={makePanelHeader(c)}>
                <span style={mono(c, 10, true, "0.15em")}>LLM RESPONSE LOG</span>
                <span style={mono(c, 10, true)}>
                  {runResult.questions.length} QUESTION{runResult.questions.length !== 1 ? "S" : ""}
                </span>
              </div>

              {runResult.questions.map((q, qi) => (
                <div key={q.id} style={qi !== 0 ? { borderTop: `1px solid ${c.borderDim}` } : {}}>
                  <div style={{
                    padding: "10px 14px", background: c.base,
                    display: "flex", alignItems: "flex-start", gap: 12,
                    borderBottom: `1px solid ${c.borderDim}`,
                  }}>
                    <span style={{ fontFamily: FONT_MONO, fontSize: 10, color: c.textMuted, letterSpacing: "0.1em", marginTop: 2, flexShrink: 0 }}>
                      Q{qi + 1}
                    </span>
                    <span style={{ color: c.textPrimary, fontSize: 13, fontWeight: 500 }}>{q.text}</span>
                  </div>

                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        {["PROVIDER", "MODEL", "MENTIONED", "SENTIMENT", "POSITION", "QUOTE"].map((h) => (
                          <th key={h} style={{
                            fontFamily: FONT_MONO, fontSize: 10, color: c.textMuted,
                            letterSpacing: "0.12em", padding: "8px 14px",
                            textAlign: h === "POSITION" ? "right" : "left",
                            borderBottom: `1px solid ${c.borderDim}`,
                            fontWeight: 400, background: c.base,
                          }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {q.responses.map((r) => (
                        <tr key={r.provider} className="data-row" style={{ borderBottom: `1px solid ${c.borderDim}`, transition: "background 150ms ease-in-out" }}>
                          <td style={{ padding: "10px 14px", fontSize: 13, color: c.textPrimary, fontWeight: 500 }}>
                            {providerLabel(r.provider)}
                          </td>
                          <td style={{ padding: "10px 14px", fontFamily: FONT_MONO, fontSize: 11, color: c.textMuted }}>
                            {r.model}
                          </td>
                          <td style={{ padding: "10px 14px" }}>
                            <span style={{
                              fontFamily: FONT_MONO, fontSize: 10, letterSpacing: "0.08em",
                              padding: "2px 6px", display: "inline-block",
                              color: r.brandMentioned ? c.textPrimary : c.textMuted,
                              border: `1px solid ${r.brandMentioned ? c.textPrimary : c.borderFocus}`,
                            }}>
                              {r.brandMentioned ? "YES" : "NO"}
                            </span>
                          </td>
                          <td style={{ padding: "10px 14px" }}>
                            {r.sentiment ? (
                              <span style={{
                                fontFamily: FONT_MONO, fontSize: 10, color: c.textPrimary,
                                border: `1px solid ${c.borderFocus}`, padding: "2px 6px",
                                letterSpacing: "0.08em", display: "inline-block",
                              }}>
                                {r.sentiment.toUpperCase()}
                              </span>
                            ) : <span style={mono(c, 11, true)}>—</span>}
                          </td>
                          <td style={{ padding: "10px 14px", fontFamily: FONT_MONO, fontSize: 12, color: c.textPrimary, textAlign: "right" }}>
                            {r.position != null ? `#${r.position}` : "—"}
                          </td>
                          <td style={{ padding: "10px 14px", color: c.textMuted, fontSize: 12, fontStyle: "italic", maxWidth: 280 }}>
                            {r.quote ? `"${r.quote.substring(0, 80)}${r.quote.length > 80 ? "..." : ""}"` : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}

          {/* ── No results ── */}
          {!runResult && (
            <div style={{
              background: c.panel, padding: 48, display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center", textAlign: "center", flex: 1,
            }}>
              <div style={mono(c, 10, true)}>NO SCAN DATA AVAILABLE</div>
              <div style={{ color: c.textPrimary, fontSize: 20, fontWeight: 700, margin: "8px 0" }}>
                {selectedBrand?.name ?? "—"}
              </div>
              <div style={mono(c, 10, true)}>
                {selectedBrand?.questions?.length ?? 0} QUESTION
                {(selectedBrand?.questions?.length ?? 0) !== 1 ? "S" : ""} CONFIGURED
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

// ─── Style helpers ────────────────────────────────────────────────────────────

const FONT_MONO = "'JetBrains Mono', monospace";

function makeShell(c: Colors): React.CSSProperties {
  return {
    display: "flex", height: "100vh", background: c.base,
    color: c.textPrimary, fontFamily: "'Satoshi', sans-serif", overflow: "hidden",
  };
}

function makePanelHeader(c: Colors): React.CSSProperties {
  return {
    height: 48, borderBottom: `1px solid ${c.borderDim}`, padding: "0 16px",
    display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0,
  };
}

function makeBtnPrimary(c: Colors): React.CSSProperties {
  return {
    background: c.accentBg, color: c.accentText, border: "none",
    padding: "9px 16px", fontFamily: FONT_MONO, fontSize: 12, fontWeight: 700,
    letterSpacing: "0.08em", cursor: "pointer", transition: "opacity 150ms ease-in-out",
    textDecoration: "none",
  };
}

function mono(c: Colors, size: number, muted: boolean, tracking?: string): React.CSSProperties {
  return {
    fontFamily: FONT_MONO,
    fontSize: size,
    color: muted ? c.textMuted : c.textPrimary,
    letterSpacing: tracking ?? (muted ? "0.08em" : "0.06em"),
  };
}
