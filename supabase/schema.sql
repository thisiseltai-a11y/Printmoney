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
  city text,
  created_at timestamptz not null default now()
);
create index if not exists waitlist_created_idx on waitlist (created_at desc);

-- All writes go through the service-role key (see lib/supabase.ts), which
-- bypasses RLS — enabled anyway so no other key/role can read signups.
alter table waitlist enable row level security;
