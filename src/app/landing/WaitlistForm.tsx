'use client';

import { useState } from "react";

const C = {
  base:        "#050505",
  border:      "#1C1C1C",
  glassBorder: "rgba(255,255,255,0.08)",
  text:        "#F0F0F0",
  muted:       "#666666",
  cyan:        "#00f2ff",
  lime:        "#adff00",
};

const F = {
  mono: "'JetBrains Mono', monospace",
  sans: "'Satoshi', sans-serif",
};

export function WaitlistForm({ style }: { style?: React.CSSProperties }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("loading");
    try {
      console.log("Waitlist: submitting", email);
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      console.log("Waitlist: response status", res.status);
      const data = await res.json();
      console.log("Waitlist: response data", data);
      if (res.ok) {
        setStatus("success");
        setMessage(data.message === "Already on the list" ? "You're already on the list!" : "You're in! We'll be in touch.");
        setEmail("");
      } else {
        setStatus("error");
        setMessage(data.error || "Something went wrong");
      }
    } catch (err) {
      console.error("Waitlist: fetch error", err);
      setStatus("error");
      setMessage("Something went wrong");
    }
  };

  if (status === "success") {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 10, ...style }}>
        <div style={{ width: 8, height: 8, background: C.lime, borderRadius: "50%", boxShadow: `0 0 10px ${C.lime}` }} />
        <span style={{ fontFamily: F.mono, fontSize: 12, color: C.lime, letterSpacing: "0.08em" }}>
          {message.toUpperCase()}
        </span>
      </div>
    );
  }

  return (
    <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 8, ...style }}>
      <div style={{ display: "flex", gap: 0 }}>
        <input
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="you@company.com"
          required
          disabled={status === "loading"}
          style={{
            flex: 1,
            background: "rgba(255,255,255,0.03)",
            border: `1px solid ${C.border}`,
            borderRight: "none",
            color: C.text,
            fontFamily: F.mono,
            fontSize: 12,
            letterSpacing: "0.04em",
            padding: "12px 16px",
            outline: "none",
          }}
        />
        <button
          type="submit"
          disabled={status === "loading"}
          style={{
            background: C.text,
            color: "#000",
            border: "none",
            padding: "12px 24px",
            fontFamily: F.mono,
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: "0.08em",
            cursor: status === "loading" ? "not-allowed" : "pointer",
            opacity: status === "loading" ? 0.7 : 1,
            whiteSpace: "nowrap",
            transition: "opacity 150ms ease",
          }}
        >
          {status === "loading" ? "..." : "JOIN WAITLIST"}
        </button>
      </div>
      {status === "error" && (
        <span style={{ fontFamily: F.mono, fontSize: 10, color: "#ff4d4d", letterSpacing: "0.06em" }}>
          {message.toUpperCase()}
        </span>
      )}
    </form>
  );
}
