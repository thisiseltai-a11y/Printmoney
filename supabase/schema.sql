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

-- BackYourTake prediction/community platform. Additive only — nothing above
-- this line is touched. All reads/writes from server code go through the
-- service-role client (lib/supabase.ts's getSupabase()), same as every
-- table above, so RLS stays enabled-with-no-policy ("default deny") except
-- on `chat_messages`, which also needs to be readable directly by the browser's
-- anon-key client for Supabase Realtime (lib/supabase/client.ts) — guests
-- can read live match chat without a server round-trip per message.

-- One row per registered user, keyed to Supabase Auth. Separate from
-- `profiles` (plan tier) so a rename/rework of one doesn't touch the other.
-- `username` is the public handle shown everywhere (profile URLs, chat,
-- leaderboards) — auth.users has only an email, which is never shown
-- publicly.
create table if not exists user_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  avatar_url text,
  bio text,
  favorite_team_id integer,
  favorite_team_name text,
  created_at timestamptz not null default now()
);
create index if not exists user_profiles_username_idx on user_profiles (lower(username));
alter table user_profiles enable row level security;

-- Ad-attribution, captured first-touch by middleware.ts into a short-lived
-- cookie and written once at signup (app/(auth)/actions.ts) — null for any
-- signup with no utm_* params (organic/direct), never guessed or backfilled.
-- Needed to answer "which campaign brought this signup" once paid traffic
-- starts; nothing else in the app reads these columns.
alter table user_profiles add column if not exists signup_utm_source text;
alter table user_profiles add column if not exists signup_utm_medium text;
alter table user_profiles add column if not exists signup_utm_campaign text;

-- A predictable question with a resolvable outcome. `category` covers the
-- vision doc's four kinds (match-tied, player, season, trending topic).
-- `resolution_mode` is honest about what football-data.org can and can't
-- confirm: 'automatic' only for things resolvable from match results/final
-- standings (see lib/predictions.ts); everything else is 'manual' and
-- surfaces in an admin resolution queue rather than faking automation.
create table if not exists predictions (
  id bigint generated always as identity primary key,
  sport text not null default 'football',
  category text not null check (category in ('match', 'player', 'season', 'topic')),
  template_key text,
  title text not null,
  description text,
  resolution_criteria text not null,
  resolution_mode text not null check (resolution_mode in ('automatic', 'manual')),
  competition_code text,
  related_match_id integer,
  opens_at timestamptz not null default now(),
  closes_at timestamptz not null,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'open', 'locked', 'awaiting_resolution', 'resolved', 'voided')),
  resolved_option_id bigint,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists predictions_status_idx on predictions (status, closes_at);
create index if not exists predictions_match_idx on predictions (related_match_id) where related_match_id is not null;
create index if not exists predictions_category_idx on predictions (category, closes_at desc);
-- One row per (match, template) — lib/predictions.ts's ensurePredictionsForMatch
-- checks this before inserting, but the constraint is what actually
-- prevents a duplicate under concurrent requests.
create unique index if not exists predictions_match_template_idx
  on predictions (related_match_id, template_key) where related_match_id is not null;
alter table predictions enable row level security;

-- Selectable outcomes for a prediction (Yes/No, Home/Draw/Away, or a
-- multi-choice list) — one shape handles all of them.
create table if not exists prediction_options (
  id bigint generated always as identity primary key,
  prediction_id bigint not null references predictions (id) on delete cascade,
  label text not null,
  sort_order integer not null default 0
);
create index if not exists prediction_options_prediction_idx on prediction_options (prediction_id, sort_order);
alter table prediction_options enable row level security;

-- Deferred FK (predictions.resolved_option_id references an option on the
-- same prediction) — added after both tables exist.
alter table predictions drop constraint if exists predictions_resolved_option_fkey;
alter table predictions add constraint predictions_resolved_option_fkey
  foreign key (resolved_option_id) references prediction_options (id) on delete set null;

