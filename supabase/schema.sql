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
