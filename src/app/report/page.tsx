"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

const FONT_MONO = "'JetBrains Mono', monospace";
const FONT_SANS = "'Satoshi', system-ui, sans-serif";

// ── Types ─────────────────────────────────────────────────────────────────────

interface LLMResponse {
  provider: string;
  model: string;
  brandMentioned: boolean | null;
  sentiment: "positive" | "neutral" | "negative" | null;
  position: number | null;
  quote: string | null;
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

interface Brand {
  id: string;
  name: string;
  domain: string | null;
}

interface LLMPage {
  provider: string;
  model: string;
  mentionCount: number;
  totalQuestions: number;
  mentionRate: number;
  positive: number;
  neutral: number;
  negative: number;
  avgPosition: number | null;
  questions: Array<{ index: number; text: string; response: LLMResponse }>;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

// Semantic colors — print-safe, high-contrast
const R_HIGH = "#1A7A40";  // green  — ≥70
const R_MID  = "#9A6800";  // amber  — 40–69
const R_LOW  = "#C02828";  // red    — <40

function rScoreColor(val: number): string {
  if (val >= 70) return R_HIGH;
  if (val >= 40) return R_MID;
  return R_LOW;
}
function rSentimentColor(s: string | null): string {
  if (s === "positive") return R_HIGH;
  if (s === "neutral")  return R_MID;
  if (s === "negative") return R_LOW;
  return "#555";
}
function rPositionColor(p: number | null): string {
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

function providerLabel(p: string) {
  return PROVIDER_LABELS[p] ?? p;
}

function buildLLMPages(questions: QuestionResult[]): LLMPage[] {
  const map = new Map<string, LLMPage>();

  for (let qi = 0; qi < questions.length; qi++) {
    const q = questions[qi]!;
    for (const r of q.responses) {
      if (!map.has(r.provider)) {
        map.set(r.provider, {
          provider: r.provider,
          model: r.model,
          mentionCount: 0,
          totalQuestions: 0,
          mentionRate: 0,
          positive: 0,
          neutral: 0,
          negative: 0,
          avgPosition: null,
          questions: [],
        });
      }
      const page = map.get(r.provider)!;
      page.totalQuestions++;
      if (r.brandMentioned) page.mentionCount++;
      if (r.sentiment === "positive") page.positive++;
      else if (r.sentiment === "neutral") page.neutral++;
      else if (r.sentiment === "negative") page.negative++;
      page.questions.push({ index: qi, text: q.text, response: r });
    }
  }

  for (const page of map.values()) {
    page.mentionRate =
      page.totalQuestions > 0
        ? Math.round((page.mentionCount / page.totalQuestions) * 100)
        : 0;
    const positions = page.questions
      .map((q) => q.response.position)
      .filter((p): p is number => p !== null);
    page.avgPosition =
      positions.length > 0
        ? Math.round(positions.reduce((a, b) => a + b, 0) / positions.length)
        : null;
  }

  return Array.from(map.values());
}

// ── SVG Components ────────────────────────────────────────────────────────────

function MentionRing({ rate, count, total }: { rate: number; count: number; total: number }) {
  const r = 44;
  const circ = 2 * Math.PI * r;
  const dash = (rate / 100) * circ;
  const color = rScoreColor(rate);
  return (
    <svg width="120" height="120" viewBox="0 0 120 120">
      <circle cx="60" cy="60" r={r} fill="none" stroke="#EEEEEE" strokeWidth="7" />
      <circle
        cx="60" cy="60" r={r} fill="none"
        stroke={color} strokeWidth="7"
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        transform="rotate(-90 60 60)"
      />
      <text x="60" y="55" textAnchor="middle" fontFamily={FONT_MONO} fontSize="22" fontWeight="700" fill={color}>
        {rate}%
      </text>
      <text x="60" y="72" textAnchor="middle" fontFamily={FONT_MONO} fontSize="8" fill="#555" letterSpacing="1">
        {count}/{total}
      </text>
    </svg>
  );
}

function OverallRing({ score }: { score: number }) {
  const r = 52;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const color = rScoreColor(score);
  return (
    <svg width="140" height="140" viewBox="0 0 140 140">
      <circle cx="70" cy="70" r={r} fill="none" stroke="#EEEEEE" strokeWidth="8" />
      <circle
        cx="70" cy="70" r={r} fill="none"
        stroke={color} strokeWidth="8"
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        transform="rotate(-90 70 70)"
      />
      <text x="70" y="65" textAnchor="middle" fontFamily={FONT_MONO} fontSize="30" fontWeight="700" fill={color}>
        {score}
      </text>
      <text x="70" y="82" textAnchor="middle" fontFamily={FONT_MONO} fontSize="9" fill="#555" letterSpacing="2">
        / 100
      </text>
    </svg>
  );
}

function CombinedChart({ llmPages }: { llmPages: LLMPage[] }) {
  const W = 700;
  const LABEL_W = 110;
  const BAR_AREA = W - LABEL_W - 90;
  const ROW_H = 64;
  const PAD_TOP = 52;
  const PAD_BOT = 24;
  const H = PAD_TOP + llmPages.length * ROW_H + PAD_BOT;
  const BAR_H = 20;
  const SENT_H = 8;
  const SENT_Y_OFFSET = BAR_H + 6;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", display: "block" }}>
      {/* Column labels */}
      <text x={LABEL_W} y={20} fontFamily={FONT_MONO} fontSize={8} fill="#777" letterSpacing="2">
        MENTION RATE
      </text>
      <text x={LABEL_W} y={34} fontFamily={FONT_MONO} fontSize={8} fill="#777" letterSpacing="1.5">
        SENTIMENT BREAKDOWN
      </text>

      {/* Grid lines */}
      {[0, 25, 50, 75, 100].map((pct) => {
        const x = LABEL_W + (pct / 100) * BAR_AREA;
        return (
          <g key={pct}>
            <line
              x1={x} y1={PAD_TOP - 6}
              x2={x} y2={PAD_TOP + llmPages.length * ROW_H}
              stroke="#EEEEEE" strokeWidth="1"
            />
            <text x={x} y={PAD_TOP - 10} textAnchor="middle" fontFamily={FONT_MONO} fontSize={8} fill="#777777">
              {pct}%
            </text>
          </g>
        );
      })}

      {llmPages.map((llm, i) => {
        const y = PAD_TOP + i * ROW_H;
        const barW = (llm.mentionRate / 100) * BAR_AREA;
        const sentTotal = llm.positive + llm.neutral + llm.negative;
        const posW = sentTotal > 0 ? (llm.positive / sentTotal) * BAR_AREA : 0;
        const neuW = sentTotal > 0 ? (llm.neutral / sentTotal) * BAR_AREA : 0;
        const negW = sentTotal > 0 ? (llm.negative / sentTotal) * BAR_AREA : 0;

        return (
          <g key={llm.provider}>
            {/* Provider label */}
            <text
              x={LABEL_W - 10} y={y + BAR_H / 2 + 4}
              textAnchor="end" fontFamily={FONT_MONO} fontSize={11} fontWeight="600" fill="#111"
            >
              {providerLabel(llm.provider)}
            </text>
            <text
              x={LABEL_W - 10} y={y + BAR_H / 2 + 17}
              textAnchor="end" fontFamily={FONT_MONO} fontSize={8} fill="#555"
            >
              {llm.model}
            </text>

            {/* Mention rate bar background */}
            <rect x={LABEL_W} y={y} width={BAR_AREA} height={BAR_H} fill="#F5F5F5" />
            {/* Mention rate bar fill */}
            <rect x={LABEL_W} y={y} width={barW} height={BAR_H} fill={rScoreColor(llm.mentionRate)} />
            {/* Mention rate label */}
            <text
              x={LABEL_W + barW + 6} y={y + BAR_H / 2 + 4}
              fontFamily={FONT_MONO} fontSize={10} fontWeight="700" fill={rScoreColor(llm.mentionRate)}
            >
              {llm.mentionRate}%
            </text>
            <text
              x={LABEL_W + BAR_AREA + 4} y={y + BAR_H / 2 + 4}
              fontFamily={FONT_MONO} fontSize={9} fill="#555" textAnchor="start"
            >
              {llm.mentionCount}/{llm.totalQuestions}
            </text>

            {/* Sentiment stacked bar */}
            <rect x={LABEL_W} y={y + SENT_Y_OFFSET} width={BAR_AREA} height={SENT_H} fill="#F0F0F0" />
            {sentTotal > 0 && (
              <>
                <rect x={LABEL_W} y={y + SENT_Y_OFFSET} width={posW} height={SENT_H} fill={R_HIGH} />
                <rect x={LABEL_W + posW} y={y + SENT_Y_OFFSET} width={neuW} height={SENT_H} fill={R_MID} />
                <rect x={LABEL_W + posW + neuW} y={y + SENT_Y_OFFSET} width={negW} height={SENT_H} fill={R_LOW} />
              </>
            )}

            {/* Avg position */}
            {llm.avgPosition !== null && (
              <text
                x={LABEL_W + BAR_AREA + 4} y={y + SENT_Y_OFFSET + SENT_H}
                fontFamily={FONT_MONO} fontSize={8} fill="#555"
              >
                avg #{llm.avgPosition}
              </text>
            )}

            {/* Row separator */}
            {i < llmPages.length - 1 && (
              <line
                x1={0} y1={y + ROW_H - 2}
                x2={W} y2={y + ROW_H - 2}
                stroke="#F5F5F5" strokeWidth="1"
              />
            )}
          </g>
        );
      })}

      {/* Chart legend */}
      {(() => {
        const ly = PAD_TOP + llmPages.length * ROW_H + 10;
        return (
          <g>
            <rect x={LABEL_W} y={ly} width={10} height={6} fill={R_HIGH} />
            <text x={LABEL_W + 14} y={ly + 6} fontFamily={FONT_MONO} fontSize={8} fill={R_HIGH}>POSITIVE</text>
            <rect x={LABEL_W + 72} y={ly} width={10} height={6} fill={R_MID} />
            <text x={LABEL_W + 86} y={ly + 6} fontFamily={FONT_MONO} fontSize={8} fill={R_MID}>NEUTRAL</text>
            <rect x={LABEL_W + 148} y={ly} width={10} height={6} fill={R_LOW} />
            <text x={LABEL_W + 162} y={ly + 6} fontFamily={FONT_MONO} fontSize={8} fill={R_LOW}>NEGATIVE</text>
          </g>
        );
      })()}
    </svg>
  );
}

// ── Page sections ─────────────────────────────────────────────────────────────

function PageHeader({ brand, reportDate, pageLabel }: { brand: Brand; reportDate: string; pageLabel: string }) {
  return (
    <div style={{
      display: "flex", justifyContent: "space-between", alignItems: "center",
      paddingBottom: 14, marginBottom: 24, borderBottom: "1px solid #E5E5E5",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 7, height: 7, background: "#111" }} />
        <span style={{ fontFamily: FONT_MONO, fontSize: 9, fontWeight: 700, letterSpacing: "0.18em", color: "#111" }}>
          TWELVEYE
        </span>
        <span style={{ fontFamily: FONT_MONO, fontSize: 9, color: "#777" }}>·</span>
        <span style={{ fontFamily: FONT_MONO, fontSize: 9, color: "#555", letterSpacing: "0.1em" }}>
          {brand.name.toUpperCase()}
        </span>
      </div>
      <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
        <span style={{ fontFamily: FONT_MONO, fontSize: 8, color: "#666", letterSpacing: "0.12em" }}>{pageLabel}</span>
        <span style={{ fontFamily: FONT_MONO, fontSize: 8, color: "#888", letterSpacing: "0.1em" }}>{reportDate.toUpperCase()}</span>
      </div>
    </div>
  );
}

function PageFooter({ reportDate }: { reportDate: string }) {
  return (
    <div style={{
      marginTop: "auto", paddingTop: 16, borderTop: "1px solid #F0F0F0",
      display: "flex", justifyContent: "space-between",
    }}>
      <span style={{ fontFamily: FONT_MONO, fontSize: 7, color: "#888", letterSpacing: "0.14em" }}>
        TWELVEYE.COM · AI VISIBILITY INTELLIGENCE
      </span>
      <span style={{ fontFamily: FONT_MONO, fontSize: 7, color: "#888", letterSpacing: "0.14em" }}>
        GENERATED {reportDate.toUpperCase()}
      </span>
    </div>
  );
}

// ── Report ────────────────────────────────────────────────────────────────────

function Report() {
  const searchParams = useSearchParams();
  const brandId = searchParams.get("brandId");

  const [brand, setBrand] = useState<Brand | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!brandId) { setError("No brand selected."); setLoading(false); return; }
    Promise.all([
      fetch(`/api/results?brandId=${brandId}`).then((r) => r.json()) as Promise<RunResult>,
      fetch("/api/brands").then((r) => r.json()) as Promise<{ brands?: Brand[] }>,
    ])
      .then(([resultData, brandsData]) => {
        setResult(resultData);
        setBrand(brandsData.brands?.find((b) => b.id === brandId) ?? null);
        setLoading(false);
      })
      .catch(() => { setError("Failed to load report data."); setLoading(false); });
  }, [brandId]);

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", fontFamily: FONT_MONO, fontSize: 12, color: "#555", letterSpacing: "0.1em" }}>
      LOADING REPORT...
    </div>
  );

  if (error || !brand) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", fontFamily: FONT_MONO, fontSize: 12, color: "#555" }}>
      {error ?? "Brand not found."}
    </div>
  );

  const overallScore = result?.score ?? null;
  const questions = result?.questions ?? [];
  const llmPages = buildLLMPages(questions);
  const reportDate = result?.run?.runDate
    ? new Date(result.run.runDate).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
    : new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  const PAGE: React.CSSProperties = {
    maxWidth: 820,
    margin: "0 auto",
    padding: "40px 48px",
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
  };

  return (
    <>
      <style>{`
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        html, body { background: #ffffff; color: #111111; font-family: ${FONT_SANS}; }

        @media print {
          .no-print { display: none !important; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          @page { margin: 12mm 14mm; size: A4 portrait; }
          .print-page { page-break-before: always; }
          .avoid-break { break-inside: avoid; }
        }
        @media screen {
          html, body { background: #D4D4D0 !important; }
          .report-page {
            background: #ffffff;
            box-shadow: 0 2px 16px rgba(0,0,0,0.12);
            margin: 24px auto;
          }
          .print-page { border-top: none; margin-top: 0; }
        }
      `}</style>

      {/* ── Action bar ── */}
      <div className="no-print" style={{
        position: "fixed", top: 0, left: 0, right: 0, zIndex: 100,
        background: "#D4D4D0", borderBottom: "1px solid #BEBEBA",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "0 24px", height: 48,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 8, height: 8, background: "#111" }} />
          <span style={{ fontFamily: FONT_MONO, fontSize: 11, fontWeight: 700, letterSpacing: "0.12em" }}>TWELVEYE</span>
          <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: "#555" }}>/ {brand.name.toUpperCase()} / REPORT</span>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <a href={`/?brandId=${brandId}`} style={{
            fontFamily: FONT_MONO, fontSize: 11, color: "#666", textDecoration: "none",
            border: "1px solid #E5E5E5", padding: "5px 14px", letterSpacing: "0.06em",
          }}>← BACK</a>
          <button onClick={() => window.print()} style={{
            fontFamily: FONT_MONO, fontSize: 11, fontWeight: 700, letterSpacing: "0.08em",
            background: "#111", color: "#fff", border: "none", padding: "6px 16px", cursor: "pointer",
          }}>SAVE AS PDF</button>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════
          PAGE 1 — COVER / OVERALL SUMMARY
      ══════════════════════════════════════════════════════════════ */}
      <div className="report-page" style={{ ...PAGE, paddingTop: 88 }}>
        <PageHeader brand={brand} reportDate={reportDate} pageLabel="AI VISIBILITY REPORT" />

        {/* Brand title */}
        <div style={{ marginBottom: 36 }}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 9, letterSpacing: "0.22em", color: "#555", marginBottom: 12 }}>
            AI VISIBILITY REPORT
          </div>
          <div style={{ fontSize: 40, fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1, color: "#111", marginBottom: 8 }}>
            {brand.name}
          </div>
          {brand.domain && (
            <div style={{ fontFamily: FONT_MONO, fontSize: 12, color: "#555" }}>{brand.domain}</div>
          )}
        </div>

        {/* Overall score + metrics */}
        <div className="avoid-break" style={{ display: "flex", border: "1px solid #E5E5E5", marginBottom: 24 }}>
          <div style={{
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            padding: "28px 36px", borderRight: "1px solid #E5E5E5", minWidth: 190,
          }}>
            <div style={{ fontFamily: FONT_MONO, fontSize: 9, letterSpacing: "0.18em", color: "#555", marginBottom: 14 }}>
              OVERALL SCORE
            </div>
            {overallScore ? <OverallRing score={overallScore.score} /> : (
              <div style={{ fontFamily: FONT_MONO, fontSize: 48, fontWeight: 700, color: "#EEE" }}>—</div>
            )}
            {overallScore && (
              <div style={{ fontFamily: FONT_MONO, fontSize: 8, color: "#666", marginTop: 10, letterSpacing: "0.1em" }}>
                {overallScore.llmCount} LLM{overallScore.llmCount !== 1 ? "S" : ""} QUERIED
              </div>
            )}
          </div>
          <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", gridTemplateRows: "1fr 1fr" }}>
            {[
              { label: "MENTION RATE", value: overallScore ? `${overallScore.mentionRate}%` : "—", raw: overallScore?.mentionRate ?? null, desc: "Queries where brand was named" },
              { label: "SENTIMENT SCORE", value: overallScore ? overallScore.sentimentScore : "—", raw: overallScore?.sentimentScore ?? null, desc: "Positive response quality" },
              { label: "POSITION SCORE", value: overallScore ? overallScore.positionScore : "—", raw: overallScore?.positionScore ?? null, desc: "Rank in recommendation lists" },
              { label: "SHARE OF VOICE", value: overallScore ? `${overallScore.shareOfVoice}%` : "—", raw: overallScore?.shareOfVoice ?? null, desc: "Mentions vs. competitors" },
            ].map((m, i) => (
              <div key={m.label} style={{
                padding: "18px 20px",
                borderRight: i % 2 === 0 ? "1px solid #E5E5E5" : undefined,
                borderBottom: i < 2 ? "1px solid #E5E5E5" : undefined,
              }}>
                <div style={{ fontFamily: FONT_MONO, fontSize: 8, letterSpacing: "0.15em", color: "#555", marginBottom: 8 }}>{m.label}</div>
                <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1, marginBottom: 6, color: m.raw !== null ? rScoreColor(m.raw) : "#111" }}>{m.value}</div>
                <div style={{ fontSize: 11, color: "#666" }}>{m.desc}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Score formula */}
        <div className="avoid-break" style={{
          display: "flex", alignItems: "center", gap: 20,
          padding: "14px 18px", border: "1px solid #F0F0F0", background: "#FAFAFA", marginBottom: 28,
        }}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 8, letterSpacing: "0.15em", color: "#666", flexShrink: 0 }}>
            SCORE FORMULA
          </div>
          {[
            { w: "40%", l: "MENTION RATE" },
            { w: "30%", l: "SENTIMENT" },
            { w: "20%", l: "POSITION" },
            { w: "10%", l: "SHARE OF VOICE" },
          ].map((f, i) => (
            <div key={f.l} style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {i > 0 && <span style={{ fontFamily: FONT_MONO, fontSize: 10, color: "#888" }}>+</span>}
              <div>
                <div style={{ fontFamily: FONT_MONO, fontSize: 11, fontWeight: 700, color: "#111" }}>{f.w}</div>
                <div style={{ fontFamily: FONT_MONO, fontSize: 7, color: "#666", letterSpacing: "0.1em" }}>{f.l}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Questions index */}
        {questions.length > 0 && (
          <div className="avoid-break">
            <div style={{ fontFamily: FONT_MONO, fontSize: 8, letterSpacing: "0.18em", color: "#555", marginBottom: 12 }}>
              QUESTIONS TRACKED · {questions.length}
            </div>
            <div style={{ border: "1px solid #F0F0F0" }}>
              {questions.map((q, qi) => (
                <div key={q.id} style={{
                  display: "flex", gap: 12, padding: "10px 14px",
                  borderBottom: qi < questions.length - 1 ? "1px solid #F5F5F5" : undefined,
                  alignItems: "flex-start",
                }}>
                  <span style={{ fontFamily: FONT_MONO, fontSize: 9, color: "#777", flexShrink: 0, marginTop: 2 }}>
                    Q{qi + 1}
                  </span>
                  <span style={{ fontSize: 13, color: "#444", lineHeight: 1.4 }}>{q.text}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <PageFooter reportDate={reportDate} />
      </div>

      {/* ══════════════════════════════════════════════════════════════
          ONE PAGE PER LLM
      ══════════════════════════════════════════════════════════════ */}
      {llmPages.map((llm) => {
        const sentTotal = llm.positive + llm.neutral + llm.negative;
        return (
          <div key={llm.provider} className="print-page report-page" style={PAGE}>
            <PageHeader brand={brand} reportDate={reportDate} pageLabel={providerLabel(llm.provider).toUpperCase()} />

            {/* LLM hero row */}
            <div className="avoid-break" style={{ display: "flex", gap: 0, border: "1px solid #E5E5E5", marginBottom: 24 }}>

              {/* Left: provider identity */}
              <div style={{
                padding: "24px 28px", borderRight: "1px solid #E5E5E5",
                display: "flex", flexDirection: "column", justifyContent: "center", minWidth: 200,
              }}>
                <div style={{ fontFamily: FONT_MONO, fontSize: 9, letterSpacing: "0.18em", color: "#555", marginBottom: 10 }}>
                  LLM PROVIDER
                </div>
                <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em", color: "#111", marginBottom: 6, lineHeight: 1.1 }}>
                  {providerLabel(llm.provider)}
                </div>
                <div style={{ fontFamily: FONT_MONO, fontSize: 10, color: "#666" }}>{llm.model}</div>
              </div>

              {/* Center: mention rate ring */}
              <div style={{
                padding: "24px 28px", borderRight: "1px solid #E5E5E5",
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
              }}>
                <div style={{ fontFamily: FONT_MONO, fontSize: 8, letterSpacing: "0.18em", color: "#555", marginBottom: 12 }}>
                  MENTION RATE
                </div>
                <MentionRing rate={llm.mentionRate} count={llm.mentionCount} total={llm.totalQuestions} />
              </div>

              {/* Right: stats */}
              <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
                <div style={{ flex: 1, padding: "20px 22px", borderBottom: "1px solid #E5E5E5" }}>
                  <div style={{ fontFamily: FONT_MONO, fontSize: 8, letterSpacing: "0.15em", color: "#555", marginBottom: 10 }}>
                    SENTIMENT BREAKDOWN
                  </div>
                  {sentTotal > 0 ? (
                    <>
                      {/* Stacked bar */}
                      <div style={{ height: 10, display: "flex", marginBottom: 10, overflow: "hidden" }}>
                        <div style={{ width: `${(llm.positive / sentTotal) * 100}%`, background: R_HIGH }} />
                        <div style={{ width: `${(llm.neutral / sentTotal) * 100}%`, background: R_MID }} />
                        <div style={{ width: `${(llm.negative / sentTotal) * 100}%`, background: R_LOW }} />
                      </div>
                      <div style={{ display: "flex", gap: 16 }}>
                        {[
                          { label: "POSITIVE", count: llm.positive, color: R_HIGH },
                          { label: "NEUTRAL", count: llm.neutral, color: R_MID },
                          { label: "NEGATIVE", count: llm.negative, color: R_LOW },
                        ].map((s) => (
                          <div key={s.label}>
                            <div style={{ fontFamily: FONT_MONO, fontSize: 16, fontWeight: 700, color: "#111" }}>{s.count}</div>
                            <div style={{ fontFamily: FONT_MONO, fontSize: 7, color: "#666", letterSpacing: "0.1em" }}>{s.label}</div>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div style={{ fontFamily: FONT_MONO, fontSize: 10, color: "#888" }}>NO DATA</div>
                  )}
                </div>
                <div style={{ padding: "16px 22px" }}>
                  <div style={{ fontFamily: FONT_MONO, fontSize: 8, letterSpacing: "0.15em", color: "#555", marginBottom: 6 }}>
                    AVG POSITION WHEN MENTIONED
                  </div>
                  <div style={{ fontSize: 22, fontWeight: 700, fontFamily: FONT_MONO, color: "#111" }}>
                    {llm.avgPosition !== null ? `#${llm.avgPosition}` : "—"}
                  </div>
                </div>
              </div>
            </div>

            {/* Questions table */}
            <div style={{ fontFamily: FONT_MONO, fontSize: 8, letterSpacing: "0.18em", color: "#555", marginBottom: 12 }}>
              QUESTIONS · {llm.questions.length}
            </div>
            <div style={{ border: "1px solid #E5E5E5", flex: 1 }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "#FAFAFA" }}>
                    {["#", "QUESTION", "MENTIONED", "SENTIMENT", "POSITION", "QUOTE"].map((h) => (
                      <th key={h} style={{
                        fontFamily: FONT_MONO, fontSize: 7, letterSpacing: "0.14em", color: "#666",
                        padding: "10px 12px", textAlign: "left", fontWeight: 400,
                        borderBottom: "1px solid #E5E5E5",
                        width: h === "#" ? 32 : h === "QUOTE" ? "30%" : "auto",
                      }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {llm.questions.map((item, ri) => (
                    <tr key={ri} className="avoid-break" style={{ borderBottom: ri < llm.questions.length - 1 ? "1px solid #F5F5F5" : undefined }}>
                      <td style={{ padding: "10px 12px", fontFamily: FONT_MONO, fontSize: 9, color: "#777" }}>
                        Q{item.index + 1}
                      </td>
                      <td style={{ padding: "10px 12px", fontSize: 12, color: "#333", lineHeight: 1.4, maxWidth: 220 }}>
                        {item.text}
                      </td>
                      <td style={{ padding: "10px 12px" }}>
                        <span style={{
                          fontFamily: FONT_MONO, fontSize: 8, letterSpacing: "0.08em",
                          padding: "2px 7px", display: "inline-block",
                          border: `1px solid ${item.response.brandMentioned === true ? R_HIGH : item.response.brandMentioned === false ? R_LOW : "#DDD"}`,
                          color: item.response.brandMentioned === true ? R_HIGH : item.response.brandMentioned === false ? R_LOW : "#999",
                          background: "transparent",
                        }}>
                          {item.response.brandMentioned === null ? "—" : item.response.brandMentioned ? "YES" : "NO"}
                        </span>
                      </td>
                      <td style={{ padding: "10px 12px", fontFamily: FONT_MONO, fontSize: 9, color: rSentimentColor(item.response.sentiment ?? null), fontWeight: 600 }}>
                        {item.response.sentiment?.toUpperCase() ?? "—"}
                      </td>
                      <td style={{ padding: "10px 12px", fontFamily: FONT_MONO, fontSize: 11, fontWeight: 700, color: rPositionColor(item.response.position) }}>
                        {item.response.position != null ? `#${item.response.position}` : "—"}
                      </td>
                      <td style={{ padding: "10px 12px", fontSize: 11, color: "#888", fontStyle: "italic", lineHeight: 1.4 }}>
                        {item.response.quote
                          ? `"${item.response.quote.substring(0, 100)}${item.response.quote.length > 100 ? "…" : ""}"`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <PageFooter reportDate={reportDate} />
          </div>
        );
      })}

      {/* ══════════════════════════════════════════════════════════════
          FINAL PAGE — COMBINED CHART
      ══════════════════════════════════════════════════════════════ */}
      {llmPages.length > 0 && (
        <div className="print-page report-page" style={PAGE}>
          <PageHeader brand={brand} reportDate={reportDate} pageLabel="COMBINED OVERVIEW" />

          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em", color: "#111", marginBottom: 4 }}>
              LLM Comparison
            </div>
            <div style={{ fontFamily: FONT_MONO, fontSize: 9, color: "#555", letterSpacing: "0.1em" }}>
              MENTION RATE & SENTIMENT ACROSS ALL {llmPages.length} LLM{llmPages.length !== 1 ? "S" : ""}
            </div>
          </div>

          <div className="avoid-break" style={{ border: "1px solid #E5E5E5", padding: "24px 20px", marginBottom: 24 }}>
            <CombinedChart llmPages={llmPages} />
          </div>

          {/* Summary table */}
          <div style={{ fontFamily: FONT_MONO, fontSize: 8, letterSpacing: "0.18em", color: "#555", marginBottom: 12 }}>
            SUMMARY TABLE
          </div>
          <div className="avoid-break" style={{ border: "1px solid #E5E5E5" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "#FAFAFA" }}>
                  {["PROVIDER", "MODEL", "MENTION RATE", "POSITIVE", "NEUTRAL", "NEGATIVE", "AVG POSITION"].map((h) => (
                    <th key={h} style={{
                      fontFamily: FONT_MONO, fontSize: 7, letterSpacing: "0.12em", color: "#666",
                      padding: "10px 12px", textAlign: h === "MENTION RATE" || h === "AVG POSITION" ? "right" : "left",
                      fontWeight: 400, borderBottom: "1px solid #E5E5E5",
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {llmPages.map((llm, i) => (
                  <tr key={llm.provider} style={{ borderBottom: i < llmPages.length - 1 ? "1px solid #F5F5F5" : undefined }}>
                    <td style={{ padding: "10px 12px", fontSize: 13, fontWeight: 600, color: "#111" }}>
                      {providerLabel(llm.provider)}
                    </td>
                    <td style={{ padding: "10px 12px", fontFamily: FONT_MONO, fontSize: 9, color: "#555" }}>
                      {llm.model}
                    </td>
                    <td style={{ padding: "10px 12px", fontFamily: FONT_MONO, fontSize: 12, fontWeight: 700, textAlign: "right", color: rScoreColor(llm.mentionRate) }}>
                      {llm.mentionRate}%
                      <span style={{ fontSize: 9, color: "#666", marginLeft: 4 }}>({llm.mentionCount}/{llm.totalQuestions})</span>
                    </td>
                    <td style={{ padding: "10px 12px", fontFamily: FONT_MONO, fontSize: 11, fontWeight: 600, color: R_HIGH, textAlign: "center" }}>
                      {llm.positive}
                    </td>
                    <td style={{ padding: "10px 12px", fontFamily: FONT_MONO, fontSize: 11, fontWeight: 600, color: R_MID, textAlign: "center" }}>
                      {llm.neutral}
                    </td>
                    <td style={{ padding: "10px 12px", fontFamily: FONT_MONO, fontSize: 11, fontWeight: 600, color: R_LOW, textAlign: "center" }}>
                      {llm.negative}
                    </td>
                    <td style={{ padding: "10px 12px", fontFamily: FONT_MONO, fontSize: 11, fontWeight: 700, textAlign: "right", color: rPositionColor(llm.avgPosition) }}>
                      {llm.avgPosition !== null ? `#${llm.avgPosition}` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <PageFooter reportDate={reportDate} />
        </div>
      )}
    </>
  );
}

// ── Entry ─────────────────────────────────────────────────────────────────────

export default function ReportPage() {
  return (
    <Suspense fallback={
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: "#555", letterSpacing: "0.1em" }}>
        LOADING...
      </div>
    }>
      <Report />
    </Suspense>
  );
}
