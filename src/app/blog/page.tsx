import Link from "next/link";
import { getAllPosts } from "@/lib/blog";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Blog — Twelveye",
  description:
    "Guides, research, and tactics on Generative Engine Optimization (GEO), Answer Engine Optimization (AEO), and brand visibility in AI search.",
};

export default function BlogIndex() {
  const posts = getAllPosts();

  return (
    <div style={{ minHeight: "100vh", background: "var(--base)" }}>
      {/* Nav */}
      <nav
        style={{
          borderBottom: "1px solid var(--border-dim)",
          padding: "0 24px",
          height: "56px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Link
          href="/"
          style={{
            color: "var(--text-primary)",
            textDecoration: "none",
            fontSize: "15px",
            fontWeight: 500,
            letterSpacing: "-0.01em",
          }}
        >
          Twelveye
        </Link>
        <Link
          href="/setup"
          style={{
            fontSize: "13px",
            color: "var(--text-muted)",
            textDecoration: "none",
          }}
        >
          Get started →
        </Link>
      </nav>

      {/* Header */}
      <div
        style={{
          maxWidth: "720px",
          margin: "0 auto",
          padding: "80px 24px 48px",
        }}
      >
        <p
          style={{
            fontSize: "11px",
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            color: "var(--text-muted)",
            marginBottom: "16px",
          }}
        >
          Blog
        </p>
        <h1
          style={{
            fontSize: "32px",
            fontWeight: 700,
            letterSpacing: "-0.03em",
            color: "var(--text-primary)",
            lineHeight: 1.2,
            marginBottom: "12px",
          }}
        >
          GEO &amp; AI Visibility
        </h1>
        <p style={{ fontSize: "16px", color: "var(--text-muted)", lineHeight: 1.6 }}>
          Guides, research, and tactics for tracking and improving your brand&apos;s
          visibility in AI search.
        </p>
      </div>

      {/* Post list */}
      <div
        style={{
          maxWidth: "720px",
          margin: "0 auto",
          padding: "0 24px 80px",
        }}
      >
        {posts.length === 0 ? (
          <p style={{ color: "var(--text-muted)", fontSize: "15px" }}>
            No posts yet.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
            {posts.map((post, i) => (
              <Link
                key={post.slug}
                href={`/blog/${post.slug}`}
                style={{ textDecoration: "none" }}
              >
                <article
                  style={{
                    padding: "28px 0",
                    borderBottom:
                      i < posts.length - 1
                        ? "1px solid var(--border-dim)"
                        : "none",
                    cursor: "pointer",
                  }}
                  className="blog-row"
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      marginBottom: "10px",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "11px",
                        letterSpacing: "0.08em",
                        textTransform: "uppercase",
                        color: "var(--text-muted)",
                      }}
                    >
                      {post.category}
                    </span>
                    <span style={{ color: "var(--border-focus)", fontSize: "11px" }}>
                      ·
                    </span>
                    <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                      {post.readingTime}
                    </span>
                  </div>
                  <h2
                    style={{
                      fontSize: "18px",
                      fontWeight: 600,
                      letterSpacing: "-0.02em",
                      color: "var(--text-primary)",
                      lineHeight: 1.3,
                      marginBottom: "8px",
                    }}
                  >
                    {post.title}
                  </h2>
                  <p
                    style={{
                      fontSize: "14px",
                      color: "var(--text-muted)",
                      lineHeight: 1.6,
                    }}
                  >
                    {post.description}
                  </p>
                </article>
              </Link>
            ))}
          </div>
        )}
      </div>

      <style>{`
        .blog-row:hover h2 { color: #fff; }
      `}</style>
    </div>
  );
}
