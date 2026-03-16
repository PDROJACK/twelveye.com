-- GEO Visibility Platform — Initial Schema
-- Critical decisions (from plan review):
--   1. llm_raw_responses (immutable) + llm_parsed_responses (re-parseable) are SPLIT
--   2. question_response_cache added day 1 for cost reduction at scale
--   3. score_formula_version column in visibility_scores (default 1)
--   4. LLM identity: llm_provider + llm_model + llm_model_version stored separately

-- ────────────────────────────────────────────────────────────────────────────
-- Core entities
-- ────────────────────────────────────────────────────────────────────────────

create table brands (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null,  -- will reference auth.users once auth is wired
  name          text not null,
  domain        text,
  created_at    timestamptz not null default now()
);

create table competitors (
  id         uuid primary key default gen_random_uuid(),
  brand_id   uuid not null references brands(id) on delete cascade,
  name       text not null,
  domain     text,
  created_at timestamptz not null default now()
);

create table questions (
  id         uuid primary key default gen_random_uuid(),
  brand_id   uuid not null references brands(id) on delete cascade,
  text       text not null,
  created_at timestamptz not null default now()
);

-- ────────────────────────────────────────────────────────────────────────────
-- Run tracking
-- ────────────────────────────────────────────────────────────────────────────

create type run_status as enum ('pending', 'in_progress', 'completed', 'failed');

create table daily_runs (
  id           uuid primary key default gen_random_uuid(),
  brand_id     uuid not null references brands(id) on delete cascade,
  run_date     date not null,
  status       run_status not null default 'pending',
  created_at   timestamptz not null default now(),
  completed_at timestamptz,
  unique(brand_id, run_date)  -- idempotency key
);

-- ────────────────────────────────────────────────────────────────────────────
-- LLM response storage — SPLIT into immutable raw + re-parseable parsed
--
--  llm_raw_responses  ──(1:1)──  llm_parsed_responses
--        │                               │
--   Immutable forever             Re-writable on parser updates
--   Written by runner job         Written by parser job
-- ────────────────────────────────────────────────────────────────────────────

create table llm_raw_responses (
  id                uuid primary key default gen_random_uuid(),
  run_id            uuid not null references daily_runs(id) on delete cascade,
  question_id       uuid not null references questions(id) on delete cascade,
  llm_provider      text not null,  -- 'openai' | 'anthropic' | 'google' | 'perplexity' | 'xai' | 'mistral' | 'meta'
  llm_model         text not null,  -- 'gpt-4o' | 'claude-3-5-sonnet' | etc.
  llm_model_version text,           -- '2024-08-06' etc. when known
  raw_text          text not null,  -- immutable — never update this
  created_at        timestamptz not null default now(),
  unique(run_id, question_id, llm_provider, llm_model)
);

create table llm_parsed_responses (
  id                    uuid primary key default gen_random_uuid(),
  raw_response_id       uuid not null references llm_raw_responses(id) on delete cascade,
  brand_mentioned       boolean not null,
  hallucination_override boolean not null default false, -- true = parser said yes but indexOf said no
  sentiment             text,    -- 'positive' | 'neutral' | 'negative' | null
  position              int,     -- 1-indexed rank in response, null if not mentioned
  quote                 text,    -- exact sentence(s) mentioning the brand
  competitor_mentions   jsonb,   -- [{ name: string, position: int }]
  created_at            timestamptz not null default now(),
  unique(raw_response_id)  -- one parsed record per raw record
);

-- ────────────────────────────────────────────────────────────────────────────
-- Question response cache — schema from day 1, lookup logic ships V1.1
-- Key: hash(llm_provider, llm_model, question_text, date)
-- ────────────────────────────────────────────────────────────────────────────

create table question_response_cache (
  id            uuid primary key default gen_random_uuid(),
  cache_key     text not null unique,  -- sha256 of (llm_provider, llm_model, question_text, date)
  llm_provider  text not null,
  llm_model     text not null,
  question_text text not null,
  raw_text      text not null,
  cached_date   date not null,
  expires_at    timestamptz not null,
  created_at    timestamptz not null default now()
);

create index idx_qrc_cache_key on question_response_cache(cache_key);
create index idx_qrc_expires on question_response_cache(expires_at);

-- ────────────────────────────────────────────────────────────────────────────
-- Visibility scores
-- score = mention_rate×0.40 + sentiment_score×0.30 + position_score×0.20 + share_of_voice×0.10
-- score_formula_version lets us backfill when weights change
-- ────────────────────────────────────────────────────────────────────────────

create table visibility_scores (
  id                   uuid primary key default gen_random_uuid(),
  brand_id             uuid not null references brands(id) on delete cascade,
  run_id               uuid not null references daily_runs(id) on delete cascade,
  score                numeric(5,2) not null,  -- 0.00 – 100.00
  mention_rate         numeric(5,2) not null,  -- % of questions where brand was mentioned
  sentiment_score      numeric(5,2) not null,  -- weighted avg sentiment
  position_score       numeric(5,2) not null,  -- inverse position score
  share_of_voice       numeric(5,2) not null,  -- brand mentions / total brand+competitor mentions
  score_formula_version int not null default 1,
  llm_count            int not null,           -- how many LLMs contributed (show "X of 7 LLMs")
  created_at           timestamptz not null default now(),
  unique(brand_id, run_id)
);

create index idx_vs_brand_created on visibility_scores(brand_id, created_at desc);