-- One active vote per user per prediction (the unique constraint is what
-- actually enforces this — never just app logic). Voting again before
-- `closes_at` is an update, not a new row; lib/predictions.ts rejects any
-- write once the prediction is locked/closed, checked server-side against
-- `predictions.closes_at`/`status`, never trusting the client.
create table if not exists prediction_votes (
  id bigint generated always as identity primary key,
  prediction_id bigint not null references predictions (id) on delete cascade,
  option_id bigint not null references prediction_options (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (prediction_id, user_id)
);
create index if not exists prediction_votes_option_idx on prediction_votes (option_id);
create index if not exists prediction_votes_user_idx on prediction_votes (user_id);
alter table prediction_votes enable row level security;

-- One discussion room per match or per prediction. `subject_id` is the
-- football-data.org match id (for 'match') or this app's predictions.id
-- (for 'prediction') — not a foreign key, since it points at two different
-- id spaces depending on subject_type.
create table if not exists discussion_rooms (
  id bigint generated always as identity primary key,
  subject_type text not null check (subject_type in ('match', 'prediction')),
  subject_id text not null,
  created_at timestamptz not null default now(),
  unique (subject_type, subject_id)
);
alter table discussion_rooms enable row level security;

-- Chat messages. Named `chat_messages`, not `messages` — this Supabase
-- project already has an old `messages` table from the car-marketplace
-- product that used to run here (see the note at the top of this file);
-- reusing that name would silently no-op the create-table and then fail
-- on the next statement, since the old table has a different shape.
-- `deleted_at` is a soft delete (moderation hides content without
-- destroying the audit trail). Readable by anyone, including via the
-- browser's anon-key Realtime subscription — guests can read live match
-- chat without an account. Inserts always go through a server action
-- (service role), never a direct client insert, so rate-limiting/mute/
-- block checks can't be bypassed — no public insert policy below.
create table if not exists chat_messages (
  id bigint generated always as identity primary key,
  room_id bigint not null references discussion_rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists chat_messages_room_idx on chat_messages (room_id, created_at);
alter table chat_messages enable row level security;
drop policy if exists "Anyone can read chat messages" on chat_messages;
create policy "Anyone can read chat messages" on chat_messages for select using (true);

create table if not exists message_reactions (
  id bigint generated always as identity primary key,
  message_id bigint not null references chat_messages (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  unique (message_id, user_id, emoji)
);
create index if not exists message_reactions_message_idx on message_reactions (message_id);
alter table message_reactions enable row level security;

-- User-submitted reports (messages or other users) — a moderation queue to
-- build later, not an automated action; `resolved` is set by whoever
-- reviews it.
create table if not exists reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null references auth.users (id) on delete cascade,
  target_type text not null check (target_type in ('message', 'user')),
  target_id text not null,
  reason text not null,
  created_at timestamptz not null default now(),
  resolved boolean not null default false
);
create index if not exists reports_unresolved_idx on reports (resolved, created_at) where not resolved;
alter table reports enable row level security;

create table if not exists user_blocks (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  blocked_user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, blocked_user_id)
);
alter table user_blocks enable row level security;

create table if not exists user_mutes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  muted_user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, muted_user_id)
);
alter table user_mutes enable row level security;

-- Schema now, UI later (per the phased rollout) — following relationships
-- between public profiles.
create table if not exists followers (
  id bigint generated always as identity primary key,
  follower_id uuid not null references auth.users (id) on delete cascade,
  followee_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (follower_id, followee_id)
);
create index if not exists followers_followee_idx on followers (followee_id);
alter table followers enable row level security;

-- Friend-competition groups — schema now, UI later. `invite_code` is a
-- short unguessable token for shareable invite links.
create table if not exists groups (
  id bigint generated always as identity primary key,
  name text not null,
  invite_code text not null unique,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table groups enable row level security;

create table if not exists group_members (
  id bigint generated always as identity primary key,
  group_id bigint not null references groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (group_id, user_id)
);
create index if not exists group_members_group_idx on group_members (group_id);
alter table group_members enable row level security;

-- Automated standalone-prediction engine. Additive columns on the existing
-- `predictions` table — the match-scoped templates and their unique index
-- above are untouched. These support the new non-match categories
-- ('season' league-winner/top-four/relegation/rivalry/milestone templates,
-- future 'topic' news-sourced predictions) that lib/predictionGeneration.ts
-- generates deterministically from standings + fd_player_stats.
alter table predictions add column if not exists related_team_id integer;
alter table predictions add column if not exists related_player_id integer;
alter table predictions add column if not exists season integer;
-- Template-specific extras that don't deserve their own column (e.g.
-- {"metric":"points","threshold":90} for a team milestone, or
-- {"rivalTeamId":123} for a "finish above rival" prediction).
alter table predictions add column if not exists params jsonb;
-- The generator's own duplicate guard for non-match predictions, e.g.
-- "team:57:PL:2026:league_winner" or "player:1125:PL:2026:goal_milestone:30"
-- — one deterministic string per distinct real-world question, checked
-- before insert and enforced here so a concurrent run can't double-insert.
alter table predictions add column if not exists dedupe_key text;
create unique index if not exists predictions_dedupe_key_idx on predictions (dedupe_key) where dedupe_key is not null;
-- Editorial "feature on homepage" flag — separate from genuine popularity
-- (participation-sorted), so Discover's Popular Football Debates section
-- can show curated picks without pretending they're the most-voted ones.
alter table predictions add column if not exists featured boolean not null default false;
-- Where this prediction came from. 'ai_news' is reserved for a later phase
-- (AI-assisted, news-sourced drafts requiring admin approval) — included
-- now purely so that phase doesn't need another migration.
alter table predictions drop constraint if exists predictions_source_check;
alter table predictions add column if not exists source text not null default 'template';
alter table predictions add constraint predictions_source_check
  check (source in ('template', 'manual', 'ai_news'));

