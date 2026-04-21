# Twelveye

**AI Visibility Intelligence** — track how ChatGPT, Claude, Gemini, and other LLMs respond when your customers ask questions about your brand.

Twelveye runs your question library across multiple LLMs daily and scores your brand on mention rate, sentiment, position, and share of voice — giving you a single 0–100 visibility score you can track over time.

---

## Features

- **Multi-LLM tracking** — ChatGPT (Azure OpenAI), Claude, Gemini, Perplexity, extensible
- **Visibility Score 0–100** — composite of mention rate (40%), sentiment (30%), position (20%), share of voice (10%)
- **Per-question × per-LLM breakdown** — exact quote, sentiment, position rank
- **Competitor share of voice** — see who's mentioned alongside you
- **Shareable reports** — public read-only link for any run, no login required
- **PDF export** — print-optimised report layout
- **Waitlist** — built-in email capture with Supabase storage
- **Google + email auth** — via Supabase Auth

---

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router) |
| Database + Auth | Supabase (Postgres + RLS) |
| LLMs | Azure OpenAI, Anthropic, Google Gemini, Perplexity |
| Deployment | Vercel (recommended) |
| Analytics | Vercel Analytics |

---

## Self-hosting

### Prerequisites

- Node.js 18+
- A [Supabase](https://supabase.com) project (free tier works)
- API keys for the LLMs you want to enable

### 1. Clone and install

```bash
git clone https://github.com/your-org/twelveye.git
cd twelveye
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env.local
```

Edit `.env.local` — see `.env.example` for descriptions of each variable. At minimum you need the three Supabase keys and at least one LLM API key.

### 3. Set up the database

In your Supabase project → **SQL Editor**, paste and run the full contents of `supabase/schema.sql`. This creates all tables, RLS policies, and the user profile trigger.

### 4. Configure Supabase Auth

In your Supabase project → **Authentication → URL Configuration**:

- **Site URL**: `http://localhost:3000` (update for production)
- **Redirect URLs**: add `http://localhost:3000/auth/callback`

To enable Google OAuth → **Authentication → Providers → Google** → add your OAuth credentials.

### 5. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Deploying to Vercel

1. Push your fork to GitHub
2. Import the repo at [vercel.com/new](https://vercel.com/new)
3. Add all environment variables from `.env.example` in the Vercel project settings
4. Set `NEXT_PUBLIC_SITE_URL` to your production domain
5. Add your production URL to Supabase Auth redirect URLs

---

## Adding LLM adapters

Adapters live in `src/lib/llm/`. Each file exports an object satisfying:

```ts
interface LLMAdapter {
  provider: string;
  call(prompt: string): Promise<{ provider: string; model: string; rawText: string; cleanText: string; modelVersion?: string }>;
}
```

To add a new LLM:
1. Create `src/lib/llm/your-llm.ts`
2. Implement the adapter
3. Register it in `ALL_ADAPTERS` inside `src/app/api/run/route.ts`
4. Add its provider name to `ENABLED_LLMS` in `.env.local`

---

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Yes | Full URL of your deployment |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon/public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase service role key (server-only) |
| `ANTHROPIC_API_KEY` | Optional | Enables Claude adapter |
| `GEMINI_API_KEY` | Optional | Enables Gemini adapter |
| `PERPLEXITY_API_KEY` | Optional | Enables Perplexity adapter |
| `AZURE_OPENAI_ENDPOINT` | Optional | Enables ChatGPT adapter |
| `AZURE_OPENAI_API_KEY` | Optional | Azure OpenAI key |
| `AZURE_OPENAI_DEPLOYMENT` | Optional | Deployment name, e.g. `gpt-4o` |
| `ENABLED_LLMS` | Optional | Comma-separated list to restrict active adapters |
| `ANALYSER_AI` | Optional | AI used to parse responses: `openai`, `anthropic`, or `gemini`. Auto-detects if unset. |
| `ANALYSER_ANTHROPIC_MODEL` | Optional | Override Anthropic model (default: `claude-haiku-4-5-20251001`) |
| `ANALYSER_GEMINI_MODEL` | Optional | Override Gemini model (default: `gemini-2.0-flash`) |
| `UNLIMITED_RUN_EMAILS` | Optional | Emails that bypass the 1-run-per-day limit |

---

## Blog

Blog posts live in `src/content/blog/` as `.mdx` files:

```yaml
---
title: "Post Title"
description: "One-sentence description."
date: "2026-03-19"
category: "GEO"
readingTime: "6 min read"
---
```

---

## License

[MIT](./LICENSE)
