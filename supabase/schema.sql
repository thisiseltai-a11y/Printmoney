-- Rokade waitlist (Supabase / Postgres).
--
-- This repo previously ran a car marketplace on this same Supabase project.
-- This file intentionally does NOT touch or drop those old tables (listings,
-- offers, messages, notifications, saved_listings, profiles, decode_cache) —
-- they're just unused now. Drop them yourself once you're sure you don't
-- need that data.

create table if not exists waitlist (
  id bigint generated always as identity primary key,
  name text not null,
  email text not null unique,
  phone text,
  level text,
  city text,
  created_at timestamptz not null default now()
);
-- Added after the table's first version — if your project already has a
-- waitlist table, this backfills the new columns without touching existing rows.
alter table waitlist add column if not exists phone text;
alter table waitlist add column if not exists level text;
alter table waitlist drop constraint if exists waitlist_level_check;
alter table waitlist add constraint waitlist_level_check
  check (level is null or level in ('beginner', 'intermediate', 'expert'));
create index if not exists waitlist_created_idx on waitlist (created_at desc);

-- All writes go through the service-role key (see lib/supabase.ts), which
-- bypasses RLS — enabled anyway so no other key/role can read signups.
alter table waitlist enable row level security;

-- Rokade chess community: players are identified by their linked Lichess
-- account (Lichess OAuth is the whole identity system, there's no separate
-- email/password account layer).
create table if not exists players (
  id bigint generated always as identity primary key,
  lichess_id text not null unique,
  lichess_username text not null,
  created_at timestamptz not null default now()
);
create index if not exists players_lichess_id_idx on players (lichess_id);
alter table players enable row level security;

-- DB-backed session tokens (set as an httpOnly cookie), not JWTs.
create table if not exists sessions (
  token text primary key,
  player_id bigint not null references players (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists sessions_player_id_idx on sessions (player_id);
alter table sessions enable row level security;

-- One row per player per day they solve the daily puzzle — used to show a
-- "Solved!" state once and compute a solve streak. `solved_date` is the UTC
-- calendar date at solve time (not tied to Lichess's own puzzle id), kept in
-- the same spirit as the 24h server-side cache on the puzzle fetch itself.
create table if not exists puzzle_solves (
  id bigint generated always as identity primary key,
  player_id bigint not null references players (id) on delete cascade,
  puzzle_id text not null,
  solved_date date not null,
  created_at timestamptz not null default now(),
  unique (player_id, solved_date)
);
create index if not exists puzzle_solves_player_idx on puzzle_solves (player_id, solved_date desc);
alter table puzzle_solves enable row level security;

-- One row per weekly arena the cron job (lib/arena.ts) creates on Lichess.
-- Just records what was created and when — live status, standings, and
-- player counts are read live from Lichess's own tournament API, not
-- duplicated here. Final results/leaderboard population is Step 3, not this
-- table's job.
create table if not exists arenas (
  id bigint generated always as identity primary key,
  lichess_id text not null unique,
  name text not null,
  starts_at timestamptz not null,
  duration_minutes integer not null,
  created_at timestamptz not null default now()
);
create index if not exists arenas_starts_at_idx on arenas (starts_at desc);
alter table arenas enable row level security;
