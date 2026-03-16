# TODOS — GEO Visibility Platform

Generated from plan review on 2026-03-16.

---

## 🚨 Launch Blockers — Fix These First

### TODO-000a: Parser hallucination ground-truth gate
**What:** After the parser LLM returns `brand_mentioned: true`, always verify with `rawText.toLowerCase().includes(brandName.toLowerCase())`. If indexOf fails, override to `false` and log a warning.
**Why:** Brands will see inflated scores, trust the data, make decisions based on it, and churn when reality doesn't match. This is a data integrity issue, not a nice-to-have.
**Pros:** Accurate scores. Catches parser drift early (rising hallucination rate = parser prompt needs fixing).
**Cons:** None — indexOf is O(n) and takes microseconds.
**Context:** Add as the final step in `Parser.extractMentions()` before writing to `llm_parsed_responses`. Log every override: `{ event: "parser_hallucination_detected", brand_id, question_id, llm_name }`.
**Effort:** S
**Priority:** P0 — launch blocker
**Depends on:** TODO-001 (split tables)

---

### TODO-000b: Split llm_responses into raw + parsed tables (pre-migration)
**What:** Two tables: `llm_raw_responses` (immutable, stores raw_text forever) and `llm_parsed_responses` (re-parseable, stores structured extraction). Do this before the first migration runs.
**Why:** The moment the parser improves (within 2 weeks of seeing real data), you'll want to reparse historical data. With a single table, re-parsing overwrites history. With the split, you replay the parser against the immutable raw. This is impossible to fix cheaply after launch.
**Pros:** Historical data integrity. Can re-run parser after fixes. Can A/B test parser versions.
**Cons:** Slightly more complex schema and jobs.
**Context:** LLM runner jobs write to `llm_raw_responses`. Parser jobs read raw, write to `llm_parsed_responses`. One-to-one relationship on `raw_response_id`.
**Effort:** S
**Priority:** P0 — launch blocker, fix before first migration
**Depends on:** Nothing

---

### TODO-000c: First-run empty state + scheduled run indicator
**What:** When a user adds their first brand and questions, show: "Your first run is scheduled for tonight at midnight. We'll email you when it's ready." No blank dashboard, no silent waiting.
**Why:** Users sign up, add their brand, and nothing happens for 24 hours with no feedback. They churn before ever seeing the product work. This is the single biggest early-retention risk.
**Pros:** Prevents the "did it break?" churn. Sets expectation. Pairs with TODO-009 (first-run email) for full loop.
**Cons:** None — pure UI copy + a timestamp display.
**Context:** Show in the dashboard when `daily_runs.count = 0` for the brand. Display next scheduled run time. Add a "notify me" checkbox that opts into the first-run email (TODO-009).
**Effort:** S
**Priority:** P0 — launch blocker
**Depends on:** Nothing (UI only for the indicator; TODO-009 for the email)

---

## P1 — Before Launch

### TODO-001: Split LLM response storage into raw + parsed tables
**What:** Create two tables: `llm_raw_responses` (immutable, stores raw_text forever) and `llm_parsed_responses` (re-parseable, stores structured extraction). One-to-one relationship.
**Why:** When the parser improves, you need to re-parse historical data without re-calling LLMs (expensive + non-deterministic). With a single table, re-parsing overwrites history. With two tables, you replay the parser against the immutable raw.
**Pros:** Historical data integrity. Can A/B test parser versions. Can re-run parser after fixing hallucination bugs.
**Cons:** Slightly more complex schema and jobs.
**Context:** This is a schema decision that's very hard to fix after launch. Resolve before writing the first migration. Parser jobs write to `llm_parsed_responses`; LLM runner jobs write to `llm_raw_responses`.
**Effort:** S
**Priority:** P1 — fix before first migration
**Depends on:** Nothing

---

