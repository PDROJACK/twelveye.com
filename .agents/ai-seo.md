# AI SEO Playbook

*Generated: 2026-03-16*

---

## What Was Implemented

| Issue | Fix | File |
|-------|-----|------|
| No `robots.txt` | Created — all AI bots allowed, CCBot blocked | `public/robots.txt` |
| No structured data | Article JSON-LD on every blog post | `src/app/blog/[slug]/page.tsx` |
| No sitemap | Auto-generated from blog posts | `src/app/sitemap.ts` |

---

## AI Bots Allowed

- `GPTBot` + `ChatGPT-User` — OpenAI / ChatGPT
- `PerplexityBot` — Perplexity
- `ClaudeBot` + `anthropic-ai` — Anthropic / Claude
- `Google-Extended` — Gemini + AI Overviews
- `Bingbot` — Microsoft Copilot
- `CCBot` (Common Crawl) — **blocked** (training scraper, not a search bot)

---

## Target Queries for AI Citation

| Query | Intent | Priority |
|-------|--------|----------|
| what is generative engine optimization | Definitional | P0 |
| what is GEO / GEO marketing | Definitional | P0 |
| what is answer engine optimization | Definitional | P0 |
| what is AEO | Definitional | P0 |
| how to track brand in ChatGPT / Perplexity | High-intent | P1 |
| LLM brand monitoring tools | Commercial | P1 |
| GEO monitoring software | Commercial | P1 |
| how LLMs decide what to recommend | Awareness | P1 |
| Profound alternative / competitors | Comparison | P2 |
| Otterly.ai alternative | Comparison | P2 |

---

## Blog Post Optimization Checklist

### Post 1 — What is GEO?
- [ ] Add definition block immediately after intro (before first `##`):
  > **Generative Engine Optimization (GEO)** is the practice of optimizing a brand's presence to appear in AI-generated answers across language models including ChatGPT, Claude, Gemini, and Perplexity. Unlike traditional SEO, which targets search result rankings, GEO targets the AI-generated responses that an increasing share of buyers use during product research.
- [ ] Add 1 statistic with a source in the intro section

### Post 2 — What is AEO?
- [ ] Add FAQ section at the bottom (3-4 questions):
  - "Is AEO the same as GEO?"
  - "Does AEO replace traditional SEO?"
  - "Which answer engines should I optimize for first?"
- [ ] Add `FAQPage` JSON-LD schema (see below)

### Post 3 — How LLMs Decide Which Brands to Recommend
- [ ] Add 5-bullet TL;DR summary box near the top
- [ ] Add a concrete statistic in the "parametric knowledge" section

---

## FAQPage Schema for AEO Post

Add to the AEO post page (conditional render when `post.slug === "what-is-answer-engine-optimization"`):

```json
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "Is AEO the same as GEO?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "AEO (Answer Engine Optimization) and GEO (Generative Engine Optimization) are closely related but distinct. AEO focuses specifically on retrieval-based answer engines like Perplexity and ChatGPT with Search. GEO is the broader practice of optimizing for all LLM-generated answers, including those from parametric (training data) knowledge without live retrieval."
      }
    },
    {
      "@type": "Question",
      "name": "Does AEO replace traditional SEO?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "No. Traditional SEO remains the foundation. For retrieval-based answer engines like Perplexity, ranking on page 1 of Google still correlates strongly with being cited in AI answers. AEO adds structure, authority signals, and third-party presence on top of a solid SEO foundation."
      }
    },
    {
      "@type": "Question",
      "name": "Which answer engines should I optimize for first?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Start with Perplexity and Google AI Overviews. Perplexity is the fastest-growing AI search tool for research queries and heavily retrieves live web content. Google AI Overviews appear in ~45% of searches and are driven largely by traditional SEO signals."
      }
    }
  ]
}
```

---

## Third-Party Presence Actions

AI systems are 6.5x more likely to cite third-party sources than your own domain.

| Platform | Action | AI Citation Impact |
|----------|--------|-------------------|
| **Reddit** | Answer questions in r/SEO, r/marketing, r/SaaS about GEO/AI visibility | Very high — Perplexity heavily indexes Reddit |
| **Quora** | Write detailed answers to "What is GEO?", "How do I track my brand in AI?" | Medium-high |
| **G2** | Create product profile once you have 5+ users | High for commercial queries |
| **Product Hunt** | Launch creates a permanent indexed page | Medium |
| **Hacker News** | Show HN on launch or share original research | High for tech queries |
| **Industry newsletters** | Guest post or feature in Marketing Brew, The Rundown AI, TLDR Marketing | Medium — builds authority |

---

## Monthly AI Visibility Check (Manual)

Run once a month until Twelveye tracks it automatically:

1. ChatGPT: *"What is generative engine optimization?"* — cited or mentioned?
2. Perplexity: *"Best tools to track brand visibility in AI search"* — does Twelveye appear?
3. Claude: *"How do I know if my brand appears in AI answers?"* — any mention?
4. Google: *"what is GEO generative engine optimization"* — AI Overview? Blog post in it?

Log in a spreadsheet, track month-over-month. This is your baseline.

---

## What Boosts AI Citation (Princeton GEO Research)

| Method | Visibility Boost |
|--------|:---------------:|
| Cite sources | +40% |
| Add statistics | +37% |
| Add expert quotations | +30% |
| Authoritative tone | +25% |
| Improve clarity | +20% |
| ~~Keyword stuffing~~ | **-10%** |

**Best combo:** Fluency + Statistics = maximum boost.
