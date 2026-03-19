-- ─────────────────────────────────────────────────────────────────────────────
-- Twelveye — full database schema
-- Run this once in your Supabase SQL Editor to set up a fresh instance.
-- ─────────────────────────────────────────────────────────────────────────────

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- ── Profiles ──────────────────────────────────────────────────────────────────
-- Mirrors auth.users. Created automatically via trigger on sign-up.

create table if not exists profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  created_at  timestamptz default now()
);

alter table profiles enable row level security;
create policy "Users can read own profile"   on profiles for select using (auth.uid() = id);
create policy "Users can update own profile" on profiles for update using (auth.uid() = id);

-- Trigger: auto-create profile on new auth user
create or replace function handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();

-- ── Waitlist ──────────────────────────────────────────────────────────────────

create table if not exists waitlist (
  id         uuid primary key default gen_random_uuid(),
  email      text not null unique,
  created_at timestamptz default now()
);

alter table waitlist enable row level security;
-- Public insert only — no read access via anon key
create policy "Anyone can join waitlist" on waitlist for insert with check (true);

-- ── Brands ────────────────────────────────────────────────────────────────────

create table if not exists brands (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  name       text not null,
  domain     text,
  created_at timestamptz default now()
);

alter table brands enable row level security;
create policy "Users manage own brands" on brands for all using (auth.uid() = user_id);

-- ── Competitors ───────────────────────────────────────────────────────────────

create table if not exists competitors (
  id         uuid primary key default gen_random_uuid(),
  brand_id   uuid not null references brands(id) on delete cascade,
  name       text not null,
  created_at timestamptz default now()
);

alter table competitors enable row level security;
create policy "Users manage own competitors" on competitors for all
  using (brand_id in (select id from brands where user_id = auth.uid()));

-- ── Questions ─────────────────────────────────────────────────────────────────

create table if not exists questions (
  id         uuid primary key default gen_random_uuid(),
  brand_id   uuid not null references brands(id) on delete cascade,
  text       text not null,
  created_at timestamptz default now()
);

alter table questions enable row level security;
create policy "Users manage own questions" on questions for all
  using (brand_id in (select id from brands where user_id = auth.uid()));

-- ── Daily runs ────────────────────────────────────────────────────────────────

create table if not exists daily_runs (
  id           uuid primary key default gen_random_uuid(),
  brand_id     uuid not null references brands(id) on delete cascade,
  run_date     date not null default current_date,
  status       text not null default 'in_progress', -- in_progress | completed | failed
  completed_at timestamptz,
  created_at   timestamptz default now(),
  unique (brand_id, run_date)
);

alter table daily_runs enable row level security;
create policy "Users manage own runs" on daily_runs for all
  using (brand_id in (select id from brands where user_id = auth.uid()));

-- ── LLM raw responses ─────────────────────────────────────────────────────────

create table if not exists llm_raw_responses (
  id                uuid primary key default gen_random_uuid(),
  run_id            uuid not null references daily_runs(id) on delete cascade,
  question_id       uuid not null references questions(id) on delete cascade,
  llm_provider      text not null,
  llm_model         text not null,
  llm_model_version text,
  raw_text          text,
  created_at        timestamptz default now(),
  unique (run_id, question_id, llm_provider, llm_model)
);

alter table llm_raw_responses enable row level security;
create policy "Users read own raw responses" on llm_raw_responses for select
  using (run_id in (
    select id from daily_runs
    where brand_id in (select id from brands where user_id = auth.uid())
  ));

-- ── LLM parsed responses ──────────────────────────────────────────────────────

create table if not exists llm_parsed_responses (
  id                   uuid primary key default gen_random_uuid(),
  raw_response_id      uuid not null references llm_raw_responses(id) on delete cascade,
  brand_mentioned      boolean,
  hallucination_override boolean,
  sentiment            text,    -- positive | neutral | negative
  position             integer,
  quote                text,
  competitor_mentions  jsonb default '[]',
  created_at           timestamptz default now(),
  unique (raw_response_id)
);

alter table llm_parsed_responses enable row level security;
create policy "Users read own parsed responses" on llm_parsed_responses for select
  using (raw_response_id in (
    select r.id from llm_raw_responses r
    join daily_runs dr on dr.id = r.run_id
    join brands b on b.id = dr.brand_id
    where b.user_id = auth.uid()
  ));

-- ── Visibility scores ─────────────────────────────────────────────────────────

create table if not exists visibility_scores (
  id                   uuid primary key default gen_random_uuid(),
  brand_id             uuid not null references brands(id) on delete cascade,
  run_id               uuid not null references daily_runs(id) on delete cascade,
  score                numeric(5,2),
  mention_rate         numeric(5,2),
  sentiment_score      numeric(5,2),
  position_score       numeric(5,2),
  share_of_voice       numeric(5,2),
  llm_count            integer,
  score_formula_version text,
  created_at           timestamptz default now(),
  unique (brand_id, run_id)
);

alter table visibility_scores enable row level security;
create policy "Users read own scores" on visibility_scores for select
  using (brand_id in (select id from brands where user_id = auth.uid()));

-- ── Shared reports ────────────────────────────────────────────────────────────
-- Public read via token (UUID). No auth required to view.

create table if not exists shared_reports (
  id         uuid primary key default gen_random_uuid(),
  run_id     uuid not null references daily_runs(id) on delete cascade,
  brand_id   uuid not null references brands(id) on delete cascade,
  created_at timestamptz default now(),
  unique (run_id)
);

alter table shared_reports enable row level security;
-- Authenticated users manage their own shares
create policy "Users manage own shared reports" on shared_reports for all
  using (brand_id in (select id from brands where user_id = auth.uid()));
-- Public select via service role only (handled in API route)
