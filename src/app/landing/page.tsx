import Link from "next/link";


// ─── Design tokens ────────────────────────────────────────────────────────────

const F = {
  display: "'Cabinet Grotesk', sans-serif",
  sans:    "'Satoshi', sans-serif",
  mono:    "'JetBrains Mono', monospace",
};

const C = {
  base:        "#050505",
  panel:       "#0A0A0A",
  border:      "#1C1C1C",
  glassBorder: "rgba(255,255,255,0.08)",
  glass:       "rgba(255,255,255,0.025)",
  text:        "#F0F0F0",
  muted:       "#666666",
  dim:         "#333333",
  cyan:        "#00f2ff",
  magenta:     "#ff00e5",
  lime:        "#adff00",
};

// ─── Global styles + animations ───────────────────────────────────────────────

function GlobalStyles() {
  return (
    <style>{`
      @keyframes scanline {
        0%   { top: -2px;   }
        100% { top: 100vh;  }
      }
      @keyframes float-a {
        0%, 100% { transform: perspective(800px) rotateX(3deg) rotateY(-10deg) translateY(0px); }
        50%      { transform: perspective(800px) rotateX(3deg) rotateY(-10deg) translateY(-10px); }
      }
      @keyframes float-b {
        0%, 100% { transform: perspective(800px) rotateX(-2deg) rotateY(8deg) translateY(0px); }
        50%      { transform: perspective(800px) rotateX(-2deg) rotateY(8deg) translateY(-12px); }
      }
      @keyframes draw {
        from { stroke-dashoffset: 1000; }
        to   { stroke-dashoffset: 0;    }
      }
      @keyframes scanner {
        0%, 100% { top: 0%;   }
        50%      { top: 95%;  }
      }
      @keyframes pulse-glow {
        0%, 100% { opacity: 1;   box-shadow: 0 0 8px ${C.cyan};  }
        50%      { opacity: 0.6; box-shadow: 0 0 20px ${C.cyan}; }
      }
      @keyframes blink {
        0%, 100% { opacity: 1; }
        50%      { opacity: 0; }
      }
      @keyframes drift {
        0%   { background-position: 0 0;       }
        100% { background-position: 40px 40px; }
      }

      .scanline-el { display: none; }

      .float-a { animation: float-a 6s ease-in-out infinite; }
      .float-b { animation: float-b 7s ease-in-out infinite 0.5s; }

      .neon-border-cyan  { border: 1px solid ${C.glassBorder}; border-top: 2px solid ${C.cyan};    }
      .neon-border-mag   { border: 1px solid ${C.glassBorder}; border-top: 2px solid ${C.magenta}; }
      .neon-border-lime  { border: 1px solid ${C.glassBorder}; border-top: 2px solid ${C.lime};    }

      .glass-card {
        background: ${C.glass};
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
      }

      .cta-primary:hover  { opacity: 0.88; }
      .cta-glass:hover    { background: rgba(0,242,255,0.08); }
      .nav-link:hover     { color: ${C.cyan} !important; }
      .feature-card:hover { background: rgba(255,255,255,0.04); }
      .data-row:hover     { background: rgba(255,255,255,0.02); }

      ::-webkit-scrollbar       { width: 6px; }
      ::-webkit-scrollbar-track { background: ${C.base}; }
      ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.08); }
      ::-webkit-scrollbar-thumb:hover { background: ${C.cyan}; }
    `}</style>
  );
}

// ─── Scanline overlay ─────────────────────────────────────────────────────────

function Scanline() {
  return <div className="scanline-el" aria-hidden="true" />;
}

// ─── Animated sparkline SVG ───────────────────────────────────────────────────

function Sparkline() {
  const path = "M0,120 C20,115 40,90 70,80 S110,55 140,50 S190,30 220,35 S270,20 300,25 S350,10 400,15";
  return (
    <svg viewBox="0 0 400 150" style={{ width: "100%", height: 80, display: "block" }}>
      <defs>
        <linearGradient id="spark-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%"   stopColor={C.cyan} />
          <stop offset="50%"  stopColor={C.magenta} />
          <stop offset="100%" stopColor={C.cyan} />
        </linearGradient>
      </defs>
      {/* Grid lines */}
      {[40, 80, 120].map(y => (
        <line key={y} x1={0} y1={y} x2={400} y2={y}
          stroke="rgba(255,255,255,0.04)" strokeWidth="1" strokeDasharray="3 6" />
      ))}
      <path d={path} fill="none" stroke="url(#spark-grad)" strokeWidth="2.5"
        strokeDasharray="1000" strokeDashoffset="1000"
        style={{ animation: "draw 4s cubic-bezier(0.16,1,0.3,1) forwards" }} />
    </svg>
  );
}

// ─── Mock terminal dashboard (hero visual) ────────────────────────────────────

