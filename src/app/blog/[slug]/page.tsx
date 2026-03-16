import { notFound } from "next/navigation";
import Link from "next/link";
import { MDXRemote } from "next-mdx-remote/rsc";
import { getAllPosts, getPost } from "@/lib/blog";
import type { Metadata } from "next";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return {};
  return {
    title: `${post.title} — Twelveye`,
    description: post.description,
  };
}

export default async function BlogPost({ params }: Props) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    dateModified: post.date,
    author: {
      "@type": "Organization",
      name: "Twelveye",
      url: "https://twelveye.com",
    },
    publisher: {
      "@type": "Organization",
      name: "Twelveye",
      url: "https://twelveye.com",
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `https://twelveye.com/blog/${slug}`,
    },
  };

  return (
    <div style={{ minHeight: "100vh", background: "var(--base)" }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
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

      {/* Article */}
      <article
        style={{
          maxWidth: "680px",
          margin: "0 auto",
          padding: "64px 24px 96px",
        }}
      >
        {/* Back */}
        <Link
          href="/blog"
          style={{
            fontSize: "13px",
            color: "var(--text-muted)",
            textDecoration: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            marginBottom: "40px",
          }}
        >
          ← Blog
        </Link>

        {/* Meta */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            marginBottom: "20px",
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
          <span style={{ color: "var(--border-focus)", fontSize: "11px" }}>·</span>
          <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
            {post.readingTime}
          </span>
        </div>

        {/* Title */}
        <h1
          style={{
            fontSize: "36px",
            fontWeight: 700,
            letterSpacing: "-0.03em",
            color: "var(--text-primary)",
            lineHeight: 1.2,
            marginBottom: "16px",
          }}
        >
          {post.title}
        </h1>
        <p
          style={{
            fontSize: "18px",
            color: "var(--text-muted)",
            lineHeight: 1.6,
            marginBottom: "48px",
            borderBottom: "1px solid var(--border-dim)",
            paddingBottom: "40px",
          }}
        >
          {post.description}
        </p>

        {/* Body */}
        <div className="prose">
          <MDXRemote source={post.content} />
        </div>

        {/* CTA */}
        <div
          style={{
            marginTop: "64px",
            padding: "32px",
            border: "1px solid var(--border-dim)",
            background: "var(--panel)",
          }}
        >
          <p
            style={{
              fontSize: "13px",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "var(--text-muted)",
              marginBottom: "12px",
            }}
          >
            Twelveye
          </p>
          <h3
            style={{
              fontSize: "20px",
              fontWeight: 600,
              letterSpacing: "-0.02em",
              color: "var(--text-primary)",
              marginBottom: "10px",
            }}
          >
            Track your brand&apos;s visibility across every major AI
          </h3>
          <p
            style={{
              fontSize: "14px",
              color: "var(--text-muted)",
              lineHeight: 1.6,
              marginBottom: "20px",
            }}
          >
            Monitor ChatGPT, Claude, Gemini, Perplexity, and more. See where
            you rank, track competitors, and catch changes before they affect
            your business.
          </p>
          <Link
            href="/setup"
            style={{
              display: "inline-block",
              background: "var(--accent-bg)",
              color: "var(--accent-text)",
              padding: "10px 20px",
              fontSize: "14px",
              fontWeight: 600,
              textDecoration: "none",
              letterSpacing: "-0.01em",
            }}
          >
            Start monitoring free →
          </Link>
        </div>
      </article>

      <style>{`
        .prose {
          color: #c8c8c8;
          font-size: 16px;
          line-height: 1.75;
        }
        .prose h2 {
          font-size: 22px;
          font-weight: 600;
          letter-spacing: -0.02em;
          color: #f0f0f0;
          margin: 48px 0 16px;
          line-height: 1.3;
        }
        .prose h3 {
          font-size: 17px;
          font-weight: 600;
          letter-spacing: -0.01em;
          color: #e0e0e0;
          margin: 32px 0 12px;
        }
        .prose p {
          margin-bottom: 20px;
        }
        .prose ul, .prose ol {
          padding-left: 24px;
          margin-bottom: 20px;
        }
        .prose li {
          margin-bottom: 8px;
        }
        .prose strong {
          color: #f0f0f0;
          font-weight: 600;
        }
        .prose a {
          color: #f0f0f0;
          text-decoration: underline;
          text-underline-offset: 3px;
        }
        .prose a:hover {
          color: #fff;
        }
        .prose blockquote {
          border-left: 3px solid #333;
          padding-left: 20px;
          color: #888;
          margin: 24px 0;
          font-style: italic;
        }
        .prose code {
          font-family: var(--font-jetbrains-mono), monospace;
          font-size: 13px;
          background: #141414;
          padding: 2px 6px;
          border: 1px solid #1c1c1c;
        }
        .prose hr {
          border: none;
          border-top: 1px solid #1c1c1c;
          margin: 40px 0;
        }
        .prose table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 24px;
          font-size: 14px;
        }
        .prose th {
          text-align: left;
          color: #f0f0f0;
          font-weight: 600;
          padding: 10px 12px;
          border-bottom: 1px solid #333;
        }
        .prose td {
          padding: 10px 12px;
          border-bottom: 1px solid #1c1c1c;
          color: #c8c8c8;
        }
      `}</style>
    </div>
  );
}
