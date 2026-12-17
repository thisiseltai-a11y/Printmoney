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

-- Stored so Rokade can fetch/submit puzzles on the player's behalf via
-- Lichess's personalized puzzle API (puzzle:read/puzzle:write scopes) —
-- see lib/dailyPuzzle.ts's getPersonalizedPuzzle(). Re-set on every login;
-- a player who logged in before this existed has neither column set until
-- they log in again (and re-approve the new permission on Lichess's side).
alter table players add column if not exists lichess_access_token text;
alter table players add column if not exists lichess_token_expires_at timestamptz;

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
-- Live status/standings while it's running are read live from Lichess's own
-- tournament API, not duplicated here. Once an arena finishes, the same cron
-- job (lib/results.ts) fills in finished_at/players_count/winner_username and
-- snapshots the full final standings into arena_results below — that
-- snapshot is what powers the leaderboards, since Lichess doesn't keep
-- cross-tournament history for us.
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
-- Added after arenas' first version — backfills existing rows with these as
-- null/not-yet-finished.
alter table arenas add column if not exists finished_at timestamptz;
alter table arenas add column if not exists players_count integer;
alter table arenas add column if not exists winner_username text;
-- Step 5: winner_username above is just the top Lichess score. The prize
-- winner can differ if the top finisher doesn't clear lib/eligibility.ts's
-- checks (account age, rated games, ToS standing) — prize_winner_username is
-- the highest-ranked finisher who does. prize_paid_at stays null until
-- someone actually sends the money (there's no payout automation, and no
-- admin UI yet to set it from — Step 6).
alter table arenas add column if not exists prize_winner_username text;
alter table arenas add column if not exists prize_amount_usd integer;
alter table arenas add column if not exists prize_paid_at timestamptz;
-- Step 6: usernames an admin has disqualified from this arena's prize (e.g.
-- after a cheating report), so lib/admin.ts's recompute doesn't just pick
-- the same person again.
alter table arenas add column if not exists prize_disqualified_usernames text[] not null default '{}';

-- One row per player's final placement in a finished arena (from Lichess's
-- GET /api/tournament/{id}/results). `score` is Lichess's own arena-points
-- score for that tournament — summed across arenas, it's the season
-- leaderboard; by itself for the most recent finished arena, it's the
-- weekly leaderboard.
create table if not exists arena_results (
  id bigint generated always as identity primary key,
  arena_id bigint not null references arenas (id) on delete cascade,
  lichess_username text not null,
  rank integer not null,
  score integer not null,
  created_at timestamptz not null default now(),
  unique (arena_id, lichess_username)
);
create index if not exists arena_results_arena_idx on arena_results (arena_id, rank);
create index if not exists arena_results_username_idx on arena_results (lower(lichess_username));
alter table arena_results enable row level security;

-- Teams (Step 4). One team per player at a time (the unique constraint on
-- team_members.player_id) — keeps "my team" a single lookup and avoids
-- splitting one player's arena points across teams.
create table if not exists teams (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name text not null,
  created_by bigint references players (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists teams_slug_idx on teams (slug);
alter table teams enable row level security;

create table if not exists team_members (
  id bigint generated always as identity primary key,
  team_id bigint not null references teams (id) on delete cascade,
  player_id bigint not null references players (id) on delete cascade unique,
  joined_at timestamptz not null default now()
);
create index if not exists team_members_team_idx on team_members (team_id);
alter table team_members enable row level security;

-- Matchday (replaces the chess product above — those tables are left in
-- place, just unused, same as this project's car-marketplace tables before
-- them). Accounts now go through Supabase Auth (auth.users), not a custom
-- players/sessions table. This profiles table is additive — not required
-- for sign-up/login to work, just somewhere to record a plan tier once a
-- paid tier exists, without another migration then.
create table if not exists profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free',
  created_at timestamptz not null default now()
);
alter table profiles enable row level security;
drop policy if exists "Users can read their own profile" on profiles;
create policy "Users can read their own profile" on profiles
  for select using (auth.uid() = id);

-- Watchlist (teams only, not players, for now — football-data.org's free
-- tier has no per-player stats worth watching yet, see the open data-plan
-- decision). team_name/team_crest are denormalized copies from
-- football-data.org at the time of adding, purely so the watchlist page
-- can render without an extra API call per row — not a source of truth,
-- just a display cache.
create table if not exists watchlist_teams (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  team_id integer not null,
  team_name text not null,
  team_crest text,
  created_at timestamptz not null default now(),
  unique (user_id, team_id)
);
create index if not exists watchlist_teams_user_idx on watchlist_teams (user_id);
alter table watchlist_teams enable row level security;
drop policy if exists "Users can read their own watchlist" on watchlist_teams;
create policy "Users can read their own watchlist" on watchlist_teams
  for select using (auth.uid() = user_id);

-- Player stats cache, backing the real Players directory + Player
-- Comparison (the "Free + Deep Data" football-data.org plan, €29/mo,
-- 30 calls/min — see the open data-plan decision this was built against).
-- football-data.org has no per-player season-stats endpoint: goals and
-- bookings only exist per-match, inside each match's own detail payload
-- (GET /v4/matches/{id}), so this table is a running tally this app
-- computes itself from every finished match's events, not a direct mirror
-- of anything the API returns in one call. Bio columns (name/position/
-- nationality/team) come from the competition's squad list; stat columns
-- come from aggregating match events via fd_sync_queue below. A row's
-- bio can be refreshed without touching its stat totals, and vice versa —
-- see lib/footballDataSync.ts's upsert logic, which updates only the
-- columns it just computed rather than blindly overwriting the row.
create table if not exists fd_player_stats (
  id bigint generated always as identity primary key,
  competition_code text not null,
  season integer not null,
  player_id integer not null,
  player_name text not null,
  position text,
  nationality text,
  team_id integer,
  team_name text,
  team_crest text,
  appearances integer not null default 0,
  goals integer not null default 0,
  yellow_cards integer not null default 0,
  red_cards integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (competition_code, season, player_id)
);
create index if not exists fd_player_stats_competition_idx on fd_player_stats (competition_code, season);
create index if not exists fd_player_stats_name_idx on fd_player_stats (lower(player_name));
alter table fd_player_stats enable row level security;

-- Queue of finished matches still needing their events (goals/bookings)
-- pulled and folded into fd_player_stats. Populated in bulk from the
-- competition's match list (one call), drained a bounded batch at a time
-- by app/api/cron/sync-stats — one GET /v4/matches/{id} per queued row,
-- paced to stay under the plan's 30-calls/minute limit across a single
-- cron invocation (Vercel's execution-time limit means a full season's
-- backfill takes many invocations, not one).
create table if not exists fd_sync_queue (
  id bigint generated always as identity primary key,
  competition_code text not null,
  season integer not null,
  match_id integer not null unique,
  processed boolean not null default false,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
-- Added after the table's first version — if your project already has this
-- table, this backfills the new column (defaulting existing rows to false)
-- without touching processed/processed_at.
-- true if either side is one of the hardcoded "featured" clubs in
-- lib/footballDataSync.ts — processed before any other queued match, so
-- popular teams' stats show up long before a full backfill finishes.
alter table fd_sync_queue add column if not exists featured boolean not null default false;
drop index if exists fd_sync_queue_pending_idx;
create index if not exists fd_sync_queue_pending_idx on fd_sync_queue (competition_code, processed, featured) where not processed;
alter table fd_sync_queue enable row level security;