function DashboardPreview() {
  const rows = [
    { name: "ChatGPT",    mentioned: true,  sentiment: "POSITIVE", pos: "#2" },
    { name: "Claude",     mentioned: true,  sentiment: "POSITIVE", pos: "#1" },
    { name: "Gemini",     mentioned: false, sentiment: "—",        pos: "—"  },
    { name: "Perplexity", mentioned: true,  sentiment: "NEUTRAL",  pos: "#3" },
  ];
  return (
    <div style={{ border: `1px solid ${C.border}`, background: C.panel, width: "100%", fontFamily: F.mono }}>
      {/* Window chrome */}
      <div style={{ height: 34, borderBottom: `1px solid ${C.border}`, display: "flex", alignItems: "center", padding: "0 14px", gap: 6 }}>
        <div style={{ width: 7, height: 7, borderRadius: "50%", background: C.dim }} />
        <div style={{ width: 7, height: 7, borderRadius: "50%", background: C.dim }} />
        <div style={{ width: 7, height: 7, borderRadius: "50%", background: C.dim }} />
        <span style={{ fontSize: 10, color: C.muted, letterSpacing: "0.1em", marginLeft: 8 }}>
          TWELVEYE / ACME CRM / OVERVIEW
        </span>
      </div>
      {/* Metrics */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", borderBottom: `1px solid ${C.border}` }}>
        {[
          { label: "VISIBILITY SCORE", value: "78",  accent: C.cyan    },
          { label: "MENTION RATE",     value: "75%", accent: C.muted   },
          { label: "SENTIMENT",        value: "84",  accent: C.muted   },
          { label: "SHARE OF VOICE",   value: "31%", accent: C.muted   },
        ].map((m, i) => (
          <div key={m.label} style={{ padding: "12px 14px", borderRight: i < 3 ? `1px solid ${C.border}` : undefined }}>
            <div style={{ fontSize: 9, color: C.muted, letterSpacing: "0.15em", marginBottom: 5 }}>{m.label}</div>
            <div style={{ fontSize: 22, color: i === 0 ? C.cyan : C.text, letterSpacing: "-0.02em", textShadow: i === 0 ? `0 0 20px ${C.cyan}60` : undefined }}>
              {m.value}
            </div>
          </div>
        ))}
      </div>
      {/* Chart */}
      <div style={{ padding: "8px 14px 4px", borderBottom: `1px solid ${C.border}` }}>
        <Sparkline />
      </div>
      {/* Table */}
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ background: C.base }}>
            {["LLM", "MENTIONED", "SENTIMENT", "POSITION"].map(h => (
              <th key={h} style={{ padding: "7px 14px", fontSize: 9, color: C.muted, letterSpacing: "0.12em", textAlign: h === "POSITION" ? "right" : "left", fontWeight: 400, borderBottom: `1px solid ${C.border}` }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.name} className="data-row" style={{ borderBottom: i < rows.length - 1 ? `1px solid ${C.border}` : undefined, transition: "background 150ms" }}>
              <td style={{ padding: "8px 14px", fontSize: 11, color: C.text, fontWeight: 500 }}>{r.name}</td>
              <td style={{ padding: "8px 14px" }}>
                <span style={{ fontSize: 9, letterSpacing: "0.08em", padding: "2px 6px", border: `1px solid ${r.mentioned ? C.cyan : C.dim}`, color: r.mentioned ? C.cyan : C.muted }}>
                  {r.mentioned ? "YES" : "NO"}
                </span>
              </td>
              <td style={{ padding: "8px 14px", fontSize: 10, color: r.sentiment === "POSITIVE" ? C.lime : C.muted, fontFamily: F.mono }}>{r.sentiment}</td>
              <td style={{ padding: "8px 14px", fontSize: 11, color: C.text, textAlign: "right" }}>{r.pos}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {/* Footer */}
      <div style={{ borderTop: `1px solid ${C.border}`, padding: "7px 14px", display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ width: 5, height: 5, borderRadius: "50%", background: C.cyan, animation: "pulse-glow 2s ease-in-out infinite" }} />
        <span style={{ fontSize: 9, color: C.muted, letterSpacing: "0.1em" }}>LIVE · 4 LLMS QUERIED · TODAY 06:00 UTC</span>
      </div>
    </div>
  );
}

// ─── Nav ──────────────────────────────────────────────────────────────────────

function Nav() {
  return (
    <nav style={{
      position: "sticky", top: 0, zIndex: 100,
      background: "rgba(5,5,5,0.85)", backdropFilter: "blur(16px)",
      borderBottom: `1px solid ${C.border}`,
      height: 52, display: "flex", alignItems: "center",
      padding: "0 40px", justifyContent: "space-between",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 10, height: 10, background: C.cyan, boxShadow: `0 0 10px ${C.cyan}` }} />
        <span style={{ fontFamily: F.mono, fontSize: 13, fontWeight: 700, letterSpacing: "0.1em", color: C.text }}>
          TWELVEYE
        </span>
      </div>
      <div style={{ display: "flex", gap: 32 }}>
        {[["Features", "#features"], ["How it works", "#how-it-works"], ["Leaderboard", "/leaderboard"], ["Pricing", "#pricing"]].map(([label, href]) => (
          <a key={label} href={href} className="nav-link" style={{
            fontFamily: F.mono, fontSize: 11, color: C.muted,
            textDecoration: "none", letterSpacing: "0.06em",
            transition: "color 200ms cubic-bezier(0.16,1,0.3,1)",
          }}>
            {label!.toUpperCase()}
          </a>
        ))}
      </div>
      <Link href="/login" className="cta-primary" style={{
        background: C.text, color: "#000", padding: "7px 18px",
        fontFamily: F.mono, fontSize: 11, fontWeight: 700,
        letterSpacing: "0.08em", textDecoration: "none",
        transition: "opacity 150ms ease",
      }}>
        TRY IT NOW →
      </Link>
    </nav>
  );
}

// ─── Hero ─────────────────────────────────────────────────────────────────────

function Hero() {
  return (
    <section style={{
      minHeight: "90vh", display: "flex", alignItems: "center",
      padding: "80px 40px 60px", maxWidth: 1400, margin: "0 auto",
      position: "relative",
    }}>
      {/* Radial gradient atmosphere */}
      <div aria-hidden="true" style={{
        position: "absolute", inset: 0, pointerEvents: "none",
        background: `radial-gradient(ellipse 60% 50% at 20% 50%, ${C.cyan}0D 0%, transparent 70%),
                     radial-gradient(ellipse 40% 60% at 80% 30%, ${C.magenta}0D 0%, transparent 70%)`,
      }} />
      {/* Grid dot pattern */}
      <div aria-hidden="true" style={{
        position: "absolute", inset: 0, pointerEvents: "none",
        backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.03) 1px, transparent 1px)",
        backgroundSize: "40px 40px",
      }} />

      <div style={{ position: "relative", width: "100%", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 60, alignItems: "center" }}>

        {/* Left: copy */}
        <div>
          <div style={{ fontFamily: F.mono, fontSize: 10, color: C.cyan, letterSpacing: "0.2em", marginBottom: 24, display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ display: "inline-block", width: 20, height: 1, background: C.cyan }} />
            GEO VISIBILITY PLATFORM — V1.0
          </div>

          <h1 style={{
            fontFamily: F.display, fontSize: "clamp(44px, 6.5vw, 80px)",
            fontWeight: 900, lineHeight: 0.92, color: C.text,
            letterSpacing: "-0.03em", textTransform: "uppercase",
            marginBottom: 28,
          }}>
            Brand<br />
            <span style={{ color: C.cyan, textShadow: `0 0 40px ${C.cyan}60` }}>Visibility</span><br />
            for the<br />AI Era.
          </h1>

          <p style={{ fontFamily: F.sans, fontSize: 17, color: C.muted, lineHeight: 1.65, maxWidth: 440, marginBottom: 40 }}>
            Track how ChatGPT, Claude, Gemini, and 4 more LLMs respond when your customers ask questions.
            A precision score — not just a mention count.
          </p>

          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Link href="/login" style={{
              display: "inline-block", background: C.text, color: "#000",
              padding: "11px 28px", fontFamily: F.mono, fontSize: 12,
              fontWeight: 700, letterSpacing: "0.08em", textDecoration: "none",
              whiteSpace: "nowrap", transition: "opacity 150ms ease",
            }}>
              TRY IT NOW →
            </Link>
            <a href="#how-it-works" className="cta-glass glass-card" style={{
              display: "inline-block",
              border: `1px solid ${C.cyan}40`,
              color: C.cyan, padding: "11px 24px",
              fontFamily: F.mono, fontSize: 12, letterSpacing: "0.08em",
              textDecoration: "none", transition: "background 200ms cubic-bezier(0.16,1,0.3,1)",
              whiteSpace: "nowrap",
            }}>
              HOW IT WORKS →
            </a>
          </div>

          <div style={{ marginTop: 36, display: "flex", gap: 24 }}>
            {[
              { val: "7",    label: "LLMs covered" },
              { val: "0–100", label: "Visibility score" },
              { val: "$49",   label: "Starting price" },
            ].map(({ val, label }) => (
              <div key={label}>
                <div style={{ fontFamily: F.mono, fontSize: 18, color: C.text, letterSpacing: "-0.02em" }}>{val}</div>
                <div style={{ fontFamily: F.mono, fontSize: 9, color: C.muted, letterSpacing: "0.12em", marginTop: 2 }}>{label.toUpperCase()}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: floating cards + dashboard */}
        <div style={{ position: "relative" }}>

          {/* Float card A — top-left */}
          <div className="float-a glass-card" style={{
            position: "absolute", top: -32, left: -48, zIndex: 2,
            border: `1px solid ${C.glassBorder}`,
            borderTop: `2px solid ${C.cyan}`,
            padding: "14px 18px", minWidth: 160,
          }}>
            <div style={{ fontFamily: F.mono, fontSize: 9, color: C.muted, letterSpacing: "0.15em", marginBottom: 6 }}>VISIBILITY SCORE</div>
            <div style={{ fontFamily: F.display, fontSize: 36, fontWeight: 900, color: C.cyan, textShadow: `0 0 24px ${C.cyan}80`, letterSpacing: "-0.04em" }}>78</div>
            <div style={{ fontFamily: F.mono, fontSize: 10, color: C.lime, marginTop: 4 }}>▲ +12.4% THIS WEEK</div>
          </div>

          {/* Float card B — bottom-right */}
          <div className="float-b glass-card" style={{
            position: "absolute", bottom: -24, right: -32, zIndex: 2,
            border: `1px solid ${C.glassBorder}`,
            borderTop: `2px solid ${C.magenta}`,
            padding: "14px 18px", minWidth: 180,
          }}>
            <div style={{ fontFamily: F.mono, fontSize: 9, color: C.muted, letterSpacing: "0.15em", marginBottom: 8 }}>LLM COVERAGE</div>
            {["ChatGPT", "Claude", "Gemini", "Perplexity"].map((name) => (
              <div key={name} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                <div style={{ width: 5, height: 5, background: C.cyan, borderRadius: "50%" }} />
                <span style={{ fontFamily: F.mono, fontSize: 10, color: C.muted }}>{name}</span>
              </div>
            ))}
            <div style={{ fontFamily: F.mono, fontSize: 9, color: C.dim, marginTop: 4 }}>+3 MORE</div>
          </div>

          {/* Dashboard preview */}
          <div style={{ position: "relative", zIndex: 1 }}>
            <DashboardPreview />
          </div>
        </div>

      </div>
    </section>
  );
}

// ─── Trust bar ────────────────────────────────────────────────────────────────

function TrustBar() {
  const llms = ["ChatGPT", "Claude", "Gemini", "Perplexity", "Grok", "Mistral", "Llama"];
  return (
    <div style={{ borderTop: `1px solid ${C.border}`, borderBottom: `1px solid ${C.border}` }}>
      <div style={{ maxWidth: 1400, margin: "0 auto", padding: "20px 40px", display: "flex", alignItems: "center", gap: 28, flexWrap: "wrap" }}>
        <span style={{ fontFamily: F.mono, fontSize: 9, color: C.muted, letterSpacing: "0.2em", flexShrink: 0 }}>MONITORS</span>
        {llms.map((name) => (
          <span key={name} style={{ fontFamily: F.mono, fontSize: 12, color: C.dim, letterSpacing: "0.06em" }}>{name}</span>
        ))}
        <span style={{ fontFamily: F.mono, fontSize: 9, color: C.muted, letterSpacing: "0.12em", marginLeft: "auto" }}>DAILY AUTOMATED SCANS</span>
      </div>
    </div>
  );
}

// ─── Problem ──────────────────────────────────────────────────────────────────

function Problem() {
  const stats = [
    { val: "73%", label: "of consumers now use AI for product research before buying.", accent: C.cyan },
    { val: "4.2×", label: "higher conversion when your brand appears in position #1–3.", accent: C.lime },
    { val: "$0",   label: "spent by most brands measuring LLM visibility. Your edge.", accent: C.magenta },
  ];
  return (
    <section style={{ maxWidth: 1400, margin: "0 auto", padding: "100px 40px" }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 80, alignItems: "start" }}>
        <div>
          <div style={{ fontFamily: F.mono, fontSize: 10, color: C.cyan, letterSpacing: "0.2em", marginBottom: 20, display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ display: "inline-block", width: 20, height: 1, background: C.cyan }} />
            THE SHIFT
          </div>
          <h2 style={{
            fontFamily: F.display, fontSize: "clamp(28px, 3.5vw, 46px)",
            fontWeight: 900, textTransform: "uppercase", color: C.text,
            lineHeight: 0.95, letterSpacing: "-0.025em", marginBottom: 24,
          }}>
            SEO won&apos;t save you from AI&#8209;generated answers.
          </h2>
          <p style={{ fontFamily: F.sans, fontSize: 16, color: C.muted, lineHeight: 1.7 }}>
            When someone asks ChatGPT &ldquo;what&apos;s the best CRM for startups?&rdquo; — your PageRank doesn&apos;t matter.
            GEO is the new discipline. Almost no one is measuring it with precision yet.
          </p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
          {stats.map(({ val, label, accent }, i) => (
            <div key={val} className="glass-card" style={{
              border: `1px solid ${C.glassBorder}`,
              borderLeft: `3px solid ${accent}`,
              padding: "24px 28px",
              borderBottom: i < stats.length - 1 ? "none" : undefined,
            }}>
              <div style={{
                fontFamily: F.display, fontSize: 48, fontWeight: 900,
                color: accent, letterSpacing: "-0.05em", lineHeight: 1,
                marginBottom: 6, textShadow: `0 0 30px ${accent}50`,
              }}>
                {val}
              </div>
              <div style={{ fontFamily: F.sans, fontSize: 14, color: C.muted, lineHeight: 1.5 }}>{label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── How it works ─────────────────────────────────────────────────────────────

function HowItWorks() {
  const steps = [
    {
      n: "01", accent: C.cyan,
      title: "Add your brand and questions",
      body: "Enter your brand name, competitors, and the questions your customers ask. E.g. \"What is the best CRM for remote teams?\"",
    },
    {
      n: "02", accent: C.magenta,
      title: "We query 7 LLMs daily",
      body: "Twelveye fires your questions at ChatGPT, Claude, Gemini, Perplexity, Grok, Mistral, and Llama — every day. We parse each response for structured signals.",
    },
    {
      n: "03", accent: C.lime,
      title: "Get your visibility score",
      body: "A composite 0–100 score from mention rate (40%), sentiment (30%), position (20%), and share of voice (10%). Drilldown to any question × LLM.",
    },
  ];

  return (
    <section id="how-it-works" style={{ borderTop: `1px solid ${C.border}` }}>
      <div style={{ maxWidth: 1400, margin: "0 auto", padding: "100px 40px" }}>
        <div style={{ fontFamily: F.mono, fontSize: 10, color: C.cyan, letterSpacing: "0.2em", marginBottom: 20, display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ display: "inline-block", width: 20, height: 1, background: C.cyan }} />
          HOW IT WORKS
        </div>
        <h2 style={{
          fontFamily: F.display, fontSize: "clamp(28px, 4vw, 52px)",
          fontWeight: 900, textTransform: "uppercase", color: C.text,
          lineHeight: 0.95, letterSpacing: "-0.025em", marginBottom: 56,
        }}>
          Three steps to full LLM visibility.
        </h2>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1, background: C.border }}>
          {steps.map((s) => (
            <div key={s.n} className="glass-card feature-card" style={{
              border: `1px solid ${C.glassBorder}`,
              borderTop: `2px solid ${s.accent}`,
              padding: "36px 32px",
              transition: "background 200ms cubic-bezier(0.16,1,0.3,1)",
            }}>
              <div style={{ fontFamily: F.mono, fontSize: 10, color: s.accent, letterSpacing: "0.15em", marginBottom: 20 }}>
                STEP {s.n}
              </div>
              <h3 style={{
                fontFamily: F.display, fontSize: 22, fontWeight: 900,
                textTransform: "uppercase", color: C.text,
                letterSpacing: "-0.01em", marginBottom: 14, lineHeight: 1.1,
              }}>
                {s.title}
              </h3>
              <p style={{ fontFamily: F.sans, fontSize: 14, color: C.muted, lineHeight: 1.7 }}>
                {s.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Features bento ───────────────────────────────────────────────────────────

function Features() {
  const features = [
    { tag: "SCORING",     title: "Visibility Score 0–100",       accent: C.cyan,    body: "A single composite metric: mention rate, sentiment, position, and share of voice — one number you can track." },
    { tag: "COVERAGE",    title: "7 LLMs in one dashboard",      accent: C.cyan,    body: "ChatGPT, Claude, Gemini, Perplexity, Grok, Mistral, Llama — tracked in parallel. See where you're strong and where you're absent." },
    { tag: "GRANULARITY", title: "Per-question breakdown",       accent: C.magenta, body: "Drill into any question × LLM combination. The quote it used, your position, and the exact sentiment." },
    { tag: "COMPETITION", title: "Competitor share of voice",    accent: C.magenta, body: "Track how often competitors are mentioned. Know which LLMs prefer them — and why." },
    { tag: "AUTOMATION",  title: "Daily automated scans",        accent: C.lime,    body: "No manual triggering. Twelveye runs your full question set across all LLMs every day and updates your score." },
    { tag: "SIGNALS",     title: "Positive / neutral / negative",accent: C.lime,    body: "It's not enough to be mentioned. We parse each response for sentiment and extract the exact quote." },
  ];

  return (
    <section id="features" style={{ borderTop: `1px solid ${C.border}` }}>
      <div style={{ maxWidth: 1400, margin: "0 auto", padding: "100px 40px" }}>
        <div style={{ fontFamily: F.mono, fontSize: 10, color: C.cyan, letterSpacing: "0.2em", marginBottom: 20, display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ display: "inline-block", width: 20, height: 1, background: C.cyan }} />
          FEATURES
        </div>
        <h2 style={{
          fontFamily: F.display, fontSize: "clamp(28px, 4vw, 52px)",
          fontWeight: 900, textTransform: "uppercase", color: C.text,
          lineHeight: 0.95, letterSpacing: "-0.025em", marginBottom: 56,
        }}>
          Everything you need to own the LLM layer.
        </h2>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1, background: C.border }}>
          {features.map((f) => (
            <div key={f.tag} className="glass-card feature-card neon-border-cyan" style={{
              ...(f.accent === C.magenta ? { borderTopColor: C.magenta } : f.accent === C.lime ? { borderTopColor: C.lime } : {}),
              padding: "28px 28px 32px",
              transition: "background 200ms cubic-bezier(0.16,1,0.3,1)",
            }}>
              <div style={{ fontFamily: F.mono, fontSize: 9, color: f.accent, letterSpacing: "0.2em", marginBottom: 14 }}>
                {f.tag}
              </div>
              <h3 style={{
                fontFamily: F.display, fontSize: 18, fontWeight: 900,
                textTransform: "uppercase", color: C.text,
                letterSpacing: "-0.01em", marginBottom: 10,
              }}>
                {f.title}
              </h3>
              <p style={{ fontFamily: F.sans, fontSize: 13, color: C.muted, lineHeight: 1.7 }}>
                {f.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Sample Report ────────────────────────────────────────────────────────────

function SampleReport() {
  const questions = [
    {
      text: "What's the best CRM for remote sales teams?",
      responses: [
        { llm: "ChatGPT",    model: "gpt-4o",              mentioned: true,  sentiment: "POSITIVE", pos: "#2", quote: "Acme CRM stands out for remote teams with its async pipeline tools…" },
        { llm: "Claude",     model: "claude-sonnet-4-6",   mentioned: true,  sentiment: "POSITIVE", pos: "#1", quote: "Acme CRM is widely regarded as the top choice for distributed sales teams…" },
        { llm: "Gemini",     model: "gemini-2.5-flash",    mentioned: false, sentiment: null,       pos: null, quote: null },
        { llm: "Perplexity", model: "sonar-pro",           mentioned: true,  sentiment: "NEUTRAL",  pos: "#4", quote: "Acme CRM offers solid remote features, though some find pricing steep." },
      ],
    },
    {
      text: "Which CRM integrates best with Slack and Notion?",
      responses: [
        { llm: "ChatGPT",    model: "gpt-4o",            mentioned: true,  sentiment: "POSITIVE", pos: "#1", quote: "Acme CRM's native Slack and Notion integrations are best-in-class…" },
        { llm: "Claude",     model: "claude-sonnet-4-6", mentioned: false, sentiment: null,       pos: null, quote: null },
        { llm: "Gemini",     model: "gemini-2.5-flash",  mentioned: true,  sentiment: "NEUTRAL",  pos: "#3", quote: "Acme CRM has decent integrations but the setup can be complex." },
        { llm: "Perplexity", model: "sonar-pro",         mentioned: true,  sentiment: "POSITIVE", pos: "#2", quote: "For Slack + Notion users, Acme CRM is a natural fit." },
      ],
    },
  ];

  const sentColor = (s: string | null) =>
    s === "POSITIVE" ? C.lime : s === "NEGATIVE" ? "#E05252" : C.muted;

  return (
    <section id="sample-report" style={{ borderTop: `1px solid ${C.border}`, position: "relative", overflow: "hidden" }}>
      {/* Atmosphere */}
      <div aria-hidden="true" style={{
        position: "absolute", inset: 0, pointerEvents: "none",
        background: `radial-gradient(ellipse 70% 50% at 50% 50%, ${C.cyan}07 0%, transparent 70%)`,
      }} />

      <div style={{ maxWidth: 1400, margin: "0 auto", padding: "100px 40px", position: "relative" }}>
        <div style={{ fontFamily: F.mono, fontSize: 10, color: C.cyan, letterSpacing: "0.2em", marginBottom: 20, display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ display: "inline-block", width: 20, height: 1, background: C.cyan }} />
          SAMPLE REPORT
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 48, alignItems: "start", marginBottom: 48 }}>
          <div>
            <h2 style={{
              fontFamily: F.display, fontSize: "clamp(28px, 4vw, 52px)",
              fontWeight: 900, textTransform: "uppercase", color: C.text,
              lineHeight: 0.95, letterSpacing: "-0.025em", marginBottom: 20,
            }}>
              See exactly what<br />
              <span style={{ color: C.cyan, textShadow: `0 0 40px ${C.cyan}60` }}>you&apos;ll receive.</span>
            </h2>
            <p style={{ fontFamily: F.sans, fontSize: 15, color: C.muted, lineHeight: 1.7, maxWidth: 420 }}>
              Every run produces a structured breakdown — per question, per LLM. You see the exact quote used,
              sentiment, and where you ranked in the recommendation order.
            </p>
          </div>
          {/* Aggregate metrics */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1, background: C.border, border: `1px solid ${C.border}` }}>
            {[
              { label: "VISIBILITY SCORE", value: "71",    color: C.lime    },
              { label: "MENTION RATE",     value: "62.5%", color: C.cyan    },
              { label: "SENTIMENT SCORE",  value: "84",    color: C.lime    },
              { label: "SHARE OF VOICE",   value: "28%",   color: C.magenta },
            ].map((m, i) => (
              <div key={m.label} className="glass-card" style={{
                padding: "18px 20px",
                borderRight: i % 2 === 0 ? `1px solid ${C.border}` : undefined,
                borderBottom: i < 2 ? `1px solid ${C.border}` : undefined,
              }}>
                <div style={{ fontFamily: F.mono, fontSize: 9, color: C.muted, letterSpacing: "0.15em", marginBottom: 8 }}>{m.label}</div>
                <div style={{ fontFamily: F.mono, fontSize: 28, fontWeight: 700, color: m.color, letterSpacing: "-0.02em", lineHeight: 1, textShadow: `0 0 20px ${m.color}50` }}>{m.value}</div>
                <div style={{ fontFamily: F.mono, fontSize: 9, color: C.dim, marginTop: 6, letterSpacing: "0.1em" }}>ACME CRM · 4 LLMS · 5 QUESTIONS</div>
              </div>
            ))}
          </div>
        </div>

        {/* Question breakdown */}
        <div style={{ border: `1px solid ${C.border}`, background: C.panel, fontFamily: F.mono }}>
          {/* Window chrome */}
          <div style={{ height: 36, borderBottom: `1px solid ${C.border}`, display: "flex", alignItems: "center", padding: "0 14px", gap: 6 }}>
            <div style={{ width: 7, height: 7, borderRadius: "50%", background: C.dim }} />
            <div style={{ width: 7, height: 7, borderRadius: "50%", background: C.dim }} />
            <div style={{ width: 7, height: 7, borderRadius: "50%", background: C.dim }} />
            <span style={{ fontSize: 10, color: C.muted, letterSpacing: "0.1em", marginLeft: 8 }}>
              TWELVEYE / ACME CRM / OVERVIEW · LATEST RUN
            </span>
            <span style={{ marginLeft: "auto", fontSize: 9, color: C.cyan, letterSpacing: "0.1em", display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ display: "inline-block", width: 5, height: 5, borderRadius: "50%", background: C.cyan, boxShadow: `0 0 8px ${C.cyan}` }} />
              COMPLETED · TODAY 06:00 UTC
            </span>
          </div>

          {questions.map((q, qi) => (
            <div key={qi} style={{ borderBottom: qi < questions.length - 1 ? `1px solid ${C.border}` : undefined }}>
              {/* Question header */}
              <div style={{
                padding: "10px 16px", background: C.base,
                borderBottom: `1px solid ${C.border}`,
                display: "flex", alignItems: "center", gap: 12,
              }}>
                <span style={{ fontSize: 10, color: C.muted, letterSpacing: "0.1em", flexShrink: 0 }}>Q{qi + 1}</span>
                <span style={{ fontSize: 13, color: C.text, fontFamily: F.sans, fontWeight: 500 }}>{q.text}</span>
              </div>

              {/* LLM rows */}
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    {["PROVIDER", "MODEL", "MENTIONED", "SENTIMENT", "POSITION", "QUOTE"].map((h) => (
                      <th key={h} style={{
                        fontFamily: F.mono, fontSize: 9, color: C.muted, letterSpacing: "0.12em",
                        padding: "7px 14px", textAlign: "left", fontWeight: 400,
                        borderBottom: `1px solid ${C.border}`, background: C.base,
                      }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {q.responses.map((r, ri) => {
                    const accent = r.mentioned ? C.cyan : C.dim;
                    return (
                      <tr key={r.llm} className="data-row" style={{
                        borderBottom: ri < q.responses.length - 1 ? `1px solid ${C.border}` : undefined,
                        transition: "background 150ms",
                      }}>
                        <td style={{ padding: "9px 14px", fontSize: 13, color: C.text, fontWeight: 500, borderLeft: `3px solid ${accent}` }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <span style={{ width: 6, height: 6, borderRadius: "50%", background: accent, display: "inline-block", flexShrink: 0 }} />
                            {r.llm}
                          </div>
                        </td>
                        <td style={{ padding: "9px 14px", fontSize: 10, color: C.muted, fontFamily: F.mono }}>{r.model}</td>
                        <td style={{ padding: "9px 14px" }}>
                          <span style={{
                            fontSize: 9, letterSpacing: "0.08em", padding: "2px 6px",
                            border: `1px solid ${r.mentioned ? C.cyan : C.dim}`,
                            color: r.mentioned ? C.cyan : C.muted,
                          }}>
                            {r.mentioned ? "YES" : "NO"}
                          </span>
                        </td>
                        <td style={{ padding: "9px 14px" }}>
                          {r.sentiment
                            ? <span style={{ fontSize: 10, color: sentColor(r.sentiment), border: `1px solid ${sentColor(r.sentiment)}`, padding: "2px 6px", letterSpacing: "0.08em" }}>{r.sentiment}</span>
                            : <span style={{ fontSize: 10, color: C.dim }}>—</span>
                          }
                        </td>
                        <td style={{ padding: "9px 14px", fontSize: 12, fontWeight: 700, color: r.pos ? C.lime : C.dim }}>
                          {r.pos ?? "—"}
                        </td>
                        <td style={{ padding: "9px 14px", fontSize: 11, fontStyle: "italic", color: r.quote ? C.muted : C.dim, maxWidth: 340, fontFamily: F.sans }}>
                          {r.quote ? `"${r.quote.substring(0, 72)}…"` : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}

          {/* Footer hint */}
          <div style={{ borderTop: `1px solid ${C.border}`, padding: "8px 16px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 9, color: C.muted, letterSpacing: "0.1em" }}>5 QUESTIONS · 4 LLMS · 20 RESPONSES TOTAL</span>
            <span style={{ fontSize: 9, color: C.cyan, letterSpacing: "0.1em" }}>EXPORT PDF →</span>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Score breakdown ──────────────────────────────────────────────────────────

function ScoreBreakdown() {
  const components = [
    { label: "MENTION RATE",   weight: 40, accent: C.cyan,    desc: "Was your brand named in the response?" },
    { label: "SENTIMENT",      weight: 30, accent: C.lime,    desc: "Was the mention positive, neutral, or negative?" },
    { label: "POSITION",       weight: 20, accent: C.magenta, desc: "Where did you appear in the recommendation order?" },
    { label: "SHARE OF VOICE", weight: 10, accent: C.cyan,    desc: "Your fraction of all brand mentions vs. competitors." },
  ];

  return (
    <section style={{ borderTop: `1px solid ${C.border}`, position: "relative", overflow: "hidden" }}>
      {/* Atmosphere */}
      <div aria-hidden="true" style={{
        position: "absolute", inset: 0, pointerEvents: "none",
        background: `radial-gradient(ellipse 50% 60% at 70% 50%, ${C.magenta}08 0%, transparent 70%)`,
      }} />
      <div style={{ maxWidth: 1400, margin: "0 auto", padding: "100px 40px", position: "relative" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 80, alignItems: "center" }}>
          <div>
            <div style={{ fontFamily: F.mono, fontSize: 10, color: C.cyan, letterSpacing: "0.2em", marginBottom: 20, display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ display: "inline-block", width: 20, height: 1, background: C.cyan }} />
              THE SCORE
            </div>
            <h2 style={{
              fontFamily: F.display, fontSize: "clamp(28px, 4vw, 56px)",
              fontWeight: 900, textTransform: "uppercase", color: C.text,
              lineHeight: 0.9, letterSpacing: "-0.025em", marginBottom: 24,
            }}>
              One<br />
              <span style={{ color: C.cyan, textShadow: `0 0 40px ${C.cyan}60` }}>Number.</span><br />
              Four<br />Signals.
            </h2>
            <p style={{ fontFamily: F.sans, fontSize: 15, color: C.muted, lineHeight: 1.7 }}>
              The Twelveye Visibility Score is a 0–100 composite. Each component is calculated per question,
              then averaged across all LLMs you track.
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
            {components.map((comp, i) => (
              <div key={comp.label} className="glass-card" style={{
                border: `1px solid ${C.glassBorder}`,
                borderBottom: i < components.length - 1 ? "none" : undefined,
                padding: "20px 24px",
                display: "flex", alignItems: "center", gap: 24,
                borderLeft: `3px solid ${comp.accent}`,
              }}>
                <div style={{ fontFamily: F.display, fontSize: 32, fontWeight: 900, color: comp.accent, width: 64, flexShrink: 0, letterSpacing: "-0.04em", textShadow: `0 0 20px ${comp.accent}50` }}>
                  {comp.weight}<span style={{ fontSize: 14, opacity: 0.7 }}>%</span>
                </div>
                <div>
                  <div style={{ fontFamily: F.mono, fontSize: 9, color: comp.accent, letterSpacing: "0.15em", marginBottom: 4 }}>{comp.label}</div>
                  <div style={{ fontFamily: F.sans, fontSize: 13, color: C.muted, lineHeight: 1.5 }}>{comp.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ─── Pricing ──────────────────────────────────────────────────────────────────

function Pricing() {
  const plans = [
    {
      name: "Starter", price: "$49", tag: null,
      questions: "25 questions", brands: "1 brand", llms: "4 LLMs",
      accent: C.dim,
      extras: ["Daily automated scans", "Visibility score 0–100", "Per-question breakdown", "Weekly email report"],
      featured: false,
    },
    {
      name: "Pro", price: "$99", tag: "MOST POPULAR",
      questions: "100 questions", brands: "3 brands", llms: "7 LLMs",
      accent: C.cyan,
      extras: ["Everything in Starter", "Competitor share of voice", "Sentiment + position", "API access (beta)", "Priority support"],
      featured: true,
    },
    {
      name: "Agency", price: "$199", tag: null,
      questions: "500 questions", brands: "10 brands", llms: "7 LLMs",
      accent: C.magenta,
      extras: ["Everything in Pro", "White-label reports", "Custom question discovery", "Dedicated onboarding", "SLA support"],
      featured: false,
    },
  ];

  return (
    <section id="pricing" style={{ borderTop: `1px solid ${C.border}` }}>
      <div style={{ maxWidth: 1400, margin: "0 auto", padding: "100px 40px" }}>
        <div style={{ fontFamily: F.mono, fontSize: 10, color: C.cyan, letterSpacing: "0.2em", marginBottom: 20, display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ display: "inline-block", width: 20, height: 1, background: C.cyan }} />
          PRICING
        </div>
        <h2 style={{
          fontFamily: F.display, fontSize: "clamp(28px, 4vw, 52px)",
          fontWeight: 900, textTransform: "uppercase", color: C.text,
          lineHeight: 0.95, letterSpacing: "-0.025em", marginBottom: 12,
        }}>
          Flat rate. Zero surprises.
        </h2>
        <p style={{ fontFamily: F.sans, fontSize: 16, color: C.muted, marginBottom: 56 }}>
          LLM API costs included. Cancel any time.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1, background: C.border }}>
          {plans.map((plan) => (
            <div key={plan.name} className="glass-card" style={{
              background: plan.featured ? `rgba(0,242,255,0.04)` : C.glass,
              backdropFilter: "blur(12px)",
              border: plan.featured ? `1px solid ${C.cyan}40` : `1px solid ${C.glassBorder}`,
              borderTop: `2px solid ${plan.accent === C.dim ? C.border : plan.accent}`,
              padding: "32px",
              position: "relative",
            }}>
              {plan.tag && (
                <div style={{ fontFamily: F.mono, fontSize: 9, color: C.cyan, letterSpacing: "0.15em", marginBottom: 14 }}>
                  {plan.tag}
                </div>
              )}
              <div style={{ fontFamily: F.sans, fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 8 }}>{plan.name}</div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 3, marginBottom: 24 }}>
                <span style={{
                  fontFamily: F.display, fontSize: 44, fontWeight: 900,
                  color: plan.featured ? C.cyan : C.text,
                  letterSpacing: "-0.04em", lineHeight: 1,
                  textShadow: plan.featured ? `0 0 30px ${C.cyan}60` : undefined,
                }}>
                  {plan.price}
                </span>
                <span style={{ fontFamily: F.mono, fontSize: 11, color: C.muted }}>/mo</span>
              </div>

              <div style={{ borderTop: `1px solid ${plan.featured ? `${C.cyan}20` : C.border}`, borderBottom: `1px solid ${plan.featured ? `${C.cyan}20` : C.border}`, padding: "12px 0", marginBottom: 20 }}>
                {[plan.questions, plan.brands, plan.llms].map((item) => (
                  <div key={item} style={{ fontFamily: F.mono, fontSize: 11, color: plan.featured ? C.text : C.muted, padding: "3px 0", letterSpacing: "0.04em" }}>
                    {item}
                  </div>
                ))}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 28 }}>
                {plan.extras.map((extra) => (
                  <div key={extra} style={{ display: "flex", gap: 10 }}>
                    <span style={{ fontFamily: F.mono, fontSize: 10, color: plan.accent === C.dim ? C.dim : plan.accent, marginTop: 1, flexShrink: 0 }}>—</span>
                    <span style={{ fontFamily: F.sans, fontSize: 13, color: C.muted, lineHeight: 1.5 }}>{extra}</span>
                  </div>
                ))}
              </div>

              <Link href="/login" style={{
                display: "block", textAlign: "center", padding: "10px",
                fontFamily: F.mono, fontSize: 12, fontWeight: 700, letterSpacing: "0.06em",
                textDecoration: "none",
                background: plan.featured ? C.cyan : "transparent",
                color: plan.featured ? "#000" : C.muted,
                border: plan.featured ? `none` : `1px solid ${C.border}`,
                transition: "all 150ms ease",
                boxShadow: plan.featured ? `0 0 20px ${C.cyan}40` : undefined,
              }}>
                TRY IT NOW →
              </Link>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 24, fontFamily: F.mono, fontSize: 10, color: C.muted, letterSpacing: "0.08em", textAlign: "center" }}>
          7-DAY FREE TRIAL · NO CREDIT CARD REQUIRED
        </div>
      </div>
    </section>
  );
}

// ─── Final CTA ────────────────────────────────────────────────────────────────

function FinalCTA() {
  return (
    <section id="waitlist" style={{ borderTop: `1px solid ${C.border}`, position: "relative", overflow: "hidden" }}>
      <div aria-hidden="true" style={{
        position: "absolute", inset: 0, pointerEvents: "none",
        background: `radial-gradient(ellipse 60% 80% at 50% 100%, ${C.cyan}0A 0%, transparent 70%)`,
        backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.03) 1px, transparent 1px)",
        backgroundSize: "40px 40px",
      }} />
      <div style={{ maxWidth: 1400, margin: "0 auto", padding: "120px 40px", textAlign: "center", position: "relative" }}>
        <div style={{ fontFamily: F.mono, fontSize: 10, color: C.cyan, letterSpacing: "0.2em", marginBottom: 24, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
          <span style={{ display: "inline-block", width: 20, height: 1, background: C.cyan }} />
          GET STARTED
          <span style={{ display: "inline-block", width: 20, height: 1, background: C.cyan }} />
        </div>
        <h2 style={{
          fontFamily: F.display, fontSize: "clamp(36px, 5.5vw, 68px)",
          fontWeight: 900, textTransform: "uppercase", color: C.text,
          lineHeight: 0.9, letterSpacing: "-0.03em",
          marginBottom: 24, maxWidth: 700, margin: "0 auto 24px",
        }}>
          Your brand is being discussed by LLMs{" "}
          <span style={{ color: C.cyan, textShadow: `0 0 40px ${C.cyan}60` }}>right now.</span>
        </h2>
        <p style={{ fontFamily: F.sans, fontSize: 17, color: C.muted, marginBottom: 44 }}>
          Find out what they&apos;re saying — and start improving it.
        </p>
        <Link href="/login" style={{
          display: "inline-block", background: C.text, color: "#000",
          padding: "14px 36px", fontFamily: F.mono, fontSize: 13,
          fontWeight: 700, letterSpacing: "0.08em", textDecoration: "none",
          transition: "opacity 150ms ease",
        }}>
          TRY IT NOW →
        </Link>
        <div style={{ marginTop: 20, fontFamily: F.mono, fontSize: 9, color: C.dim, letterSpacing: "0.15em" }}>
          7-DAY FREE TRIAL · NO CREDIT CARD REQUIRED
        </div>
      </div>
    </section>
  );
}

// ─── Footer ───────────────────────────────────────────────────────────────────

function Footer() {
  return (
    <footer style={{ borderTop: `1px solid ${C.border}` }}>
      <div style={{ maxWidth: 1400, margin: "0 auto", padding: "28px 40px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 8, height: 8, background: C.cyan, boxShadow: `0 0 8px ${C.cyan}` }} />
          <span style={{ fontFamily: F.mono, fontSize: 11, color: C.muted, letterSpacing: "0.08em" }}>TWELVEYE</span>
        </div>
        <div style={{ fontFamily: F.mono, fontSize: 9, color: C.dim, letterSpacing: "0.08em" }}>
          © {new Date().getFullYear()} TWELVEYE — GEO VISIBILITY PLATFORM
        </div>
        <div style={{ display: "flex", gap: 24 }}>
          {["Privacy", "Terms", "Docs"].map(item => (
            <a key={item} href="#" style={{ fontFamily: F.mono, fontSize: 9, color: C.dim, textDecoration: "none", letterSpacing: "0.08em" }}>
              {item.toUpperCase()}
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  return (
    <>
      <GlobalStyles />
      <div style={{ background: C.base, color: C.text, fontFamily: F.sans, minHeight: "100vh" }}>
        <Scanline />
        <Nav />
        <Hero />
        <TrustBar />
        <Problem />
        <HowItWorks />
        <Features />
        <SampleReport />
        <ScoreBreakdown />
        <Pricing />
        <FinalCTA />
        <Footer />
      </div>
    </>
  );
}