### TODO-002: Question-level LLM response cache
**What:** Before calling any LLM for a question, check if `(llm_name, question_text, date)` has already been answered today. If yes, reuse the raw response. Per-brand parsing still runs independently (competitors differ per brand).
**Why:** At scale, the same question (e.g. "best CRM for startups") will be tracked by hundreds of brands. Without a cache, you make N LLM calls instead of 1. At 1,000 users this is a 10-50x cost reduction.
**Pros:** Massive cost reduction. Faster daily runs. Consistent responses across brands for the same question.
**Cons:** Slightly less fresh — all brands seeing the same cached response for a given day. Acceptable given LLMs don't change answers minute-to-minute.
**Context:** Add a `question_response_cache` table to the initial schema even if the lookup logic ships in V1.1. Keyed by `hash(llm_name, question_text, date)`. TTL: 24 hours.
**Effort:** M
**Priority:** P1 — add schema column in initial migration, implement lookup in V1.1
**Depends on:** TODO-001

---

### TODO-003: Perplexity-specific response pre-processor
**What:** Write a `stripCitations()` utility that strips Perplexity's citation markdown (`[1]`, `^Source`, source list at bottom) before the parsed text is sent to the parser LLM. Also extract cited URLs as bonus structured data.
**Why:** Perplexity returns citation-heavy markdown that confuses the generic parser. Brand mentions may appear only in footnotes. Without pre-processing, Perplexity scores will be inaccurate — and Perplexity is listed as the highest-priority LLM (used as a search engine).
**Pros:** Accurate Perplexity parsing. Bonus: cited URLs are valuable data (which sources Perplexity trusts = content strategy signal).
**Cons:** Perplexity's format may change — needs maintenance.
**Context:** Add as a pre-processing step in the Perplexity `LLMAdapter` implementation. Test manually against 5-10 real Perplexity responses before writing the utility.
**Effort:** S
**Priority:** P1 — resolve before Perplexity integration ships
**Depends on:** LLMAdapter interface

---

## P2 — V1.1 (weeks 5-6)

### TODO-004: Version the score calculation formula
**What:** Add a `score_formula_version: integer` column to `visibility_scores`. Default to `1`. When formula weights change, bump version and backfill historical scores.
**Why:** The current formula weights (40/30/20/10) will change based on user feedback. Without versioning, you can't tell which formula produced which historical score — trend lines become meaningless after the first formula update.
**Pros:** Historical data integrity across formula changes. Can A/B test formulas.
**Cons:** Slight schema complexity.
**Context:** Add the column in the initial migration (default 1). No other logic needed at launch — the versioning pays off when the first formula update ships.
**Effort:** S
**Priority:** P2 — add to initial schema, logic comes with first formula update
**Depends on:** Nothing

---

### TODO-005: Catch-up job for missed daily runs
**What:** A secondary job that runs at 6am daily. Checks all active brands for missing `run_date` entries from the prior day. Re-queues `DailyRunnerJob` for any gaps found.
**Why:** Infrastructure failures create holes in trend lines. A user with a 90-day trend that shows a gap on day 47 loses trust in the data. The catch-up job makes the platform feel reliable even when things fail.
**Pros:** Continuous trend data. Better user trust.
**Cons:** Catch-up runs at 6am may coincide with regular runs if the nightly run is delayed — needs deduplication (already handled by idempotency key on `daily_runs`).
**Context:** Query: `SELECT DISTINCT brand_id FROM brands WHERE brand_id NOT IN (SELECT brand_id FROM daily_runs WHERE run_date = yesterday)`. Re-queue those brands. Also bundle the stuck-run cleanup (see TODO-011) into this same job.
**Effort:** M
**Priority:** P2 — V1.1 feature
**Depends on:** DailyRunnerJob idempotency key

---

