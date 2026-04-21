-- ─────────────────────────────────────────────────────────────────────────────
-- Twelveye — Leaderboard schema
-- Run in Supabase SQL Editor after schema.sql
-- ─────────────────────────────────────────────────────────────────────────────

-- ── Categories (topics) ───────────────────────────────────────────────────────
create table if not exists leaderboard_categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null unique,
  description text,
  is_active   boolean default true,
  created_at  timestamptz default now()
);

-- ── Questions per category ────────────────────────────────────────────────────
create table if not exists leaderboard_questions (
  id          uuid primary key default gen_random_uuid(),
  category_id uuid not null references leaderboard_categories(id) on delete cascade,
  text        text not null,
  created_at  timestamptz default now()
);

-- ── Entries (products competing in a category) ────────────────────────────────
create table if not exists leaderboard_entries (
  id          uuid primary key default gen_random_uuid(),
  category_id uuid not null references leaderboard_categories(id) on delete cascade,
  name        text not null,
  domain      text,
  created_at  timestamptz default now()
);

-- ── Daily runs per category ───────────────────────────────────────────────────
create table if not exists leaderboard_runs (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid not null references leaderboard_categories(id) on delete cascade,
  run_date     date not null default current_date,
  status       text not null default 'in_progress',
  completed_at timestamptz,
  created_at   timestamptz default now(),
  unique (category_id, run_date)
);

-- ── Scores per entry per run ──────────────────────────────────────────────────
create table if not exists leaderboard_scores (
  id              uuid primary key default gen_random_uuid(),
  run_id          uuid not null references leaderboard_runs(id) on delete cascade,
  entry_id        uuid not null references leaderboard_entries(id) on delete cascade,
  score           numeric(5,2) default 0,
  mention_rate    numeric(5,2) default 0,
  sentiment_score numeric(5,2) default 0,
  position_score  numeric(5,2) default 0,
  share_of_voice  numeric(5,2) default 0,
  llm_count       integer default 0,
  created_at      timestamptz default now(),
  unique (run_id, entry_id)
);

-- ── Per-LLM scores per entry per run ─────────────────────────────────────────
create table if not exists leaderboard_llm_scores (
  id           uuid primary key default gen_random_uuid(),
  run_id       uuid not null references leaderboard_runs(id) on delete cascade,
  entry_id     uuid not null references leaderboard_entries(id) on delete cascade,
  llm_provider text not null,  -- 'chatgpt' | 'claude' | 'gemini' | 'perplexity'
  score        numeric(5,2) default 0,
  created_at   timestamptz default now(),
  unique (run_id, entry_id, llm_provider)
);

-- Public read access — leaderboard is fully public
alter table leaderboard_categories  enable row level security;
alter table leaderboard_questions    enable row level security;
alter table leaderboard_entries      enable row level security;
alter table leaderboard_runs         enable row level security;
alter table leaderboard_scores       enable row level security;
alter table leaderboard_llm_scores   enable row level security;

create policy "Public read leaderboard_categories"  on leaderboard_categories  for select using (true);
create policy "Public read leaderboard_questions"   on leaderboard_questions   for select using (true);
create policy "Public read leaderboard_entries"     on leaderboard_entries     for select using (true);
create policy "Public read leaderboard_runs"        on leaderboard_runs        for select using (true);
create policy "Public read leaderboard_scores"      on leaderboard_scores      for select using (true);
create policy "Public read leaderboard_llm_scores"  on leaderboard_llm_scores  for select using (true);
