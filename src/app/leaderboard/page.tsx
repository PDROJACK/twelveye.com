"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import Link from "next/link";

const F = { mono: "'JetBrains Mono', monospace", sans: "'Satoshi', sans-serif", display: "'Cabinet Grotesk', sans-serif" };
const C = { base: "#050505", panel: "#0A0A0A", border: "#1C1C1C", text: "#F0F0F0", muted: "#666", dim: "#333", cyan: "#00f2ff", lime: "#adff00", magenta: "#ff00e5" };

const INTERVAL_MS = 30000;

interface Category {
  id: string; name: string; slug: string; description: string | null;
  firstQuestion: string | null;
  entryCount: number; lastRunDate: string | null;
  topEntries: Array<{ name: string; score: number }>;
}

function scoreColor(s: number) {
  if (s >= 70) return C.lime;
  if (s >= 40) return C.cyan;
  return C.magenta;
}

const SELECT_STYLE: React.CSSProperties = {
  background: C.panel, border: `1px solid ${C.border}`,
  color: C.text, fontFamily: F.mono, fontSize: 11,
  letterSpacing: "0.06em", padding: "8px 12px",
  cursor: "pointer", outline: "none", appearance: "none",
  WebkitAppearance: "none", minWidth: 180,
};

export default function LeaderboardIndex() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(true);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const progressRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const currentRef = useRef(0);

  useEffect(() => {
    fetch("/api/leaderboard")
      .then((r) => r.json())
      .then((d: { categories?: Category[] }) => { setCategories(d.categories ?? []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const rotatingItems = useMemo(() =>
    categories.filter((c) => c.firstQuestion),
    [categories]
  );

  // Start rotation once data is loaded
  useEffect(() => {
    if (rotatingItems.length < 2) return;

    currentRef.current = 0;
    setActiveIdx(0);
    setProgress(0);

    const step = 100 / (INTERVAL_MS / 50);
    progressRef.current = setInterval(() => {
      setProgress((p) => Math.min(p + step, 100));
    }, 50);

    timerRef.current = setInterval(() => {
      const next = (currentRef.current + 1) % rotatingItems.length;
      currentRef.current = next;
      setVisible(false);
      setTimeout(() => {
        setActiveIdx(next);
        setProgress(0);
        setVisible(true);
      }, 220);
    }, INTERVAL_MS);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (progressRef.current) clearInterval(progressRef.current);
    };
  }, [rotatingItems.length]);

  const jumpTo = (idx: number) => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (progressRef.current) clearInterval(progressRef.current);

    currentRef.current = idx;
    setVisible(false);
    setTimeout(() => { setActiveIdx(idx); setProgress(0); setVisible(true); }, 220);

    const step = 100 / (INTERVAL_MS / 50);
    progressRef.current = setInterval(() => setProgress((p) => Math.min(p + step, 100)), 50);
    timerRef.current = setInterval(() => {
      const next = (currentRef.current + 1) % rotatingItems.length;
      currentRef.current = next;
      setVisible(false);
      setTimeout(() => { setActiveIdx(next); setProgress(0); setVisible(true); }, 220);
    }, INTERVAL_MS);
  };

  const filtered = categories; // no filters needed without category/subcategory
  const activeItem = rotatingItems[activeIdx] ?? null;

  return (
    <div style={{ background: C.base, minHeight: "100vh", color: C.text, fontFamily: F.sans }}>
      {/* Nav */}
      <nav style={{ height: 52, background: "rgba(5,5,5,0.9)", borderBottom: `1px solid ${C.border}`, display: "flex", alignItems: "center", padding: "0 40px", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 100, backdropFilter: "blur(16px)" }}>
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none" }}>
          <div style={{ width: 10, height: 10, background: C.cyan, boxShadow: `0 0 10px ${C.cyan}` }} />
          <span style={{ fontFamily: F.mono, fontSize: 13, fontWeight: 700, letterSpacing: "0.1em", color: C.text }}>TWELVEYE</span>
        </Link>
        <span style={{ fontFamily: F.mono, fontSize: 11, color: C.muted, letterSpacing: "0.1em" }}>AI VISIBILITY LEADERBOARD</span>
        <Link href="/login" style={{ fontFamily: F.mono, fontSize: 11, fontWeight: 700, color: "#000", background: C.text, padding: "7px 18px", textDecoration: "none", letterSpacing: "0.08em" }}>
          START TRACKING →
        </Link>
      </nav>

      {/* Banner */}
      <div style={{ background: `linear-gradient(90deg, rgba(0,242,255,0.08) 0%, rgba(0,242,255,0.04) 100%)`, borderBottom: `1px solid rgba(0,242,255,0.12)`, padding: "10px 40px", display: "flex", alignItems: "center", justifyContent: "center", gap: 16 }}>
        <span style={{ fontFamily: F.mono, fontSize: 11, color: C.muted, letterSpacing: "0.06em" }}>
          See how <em style={{ color: C.text, fontStyle: "normal" }}>your brand</em> ranks across ChatGPT, Claude, Gemini & Perplexity —
        </span>
        <Link href="/login" style={{ fontFamily: F.mono, fontSize: 11, fontWeight: 700, color: C.cyan, textDecoration: "none", letterSpacing: "0.08em", whiteSpace: "nowrap" }}>
          TRACK YOUR OWN BRAND →
        </Link>
      </div>

      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "64px 40px" }}>

        {/* Hero — rotating question */}
        <div style={{ marginBottom: 64 }}>
          <div style={{ fontFamily: F.mono, fontSize: 10, color: C.cyan, letterSpacing: "0.2em", marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ display: "inline-block", width: 20, height: 1, background: C.cyan }} />
            PUBLIC LEADERBOARD · UPDATED DAILY
          </div>

          <div style={{ fontFamily: F.mono, fontSize: 9, color: C.muted, letterSpacing: "0.15em", marginBottom: 14 }}>
            WHAT BUYERS ARE ASKING AI RIGHT NOW
          </div>

          <div style={{ minHeight: 100, marginBottom: 20 }}>
            {loading ? (
              <div style={{ opacity: 0.25 }}>
                <div style={{ height: 48, background: C.border, borderRadius: 2, marginBottom: 10, width: "65%" }} />
                <div style={{ height: 12, background: C.border, borderRadius: 2, width: "28%" }} />
              </div>
            ) : activeItem ? (
              <Link href={`/leaderboard/${activeItem.slug}`} style={{ textDecoration: "none", display: "block" }}>
                <div style={{ opacity: visible ? 1 : 0, transform: visible ? "translateY(0)" : "translateY(8px)", transition: "opacity 220ms ease, transform 220ms ease" }}>
                  <div style={{ fontFamily: F.display, fontSize: "clamp(24px, 4vw, 48px)", fontWeight: 900, color: C.text, lineHeight: 1.05, marginBottom: 12, letterSpacing: "-0.02em" }}>
                    &ldquo;{activeItem.firstQuestion}&rdquo;
                  </div>
                  <div style={{ fontFamily: F.mono, fontSize: 10, color: C.cyan, letterSpacing: "0.1em" }}>
                    {activeItem.name.toUpperCase()} · {activeItem.entryCount} BRANDS TRACKED →
                  </div>
                </div>
              </Link>
            ) : null}
          </div>

          {/* Controls */}
          {rotatingItems.length > 1 && (
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              {/* Progress bar */}
              <div style={{ width: 160, height: 2, background: C.border, borderRadius: 1, flexShrink: 0 }}>
                <div style={{ height: "100%", width: `${progress}%`, background: C.cyan, borderRadius: 1, transition: "width 50ms linear" }} />
              </div>
              {/* Dots */}
              <div style={{ display: "flex", gap: 5 }}>
                {rotatingItems.map((_, i) => (
                  <button key={i} onClick={() => jumpTo(i)} style={{
                    width: i === activeIdx ? 18 : 6, height: 6, borderRadius: 3,
                    background: i === activeIdx ? C.cyan : C.dim,
                    border: "none", cursor: "pointer", padding: 0,
                    transition: "all 200ms ease",
                  }} />
                ))}
              </div>
              {/* Dropdown */}
              <div style={{ position: "relative" }}>
                <select value={activeIdx} onChange={(e) => jumpTo(Number(e.target.value))}
                  style={{ ...SELECT_STYLE, minWidth: 220, fontSize: 10 }}>
                  {rotatingItems.map((item, i) => (
                    <option key={item.slug} value={i}>{item.name}</option>
                  ))}
                </select>
                <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", color: C.muted, fontSize: 10, pointerEvents: "none" }}>▾</span>
              </div>
            </div>
          )}
        </div>

        {/* Category grid */}
        {loading ? (
          <div style={{ fontFamily: F.mono, fontSize: 11, color: C.muted, letterSpacing: "0.1em" }}>LOADING...</div>
        ) : filtered.length === 0 ? (
          <div style={{ fontFamily: F.mono, fontSize: 11, color: C.muted, letterSpacing: "0.1em", border: `1px solid ${C.border}`, padding: "48px", textAlign: "center" }}>
            NO LEADERBOARDS YET
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 1, background: C.border }}>
            {filtered.map((cat) => (
              <Link key={cat.slug} href={`/leaderboard/${cat.slug}`} style={{ textDecoration: "none" }}>
                <div
                  style={{ background: C.panel, padding: "28px 28px 24px", borderTop: `2px solid ${C.cyan}`, cursor: "pointer", height: "100%" }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#0F0F0F")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = C.panel)}
                >
                  <div style={{ fontSize: 16, fontWeight: 800, color: C.text, marginBottom: 8, fontFamily: F.display, letterSpacing: "-0.01em", textTransform: "uppercase", lineHeight: 1.1 }}>
                    {cat.name}
                  </div>
                  {cat.firstQuestion && (
                    <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.55, marginBottom: 14, fontStyle: "italic" }}>
                      &ldquo;{cat.firstQuestion}&rdquo;
                    </div>
                  )}
                  <div style={{ fontFamily: F.mono, fontSize: 9, color: C.dim, letterSpacing: "0.1em", marginBottom: 16 }}>
                    {cat.entryCount} PRODUCTS · {cat.lastRunDate ? `UPDATED ${new Date(cat.lastRunDate).toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase()}` : "NOT YET RUN"}
                  </div>
                  {cat.topEntries.length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {cat.topEntries.map((entry, i) => (
                        <div key={entry.name} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <span style={{ fontFamily: F.mono, fontSize: 9, color: C.dim, width: 16, flexShrink: 0 }}>#{i + 1}</span>
                          <div style={{ flex: 1, height: 2, background: C.border, borderRadius: 1 }}>
                            <div style={{ height: "100%", width: `${entry.score}%`, background: scoreColor(entry.score), borderRadius: 1 }} />
                          </div>
                          <span style={{ fontFamily: F.mono, fontSize: 9, color: C.muted, minWidth: 56, textAlign: "right", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{entry.name}</span>
                          <span style={{ fontFamily: F.mono, fontSize: 10, fontWeight: 700, color: scoreColor(entry.score), minWidth: 32, textAlign: "right" }}>{entry.score}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div style={{ marginTop: 18, fontFamily: F.mono, fontSize: 9, color: C.cyan, letterSpacing: "0.08em" }}>
                    VIEW FULL RANKING →
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        <div style={{ marginTop: 64, paddingTop: 28, borderTop: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontFamily: F.mono, fontSize: 9, color: C.dim, letterSpacing: "0.12em" }}>UPDATED DAILY · POWERED BY TWELVEYE</div>
          <Link href="/login" style={{ fontFamily: F.mono, fontSize: 9, color: C.muted, textDecoration: "none", letterSpacing: "0.1em" }}>TRACK YOUR OWN BRAND →</Link>
        </div>
      </div>
    </div>
  );
}