### TODO-011: Stuck run timeout (bundle with TODO-005)
**What:** In the 6am catch-up job, also mark any `daily_runs` row that has been `in_progress` for more than 6 hours as `failed`.
**Why:** If Trigger.dev has an outage or `batchTriggerAndWait` never resolves, runs get stuck in `in_progress` forever — they never show as failed, the dashboard shows no data, and there's no way to detect the problem without querying the DB manually.
**Pros:** Automatic recovery. Surfaces outages clearly in the dashboard.
**Cons:** 6-hour threshold is a guess — long daily runs (large Agency tier) could false-positive. Adjust threshold based on observed p99 run times.
**Context:** `UPDATE daily_runs SET status = 'failed', completed_at = NOW() WHERE status = 'in_progress' AND created_at < NOW() - INTERVAL '6 hours'`. Run before the missed-run re-queue logic.
**Effort:** S (add to TODO-005's job)
**Priority:** P2 — bundle with catch-up job
**Depends on:** TODO-005

---

## Vision Items — V2/V3

### TODO-006: Drift diff view
**What:** When an LLM's answer changes week-over-week, show a visual diff of the quote: `was: "YourBrand leads the market" → now: "YourBrand is one option to consider."` Surface in dashboard as a "Changes this week" feed.
**Why:** This is the highest-value moment in the product. Users subscribe to catch exactly this. The score dropping from 72 to 63 is abstract — seeing the exact sentence that changed is visceral and actionable.
**Pros:** Core retention hook. Makes score changes interpretable. Shareable ("look what ChatGPT just said about us").
**Cons:** Requires 2+ weeks of data to be useful. Store `quote` per `llm_parsed_response` from day 1 (already in plan) — the diff is then just a query.
**Context:** Start storing `quote` field from MVP. Drift detection logic: compare current week's quote to last week's quote for same (brand, question, llm) triple. Show diff only when sentiment or position changes.
**Effort:** M
**Priority:** P1 for V2
**Depends on:** 2+ weeks of production data

---

### TODO-007: "Explain this score" button
**What:** User clicks their visibility score and gets a plain-English modal: "You appear in 5 of 8 questions. You're missing from: [X, Y, Z]. You appear last (position 3+) in 2 others. Your strongest LLM is ChatGPT (score: 82). Your weakest is Gemini (score: 41)."
**Why:** The score is a number. Users need to know what to do about it. This turns the score into an action list. No new data pipeline needed — all data already exists.
**Pros:** Makes the score actionable. Reduces churn from users who "don't get it." 2-3 hours to build.
**Cons:** None significant.
**Context:** Modal component reads from `llm_parsed_responses` and `visibility_scores` for the last run. Template-based render, no LLM call needed.
**Effort:** S
**Priority:** P1 for V1.1
**Depends on:** MVP data model

---

### TODO-008: LLM personality tooltips
**What:** A small tooltip on each LLM's response card header explaining its known bias: "ChatGPT tends to favor established enterprise tools." "Claude tends to be balanced and caveated." "Perplexity cites mainstream press sources."
**Why:** Users don't know why each LLM says what it does. Context helps them interpret the data and trust the platform as an expert system.
**Pros:** Builds platform authority. Pure UI copy — no backend.
**Cons:** Requires maintenance as LLM personalities evolve.
**Context:** Static copy in the `LLMCard` component. One tooltip per LLM enum value.
**Effort:** S
**Priority:** P3
**Depends on:** LLM card component

---

### TODO-009: First-run completion email
**What:** When a brand's first daily run completes, send a transactional email: "Your brand appears in 3 of 4 LLMs. Here's your starting score: 67. [View Dashboard]"
**Why:** Users sign up, add their brand, and then nothing happens until the next morning. Without a "your results are ready" email, many users won't return. This is the aha moment delivery.
**Pros:** Core onboarding retention. Requires Resend/Postmark (1 day of work).
**Cons:** Email integration adds a dependency.
**Context:** Trigger after `ScoreCalculatorJob` completes for the first time for a brand (`daily_runs.count = 1` for that brand). Use Resend SDK. Template: score + top 1-2 questions with results.
**Effort:** M
**Priority:** P1 for V1.1
**Depends on:** Email provider setup (Resend recommended)

---

### TODO-010: Competitor questions I'm missing
**What:** After a brand has 7+ days of data, surface a CTA on the dashboard: "CompetitorX appears in these 3 questions you're not tracking yet: [list]. Add them?" Auto-populated from the user's competitor list.
**Why:** Keeps users engaged past initial setup. Grows their tracked question set. Bridge to V2 auto-discovery. Uses data you're already collecting (competitor mentions in responses).
**Pros:** Engagement loop. Organic question growth. Increases LLM call volume (revenue signal — or upgrade prompt).
**Cons:** Requires running LLM calls for competitor brands — additional cost unless cached.
**Context:** Query `llm_parsed_responses` for competitor_mentions where competitor is in the user's brand.competitors list. Surface questions where competitor appears but user's brand does not.
**Effort:** M
**Priority:** P1 for V2
**Depends on:** 7+ days of production data, competitor tracking in parser