-- Admin on/off switch per generation template, and a couple of tunables the
-- admin dashboard can change without a code deploy (how many candidates a
-- run considers, the minimum relevance score to publish).
create table if not exists prediction_templates (
  key text primary key,
  label text not null,
  category text not null,
  enabled boolean not null default true,
  max_per_run integer not null default 5,
  min_score numeric not null default 0,
  updated_at timestamptz not null default now()
);
alter table prediction_templates enable row level security;

-- One row per scheduled-generation invocation — "review failed generation
-- jobs" in the admin dashboard reads this, not application logs.
create table if not exists generation_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  templates_run text[] not null default '{}',
  generated_count integer not null default 0,
  skipped_count integer not null default 0,
  resolved_count integer not null default 0,
  errors jsonb not null default '[]'::jsonb
);
create index if not exists generation_runs_started_idx on generation_runs (started_at desc);
alter table generation_runs enable row level security;

-- Every admin write (manual prediction, feature toggle, void, template
-- enable/disable, exceptional-case resolution) logs here — "review
-- administrative audit logs" in the spec.
create table if not exists admin_audit_log (
  id bigint generated always as identity primary key,
  admin_user_id uuid references auth.users (id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  detail jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_log_created_idx on admin_audit_log (created_at desc);
alter table admin_audit_log enable row level security;

-- ---------------------------------------------------------------------
-- Sync pipeline integrity (idempotent match processing, run locking,
-- queue claiming). Additive only — nothing above this line is touched,
-- and fd_player_stats's existing columns/reads are untouched too; every
-- existing page that reads fd_player_stats keeps working unmodified.
-- ---------------------------------------------------------------------

-- Per-match, per-player, per-stat ledger of exactly what each finished
-- match has contributed to fd_player_stats. This is what makes
-- processing idempotent: lib/footballDataSync.ts's apply_match_stats()
-- below always upserts a match's row here (never blindly adds to it), so
-- reprocessing the same match twice nets a zero delta against
-- fd_player_stats instead of double-counting, and reprocessing a match
-- whose upstream data changed (a correction) applies only the difference.
-- One row per (match, player, stat type) — amount is the match's total
-- contribution to that stat (e.g. 2 if a player scored twice), not one
-- row per individual event.
create table if not exists fd_match_stat_events (
  match_id integer not null,
  player_id integer not null,
  stat_type text not null check (stat_type in ('appearance', 'goal', 'yellow_card', 'red_card')),
  amount integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (match_id, player_id, stat_type)
);
create index if not exists fd_match_stat_events_match_idx on fd_match_stat_events (match_id);
alter table fd_match_stat_events enable row level security;

-- One row per sync-tick invocation (cron or the admin "Run sync now"
-- button). The partial unique index below allows at most one row with
-- status = 'running' to exist at any time across the whole table — that's
-- the mutual-exclusion lock between the cron and a manual trigger (or two
-- overlapping cron entries): acquiring the lock is just "try to insert a
-- running row," and a concurrent attempt fails with a unique-violation
-- instead of actually running. lib/footballDataSync.ts reaps rows stuck
-- in 'running' past a timeout before attempting to acquire, so a crashed
-- or killed invocation can't permanently wedge the lock.
create table if not exists sync_runs (
  id bigint generated always as identity primary key,
  trigger text not null check (trigger in ('cron', 'manual')),
  full_squad boolean not null default false,
  status text not null default 'running' check (status in ('running', 'completed', 'failed')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  matches_processed integer not null default 0,
  errors jsonb not null default '[]'::jsonb,
  summary jsonb
);
create unique index if not exists sync_runs_single_running_idx on sync_runs ((1)) where status = 'running';
create index if not exists sync_runs_started_idx on sync_runs (started_at desc);
alter table sync_runs enable row level security;

-- Per-row claim lease on fd_sync_queue, so two overlapping invocations
-- (shouldn't happen given sync_runs's lock above, but this is belt and
-- suspenders — see claim_sync_queue_batch below) can't both grab and
-- double-process the same match. A claim with no accompanying
-- processed = true after claimed_minutes_stale minutes is assumed
-- abandoned (the process that claimed it died or hit the function
-- timeout) and becomes claimable again.
alter table fd_sync_queue add column if not exists claimed_at timestamptz;
alter table fd_sync_queue add column if not exists claimed_by text;
create index if not exists fd_sync_queue_claim_idx on fd_sync_queue (competition_code, processed, claimed_at) where not processed;

-- Atomically claims up to p_limit pending rows for one competition,
-- skipping any row currently claimed by another still-live invocation
-- (claimed_at within p_stale_minutes) but reclaiming anything older (an
-- abandoned claim). `for update skip locked` inside the subquery is the
-- standard Postgres "claim a work queue" idiom: concurrent callers never
-- block on each other and never receive the same row.
create or replace function claim_sync_queue_batch(
  p_competition_code text,
  p_limit integer,
  p_claim_id text,
  p_stale_minutes integer default 5
) returns setof fd_sync_queue as $$
  update fd_sync_queue
  set claimed_at = now(), claimed_by = p_claim_id
  where id in (
    select id from fd_sync_queue
    where competition_code = p_competition_code
      and processed = false
      and (claimed_at is null or claimed_at < now() - (p_stale_minutes || ' minutes')::interval)
    order by featured desc, id asc
    limit p_limit
    for update skip locked
  )
  returning *;
$$ language sql volatile;

-- Applies one match's computed per-player stat deltas. Everything here —
-- the ledger upsert, the fd_player_stats delta, and marking the queue row
-- processed — happens inside this function's single implicit transaction,
-- so a process dying mid-call rolls back the whole thing: either every
-- part of this match's contribution lands together, or none of it does.
-- That's what makes an interrupted job safe to just retry (the queue row
-- is still unprocessed, nothing was partially applied).
--
-- p_events is a JSON array of {player_id, player_name, stat_type, amount}
-- — one entry per (player, stat type) this match credits, already
-- aggregated (so a brace with 2 goals is one goal-event with amount 2).
-- Idempotency: re-running with the identical p_events for a match_id
-- already in the ledger computes delta = 0 for every entry (a true
-- no-op). Running with *different* p_events (a correction — e.g. a card
-- overturned upstream) applies only the difference from what's already
-- credited, and any (player, stat) this match used to credit but no
-- longer does gets its stale credit removed too.
create or replace function apply_match_stats(
  p_match_id integer,
  p_queue_id bigint,
  p_competition_code text,
  p_season integer,
  p_events jsonb
) returns void as $$
declare
  ev jsonb;
  v_stale record;
  v_player_id integer;
  v_player_name text;
  v_stat_type text;
  v_new_amount integer;
  v_old_amount integer;
  v_delta integer;
begin
  for ev in select * from jsonb_array_elements(p_events)
  loop
    v_player_id := (ev->>'player_id')::integer;
    v_player_name := ev->>'player_name';
    v_stat_type := ev->>'stat_type';
    v_new_amount := (ev->>'amount')::integer;

    select amount into v_old_amount
    from fd_match_stat_events
    where match_id = p_match_id and player_id = v_player_id and stat_type = v_stat_type;

    v_delta := v_new_amount - coalesce(v_old_amount, 0);

    insert into fd_match_stat_events (match_id, player_id, stat_type, amount, updated_at)
    values (p_match_id, v_player_id, v_stat_type, v_new_amount, now())
    on conflict (match_id, player_id, stat_type)
    do update set amount = excluded.amount, updated_at = now();

    if v_delta <> 0 then
      insert into fd_player_stats (competition_code, season, player_id, player_name, appearances, goals, yellow_cards, red_cards, updated_at)
      values (
        p_competition_code, p_season, v_player_id, coalesce(v_player_name, 'Unknown'),
        case when v_stat_type = 'appearance' then greatest(v_delta, 0) else 0 end,
        case when v_stat_type = 'goal' then greatest(v_delta, 0) else 0 end,
        case when v_stat_type = 'yellow_card' then greatest(v_delta, 0) else 0 end,
        case when v_stat_type = 'red_card' then greatest(v_delta, 0) else 0 end,
        now()
      )
      on conflict (competition_code, season, player_id) do update set
        appearances = greatest(fd_player_stats.appearances + case when v_stat_type = 'appearance' then v_delta else 0 end, 0),
        goals = greatest(fd_player_stats.goals + case when v_stat_type = 'goal' then v_delta else 0 end, 0),
        yellow_cards = greatest(fd_player_stats.yellow_cards + case when v_stat_type = 'yellow_card' then v_delta else 0 end, 0),
        red_cards = greatest(fd_player_stats.red_cards + case when v_stat_type = 'red_card' then v_delta else 0 end, 0),
        player_name = coalesce(v_player_name, fd_player_stats.player_name),
        updated_at = now();
    end if;
  end loop;

  -- Anything this match's ledger still shows as credited but that this
  -- run's fresh computation no longer includes gets zeroed out and the
  -- stale credit removed from fd_player_stats (the "correction" path).
  for v_stale in
    select s.player_id, s.stat_type, s.amount
    from fd_match_stat_events s
    where s.match_id = p_match_id
      and s.amount <> 0
      and not exists (
        select 1 from jsonb_array_elements(p_events) e
        where (e ->> 'player_id')::integer = s.player_id
          and e ->> 'stat_type' = s.stat_type
      )
  loop
    v_delta := -v_stale.amount;

    update fd_match_stat_events set amount = 0, updated_at = now()
    where match_id = p_match_id and player_id = v_stale.player_id and stat_type = v_stale.stat_type;

    update fd_player_stats set
      appearances = greatest(appearances + case when v_stale.stat_type = 'appearance' then v_delta else 0 end, 0),
      goals = greatest(goals + case when v_stale.stat_type = 'goal' then v_delta else 0 end, 0),
      yellow_cards = greatest(yellow_cards + case when v_stale.stat_type = 'yellow_card' then v_delta else 0 end, 0),
      red_cards = greatest(red_cards + case when v_stale.stat_type = 'red_card' then v_delta else 0 end, 0),
      updated_at = now()
    where competition_code = p_competition_code and season = p_season and player_id = v_stale.player_id;
  end loop;

  update fd_sync_queue set processed = true, processed_at = now(), claimed_at = null, claimed_by = null
  where id = p_queue_id;
end;
$$ language plpgsql volatile;

-- Read-only helper for the admin dashboard's integrity audit: counts
-- matches marked processed = true that have no corresponding
-- fd_match_stat_events rows at all — i.e. matches processed by the old
-- blind-increment code before this migration, never verified under the
-- new idempotent pipeline. Use the "Reconcile" action in /admin to requeue
-- them (safe — see app/admin/actions.ts's requeueForReconciliation).
create or replace function count_unverified_processed(p_competition_code text)
returns integer as $$
  select count(*)::integer
  from fd_sync_queue q
  where q.competition_code = p_competition_code
    and q.processed = true
    and not exists (
      select 1 from fd_match_stat_events e where e.match_id = q.match_id
    );
$$ language sql stable;

-- Private admin "User Analytics" dashboard (pre-launch marketing audit).
-- First-party only: a random per-browser visitor_id (see middleware.ts's
-- byt_vid cookie), never a third-party ad identifier. No raw user-agent,
-- no precise location, no page content — just enough to answer "where did
-- this visitor/signup come from and what did they do." Written exclusively
-- by app/api/track/route.ts and app/(auth)/actions.ts's signup(), both
-- using the service-role client — see lib/adminAnalytics.ts for every
-- read. RLS enabled with no policies, same convention as fd_sync_queue/
-- admin_audit_log/sync_runs above: only the service-role key can touch it.
create table if not exists analytics_events (
  id bigint generated always as identity primary key,
  visitor_id text not null,
  user_id uuid references auth.users (id) on delete set null,
  event_type text not null check (event_type in ('page_view', 'signup_completed', 'prediction_selected', 'engagement')),
  path text,
  referrer_host text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  device_type text check (device_type in ('mobile', 'desktop')),
  country text,
  -- Nullable, set only on 'engagement' rows — active-attention seconds
  -- measured client-side (components/EngagementTracker.tsx), clamped to
  -- [0, 14400] (4h) server-side in app/api/track/route.ts.
  engaged_seconds integer check (engaged_seconds is null or (engaged_seconds >= 0 and engaged_seconds <= 14400)),
  -- Tagging, not dropping: both stay NULL for every row recorded before
  -- this distinction existed, which every query below treats as "neither"
  -- so historical totals are preserved rather than silently reclassified.
  -- is_admin = lib/admin.ts's isAdminEmail on the signed-in user, always
  -- excluded from customer-facing metrics. is_internal = the admin's own
  -- opt-in byt_internal cookie (lib/admin.ts's isInternalTraffic) — a
  -- second, optional exclusion the dashboard's include/exclude toggle
  -- controls, for QA/testing from a non-admin account or while logged out.
  is_admin boolean,
  is_internal boolean,
  created_at timestamptz not null default now()
);
-- Additive columns for a table that may already exist in production from
-- the previous (pre-tagging) version of this schema.
alter table analytics_events add column if not exists engaged_seconds integer;
alter table analytics_events add column if not exists is_admin boolean;
alter table analytics_events add column if not exists is_internal boolean;
alter table analytics_events drop constraint if exists analytics_events_engaged_seconds_check;
alter table analytics_events add constraint analytics_events_engaged_seconds_check
  check (engaged_seconds is null or (engaged_seconds >= 0 and engaged_seconds <= 14400));
alter table analytics_events drop constraint if exists analytics_events_event_type_check;
alter table analytics_events add constraint analytics_events_event_type_check
  check (event_type in ('page_view', 'signup_completed', 'prediction_selected', 'engagement'));
create index if not exists analytics_events_created_idx on analytics_events (created_at);
create index if not exists analytics_events_visitor_idx on analytics_events (visitor_id, created_at);
create index if not exists analytics_events_user_idx on analytics_events (user_id, created_at);
create index if not exists analytics_events_type_idx on analytics_events (event_type, created_at);
-- Speeds up the common "customer traffic only" filter every read-side
-- function below applies by default.
create index if not exists analytics_events_customer_idx on analytics_events (created_at)
  where coalesce(is_admin, false) = false and coalesce(is_internal, false) = false;
alter table analytics_events enable row level security;

-- Sessionizes page_view events at read time instead of maintaining a
-- separate sessions table on every request (keeps writes to one insert per
-- page view). A new session starts whenever the gap since that visitor's
-- previous event exceeds 30 minutes — the standard web-analytics default.
-- Keyed by visitor_id (not user_id) so a session spans anonymous browsing
-- before a signup too; lib/adminAnalytics.ts groups by user_id separately
-- where it needs "did this specific registered user return."
drop function if exists sessionize_analytics(timestamptz, timestamptz);
create or replace function sessionize_analytics(p_from timestamptz, p_to timestamptz, p_include_internal boolean default false)
returns table (visitor_id text, session_start timestamptz, session_end timestamptz) as $$
  with ordered as (
    select
      e.visitor_id,
      e.created_at,
      lag(e.created_at) over (partition by e.visitor_id order by e.created_at) as prev_at
    from analytics_events e
    where e.event_type = 'page_view' and e.created_at >= p_from and e.created_at < p_to
      and coalesce(e.is_admin, false) = false
      and (p_include_internal or coalesce(e.is_internal, false) = false)
  ),
  marked as (
    select
      visitor_id,
      created_at,
      case when prev_at is null or created_at - prev_at > interval '30 minutes' then 1 else 0 end as is_new_session
    from ordered
  ),
  grouped as (
    select
      visitor_id,
      created_at,
      sum(is_new_session) over (partition by visitor_id order by created_at) as session_seq
    from marked
  )
  select visitor_id, min(created_at) as session_start, max(created_at) as session_end
  from grouped
  group by visitor_id, session_seq;
$$ language sql stable;

-- Range-wide distinct-visitor count — Supabase's JS client only exposes
-- row counts, not a DISTINCT count, so this one needs a real query. Kept
-- separate from sessionize_analytics() above since most callers just need
-- the number, not the per-session rows.
drop function if exists analytics_unique_visitors(timestamptz, timestamptz);
create or replace function analytics_unique_visitors(p_from timestamptz, p_to timestamptz, p_include_internal boolean default false)
returns integer as $$
  select count(distinct visitor_id)::integer
  from analytics_events
  where created_at >= p_from and created_at < p_to
    and coalesce(is_admin, false) = false
    and (p_include_internal or coalesce(is_internal, false) = false);
$$ language sql stable;

-- Total page_view rows (not distinct visitors) in range — satisfies
-- "distinguish unique visitors, sessions and pageviews."
create or replace function analytics_pageview_count(p_from timestamptz, p_to timestamptz, p_include_internal boolean default false)
returns integer as $$
  select count(*)::integer
  from analytics_events
  where event_type = 'page_view' and created_at >= p_from and created_at < p_to
    and coalesce(is_admin, false) = false
    and (p_include_internal or coalesce(is_internal, false) = false);
$$ language sql stable;

-- Distinct visitors who hit any path under one of the given prefixes in
-- range — backs the conversion funnel's "prediction viewed" (prefixes
-- '/matches/' and '/predictions/') and "registration started" ('/signup')
-- steps without a dedicated query for each.
drop function if exists analytics_path_visitors(timestamptz, timestamptz, text[]);
create or replace function analytics_path_visitors(p_from timestamptz, p_to timestamptz, p_path_prefixes text[], p_include_internal boolean default false)
returns integer as $$
  select count(distinct visitor_id)::integer
  from analytics_events
  where event_type = 'page_view' and created_at >= p_from and created_at < p_to
    and exists (select 1 from unnest(p_path_prefixes) prefix where path like prefix || '%')
    and coalesce(is_admin, false) = false
    and (p_include_internal or coalesce(is_internal, false) = false);
$$ language sql stable;

-- Distinct visitors who fired a given event_type in range — backs the
-- conversion funnel's "Prediction selected" step (event_type =
-- 'prediction_selected', fired by components/predictions/VoteButtons.tsx
-- on every vote-button tap, guest or authenticated).
create or replace function analytics_event_type_visitors(p_from timestamptz, p_to timestamptz, p_event_type text, p_include_internal boolean default false)
returns integer as $$
  select count(distinct visitor_id)::integer
  from analytics_events
  where event_type = p_event_type and created_at >= p_from and created_at < p_to
    and coalesce(is_admin, false) = false
    and (p_include_internal or coalesce(is_internal, false) = false);
$$ language sql stable;

-- One day-bucketed visitor/pageview series for the admin dashboard's chart
-- — weekly/monthly views are just this same series re-bucketed in JS
-- (lib/adminAnalytics.ts), so there's only one query to keep efficient.
drop function if exists daily_visitor_counts(timestamptz, timestamptz);
create or replace function daily_visitor_counts(p_from timestamptz, p_to timestamptz, p_include_internal boolean default false)
returns table (day date, visitors integer, pageviews integer) as $$
  select
    date_trunc('day', created_at)::date as day,
    count(distinct visitor_id)::integer as visitors,
    count(*)::integer as pageviews
  from analytics_events
  where event_type = 'page_view' and created_at >= p_from and created_at < p_to
    and coalesce(is_admin, false) = false
    and (p_include_internal or coalesce(is_internal, false) = false)
  group by 1
  order by 1;
$$ language sql stable;

-- Per-session active-engagement seconds — joins engagement pings
-- (event_type = 'engagement', components/EngagementTracker.tsx) back onto
-- the sessions sessionize_analytics() already computes. A small 2-minute
-- buffer on the session end covers the engagement beacon's final flush
-- landing slightly after the session's last page view. Powers
-- "avgEngagedSecondsPerSession" — a true active-attention measure,
-- distinct from the old gap-based "session duration" (which only measured
-- time between first/last page view and so undercounted a single-page,
-- long-dwell session).
create or replace function session_engagement(p_from timestamptz, p_to timestamptz, p_include_internal boolean default false)
returns table (visitor_id text, session_start timestamptz, session_end timestamptz, engaged_seconds numeric) as $$
  with sessions as (
    select * from sessionize_analytics(p_from, p_to, p_include_internal)
  ),
  engagement as (
    select visitor_id, created_at, engaged_seconds as secs
    from analytics_events
    where event_type = 'engagement' and created_at >= p_from and created_at < p_to + interval '10 minutes'
      and coalesce(is_admin, false) = false
      and (p_include_internal or coalesce(is_internal, false) = false)
  )
  select
    s.visitor_id,
    s.session_start,
    s.session_end,
    coalesce(sum(e.secs) filter (
      where e.created_at >= s.session_start and e.created_at <= s.session_end + interval '2 minutes'
    ), 0) as engaged_seconds
  from sessions s
  left join engagement e on e.visitor_id = s.visitor_id
  group by s.visitor_id, s.session_start, s.session_end;
$$ language sql stable;

-- Top-15 breakdown for one dimension at a time (referrer host, UTM source/
-- campaign, device, country, or path) — one function instead of five
-- near-identical ones. p_dimension is matched against a fixed whitelist
-- below, so the dynamic column name is never taken from the argument
-- itself; p_from/p_to/the literal fallback are interpolated with %L
-- (Postgres-escaped), not string-pasted. Called only from server code
-- (lib/adminAnalytics.ts), never with client input.
drop function if exists analytics_breakdown(timestamptz, timestamptz, text);
create or replace function analytics_breakdown(p_from timestamptz, p_to timestamptz, p_dimension text, p_include_internal boolean default false)
returns table (value text, count integer) as $$
declare
  v_column text;
begin
  v_column := case p_dimension
    when 'referrer' then 'referrer_host'
    when 'utm_source' then 'utm_source'
    when 'utm_campaign' then 'utm_campaign'
    when 'device' then 'device_type'
    when 'country' then 'country'
    when 'path' then 'path'
    else null
  end;
  if v_column is null then
    raise exception 'invalid analytics_breakdown dimension: %', p_dimension;
  end if;
  return query execute format(
    'select coalesce(%I, %L)::text as value, count(*)::integer as count
     from analytics_events
     where event_type = %L and created_at >= %L and created_at < %L
       and coalesce(is_admin, false) = false
       and (%L::boolean or coalesce(is_internal, false) = false)
     group by 1 order by 2 desc limit 15',
    v_column, 'direct / unknown', 'page_view', p_from, p_to, p_include_internal
  );
end;
$$ language plpgsql stable;

-- D1/D7/D30 retention, called once per offset. Cohort = users who signed
-- up in range AND have had at least p_day_offset full days to come back
-- (otherwise a just-signed-up user would count as "not retained" simply
-- because day N hasn't happened yet). Retained = signed in/voted/chatted/
-- was tracked at all on exactly calendar day signup+N. Activity sources are
-- unioned so a user counts as retained from any kind of real activity, not
-- just a page view.
drop function if exists retention_cohort(timestamptz, timestamptz, integer);
create or replace function retention_cohort(
  p_from timestamptz,
  p_to timestamptz,
  p_day_offset integer,
  p_exclude_user_ids uuid[] default '{}',
  p_include_internal boolean default false
)
returns table (cohort_size integer, retained integer) as $$
  with cohort as (
    select user_id, created_at as signup_at
    from user_profiles
    where created_at >= p_from and created_at < p_to
      and created_at <= now() - (p_day_offset || ' days')::interval
      and not (user_id = any(p_exclude_user_ids))
  ),
  activity as (
    select user_id, created_at from analytics_events
    where user_id is not null
      and coalesce(is_admin, false) = false
      and (p_include_internal or coalesce(is_internal, false) = false)
    union all
    select user_id, created_at from prediction_votes where not (user_id = any(p_exclude_user_ids))
    union all
    select user_id, created_at from chat_messages where not (user_id = any(p_exclude_user_ids))
  )
  select
    (select count(*) from cohort)::integer as cohort_size,
    (
      select count(*) from cohort c
      where exists (
        select 1 from activity a
        where a.user_id = c.user_id
          and a.created_at >= c.signup_at + (p_day_offset || ' days')::interval
          and a.created_at <  c.signup_at + ((p_day_offset + 1) || ' days')::interval
      )
    )::integer as retained;
$$ language sql stable;

-- Per-user session count (same 30-minute-gap rule as sessionize_analytics,
-- grouped by user_id instead of visitor_id so it spans devices once
-- logged in) — backs the registered-user activity table's "sessions"
-- column. Takes an explicit id list rather than a date range since that
-- table is a roster of specific users, not a range aggregate.
create or replace function user_session_counts(p_user_ids uuid[])
returns table (user_id uuid, sessions integer) as $$
  with ordered as (
    select
      e.user_id,
      e.created_at,
      lag(e.created_at) over (partition by e.user_id order by e.created_at) as prev_at
    from analytics_events e
    where e.user_id = any(p_user_ids) and e.event_type = 'page_view'
  )
  select user_id, count(*) filter (where prev_at is null or created_at - prev_at > interval '30 minutes')::integer as sessions
  from ordered
  group by user_id;
$$ language sql stable;
