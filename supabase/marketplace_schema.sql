-- LocalHub marketplace pivot — additive schema, same Supabase project as
-- the existing football product (see supabase/schema.sql for that
-- product's tables, left completely untouched by this file).
--
-- Kept in its own file rather than appended to schema.sql because this is
-- a genuinely different product on a shared database, not an evolution of
-- the football schema — a future reader shouldn't have to wade through
-- prediction/arena tables to find the marketplace ones, or vice versa.
-- Same conventions as schema.sql throughout: `if not exists`/
-- `create or replace`/`drop ... if exists` everywhere so this file is safe
-- to re-run; RLS enabled on every table; service-role-only (no policies)
-- except `messages`, `notifications` and `conversations`, which need real
-- per-row policies because their UIs read directly via Supabase Realtime
-- with the anon/authenticated key instead of round-tripping through a
-- server route for every read.
--
-- Nothing in this file drops or alters a football-product table. Nothing
-- in this file is a destructive migration.

-- ── Industries & categories ─────────────────────────────────────────────
-- Admin-editable, not hardcoded — "activate new industries/categories
-- without rebuilding the platform." Only 'cleaning' is enabled at launch.
create table if not exists industries (
  id bigint generated always as identity primary key,
  key text not null unique,
  name text not null,
  enabled boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
alter table industries enable row level security;

create table if not exists categories (
  id bigint generated always as identity primary key,
  industry_id bigint not null references industries (id) on delete cascade,
  key text not null,
  name text not null,
  sort_order integer not null default 0,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists categories_industry_key_idx on categories (industry_id, key);
alter table categories enable row level security;

-- Declarative metadata describing what a future industry's request form
-- should collect (section 22's "yard size and service type" example) —
-- informational/admin-reference only in this MVP. Cleaning's actual
-- posting form (app/post-request) is hand-built against cleaning_requests'
-- typed columns below, not dynamically rendered from this table yet;
-- wiring a generic form renderer to this is the real work a second
-- industry would need, intentionally not built until there's a second
-- industry to prove it against.
create table if not exists category_fields (
  id bigint generated always as identity primary key,
  category_id bigint not null references categories (id) on delete cascade,
  field_key text not null,
  field_type text not null check (field_type in ('text', 'textarea', 'select', 'number', 'date', 'boolean', 'photos')),
  label text not null,
  options jsonb,
  required boolean not null default false,
  sort_order integer not null default 0
);
create unique index if not exists category_fields_category_key_idx on category_fields (category_id, field_key);
alter table category_fields enable row level security;

-- ── Launch markets ──────────────────────────────────────────────────────
-- Admin-managed, not a hard gate on who can post/register — just what's
-- actively marketed, per section 17.
create table if not exists markets (
  id bigint generated always as identity primary key,
  name text not null,
  state text not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
alter table markets enable row level security;

-- ── ZIP centroids (distance matching, no geocoding API) ─────────────────
-- Seeded below with a SMALL set of approximate South Florida city-center
-- coordinates for development/launch testing — see the seed block's own
-- comment. Replace with a complete, verified US ZIP centroid dataset
-- (e.g. the Census Bureau's Gazetteer ZCTA file, or a reputable free ZIP
-- database) before relying on this for real nationwide distance
-- calculations — same table/columns, just better rows.
create table if not exists zip_centroids (
  zip text primary key,
  lat double precision not null,
  lng double precision not null,
  city text,
  state text
);
alter table zip_centroids enable row level security;

-- Haversine distance in miles — used both for the opportunity feed's
-- "distance from the business" sort and for notification matching
-- (lib/marketplaceMatching.ts). 3958.8 = Earth's mean radius in miles.
create or replace function distance_miles(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision as $$
  select 3958.8 * 2 * asin(sqrt(
    sin(radians(lat2 - lat1) / 2) ^ 2 +
    cos(radians(lat1)) * cos(radians(lat2)) * sin(radians(lng2 - lng1) / 2) ^ 2
  ));
$$ language sql immutable strict;

-- ── Business profiles ───────────────────────────────────────────────────
-- One optional business profile per auth user — a login can hold both a
-- consumer identity (user_profiles, already exists) and a business
-- profile at the same time, per section 16.
create table if not exists business_profiles (
  id bigint generated always as identity primary key,
  user_id uuid not null unique references auth.users (id) on delete cascade,
  business_name text not null,
  description text,
  zip text,
  lat double precision,
  lng double precision,
  service_radius_miles integer not null default 15,
  category_ids bigint[] not null default '{}',
  logo_url text,
  cover_url text,
  website text,
  verification_status text not null default 'unverified' check (verification_status in ('unverified', 'verified')),
  created_at timestamptz not null default now()
);
create index if not exists business_profiles_user_idx on business_profiles (user_id);
create index if not exists business_profiles_categories_idx on business_profiles using gin (category_ids);
-- Added after the table's initial creation — `create table if not exists`
-- above won't retrofit a column onto an already-existing table, so this
-- runs on every apply and is a no-op once the column exists.
alter table business_profiles add column if not exists cover_url text;
alter table business_profiles enable row level security;
-- Public read (directory browsing without login) — never exposes
-- anything private, since every column here is meant to be public-facing.
drop policy if exists business_profiles_public_read on business_profiles;
create policy business_profiles_public_read on business_profiles for select using (true);

create table if not exists business_portfolio_photos (
  id bigint generated always as identity primary key,
  business_id bigint not null references business_profiles (id) on delete cascade,
  url text not null,
  sort_order integer not null default 0
);
alter table business_portfolio_photos enable row level security;
drop policy if exists business_portfolio_photos_public_read on business_portfolio_photos;
create policy business_portfolio_photos_public_read on business_portfolio_photos for select using (true);

-- Public bucket for business logos/cover images/portfolio photos. Every
-- upload goes through a server action using the service-role client
-- (lib/businessMedia.ts) — never a direct client upload — so there's no
-- INSERT policy here, only public read, matching the public-read pattern
-- on the tables above.
insert into storage.buckets (id, name, public)
values ('business-media', 'business-media', true)
on conflict (id) do nothing;
drop policy if exists business_media_public_read on storage.objects;
create policy business_media_public_read on storage.objects for select using (bucket_id = 'business-media');

-- ── Cleaning requests ────────────────────────────────────────────────────
create table if not exists cleaning_requests (
  id bigint generated always as identity primary key,
  consumer_id uuid not null references auth.users (id) on delete cascade,
  category_id bigint not null references categories (id),
  zip text not null,
  lat double precision,
  lng double precision,
  property_type text,
  bedrooms integer,
  bathrooms integer,
  frequency text not null check (frequency in ('one_time', 'weekly', 'biweekly', 'monthly', 'not_sure')),
  preferred_date text,
  budget_cents integer,
  open_to_quotes boolean not null default false,
  details text,
  status text not null default 'active' check (status in ('active', 'pending_reconfirmation', 'completed', 'closed', 'expired')),
  published_at timestamptz not null default now(),
  last_confirmed_at timestamptz not null default now(),
  closes_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists cleaning_requests_status_idx on cleaning_requests (status, published_at desc);
create index if not exists cleaning_requests_consumer_idx on cleaning_requests (consumer_id);
create index if not exists cleaning_requests_category_idx on cleaning_requests (category_id);
alter table cleaning_requests enable row level security;
-- Public read for ACTIVE requests only (the opportunity feed and shareable
-- request links both need this without a login) — never exposes
-- consumer_id's real identity beyond the uuid already required to join
-- against user_profiles for a display name, and never exposes contact info
-- since none is stored on this table at all.
drop policy if exists cleaning_requests_public_read_active on cleaning_requests;
create policy cleaning_requests_public_read_active on cleaning_requests for select using (status = 'active');
-- The owning consumer can always read their own request regardless of
-- status (so their own "closed"/"completed" requests still show on their
-- profile/manage screen).
drop policy if exists cleaning_requests_owner_read on cleaning_requests;
create policy cleaning_requests_owner_read on cleaning_requests for select using (consumer_id = auth.uid());

create table if not exists request_photos (
  id bigint generated always as identity primary key,
  request_id bigint not null references cleaning_requests (id) on delete cascade,
  url text not null,
  sort_order integer not null default 0
);
alter table request_photos enable row level security;
drop policy if exists request_photos_public_read on request_photos;
create policy request_photos_public_read on request_photos for select using (
  exists (select 1 from cleaning_requests r where r.id = request_photos.request_id and r.status = 'active')
  or exists (select 1 from cleaning_requests r where r.id = request_photos.request_id and r.consumer_id = auth.uid())
);

-- ── Conversations & messages ─────────────────────────────────────────────
-- One conversation row per unique (request, business) pair — this is the
-- "conversation allowance" unit, never a per-message one. Whoever sends
-- the first message sets initiated_by; unlocked_at is set the moment the
-- *other* party (the one whose allowance is being spent, per
-- platform_settings' monetization mode) actually consumes it — see
-- lib/messaging.ts, never set directly by a client.
create table if not exists conversations (
  id bigint generated always as identity primary key,
  request_id bigint not null references cleaning_requests (id) on delete cascade,
  consumer_id uuid not null references auth.users (id) on delete cascade,
  business_id bigint not null references business_profiles (id) on delete cascade,
  initiated_by text not null check (initiated_by in ('business', 'consumer')),
  unlocked_at timestamptz,
  -- Self-reported by the business ("mark this customer acquired") — there
  -- is no reliable automatic signal for a real-world booking, so the admin
  -- funnel labels anything counted from this column as self-reported, not
  -- inferred (section 18's "distinguish confirmed from inferred").
  customer_acquired_at timestamptz,
  created_at timestamptz not null default now(),
  unique (request_id, business_id)
);
create index if not exists conversations_consumer_idx on conversations (consumer_id);
create index if not exists conversations_business_idx on conversations (business_id);
alter table conversations enable row level security;
-- Realtime needs direct client reads of "my conversations" (for the inbox
-- list); writes (creating a conversation, unlocking it, marking acquired)
-- all go through lib/messaging.ts's service-role calls so the allowance
-- check can never be bypassed client-side.
drop policy if exists conversations_select_participants on conversations;
create policy conversations_select_participants on conversations for select using (
  consumer_id = auth.uid()
  or exists (select 1 from business_profiles bp where bp.id = conversations.business_id and bp.user_id = auth.uid())
);

-- Named marketplace_messages, not messages: this Supabase project has been
-- reused across unrelated product pivots (this repo's own history shows a
-- prior "WorthCars" car-marketplace iteration), and a plain "messages"
-- table already exists in it with a different, incompatible schema. Never
-- touch that table — this one is namespaced to avoid any collision with it.
create table if not exists marketplace_messages (
  id bigint generated always as identity primary key,
  conversation_id bigint not null references conversations (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists marketplace_messages_conversation_idx on marketplace_messages (conversation_id, created_at);
alter table marketplace_messages enable row level security;
-- Same reasoning as chat_messages elsewhere in this app (schema.sql): a
-- public-enough SELECT policy so the inbox can subscribe directly via
-- Realtime, but every INSERT goes through the service-role client in
-- lib/messaging.ts so the allowance deduction on a conversation's first
-- message can't be skipped by writing straight to the table.
drop policy if exists marketplace_messages_select_participants on marketplace_messages;
create policy marketplace_messages_select_participants on marketplace_messages for select using (
  exists (
    select 1 from conversations c
    join business_profiles bp on bp.id = c.business_id
    where c.id = marketplace_messages.conversation_id
      and (c.consumer_id = auth.uid() or bp.user_id = auth.uid())
  )
);

create table if not exists saved_opportunities (
  id bigint generated always as identity primary key,
  business_id bigint not null references business_profiles (id) on delete cascade,
  request_id bigint not null references cleaning_requests (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (business_id, request_id)
);
alter table saved_opportunities enable row level security;
drop policy if exists saved_opportunities_owner on saved_opportunities;
create policy saved_opportunities_owner on saved_opportunities for select using (
  exists (select 1 from business_profiles bp where bp.id = saved_opportunities.business_id and bp.user_id = auth.uid())
);

-- ── Notifications ────────────────────────────────────────────────────────
-- Named marketplace_notifications, not notifications: this Supabase
-- project has been reused across unrelated product pivots (this repo's own
-- history shows a prior "WorthCars" car-marketplace iteration), and a
-- plain "notifications" table already exists in it with a different,
-- incompatible schema (a boolean "read" column instead of "read_at").
-- Never touch that table — this one is namespaced to avoid any collision.
create table if not exists marketplace_notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists marketplace_notifications_user_idx on marketplace_notifications (user_id, created_at desc);
alter table marketplace_notifications enable row level security;
drop policy if exists marketplace_notifications_select_own on marketplace_notifications;
create policy marketplace_notifications_select_own on marketplace_notifications for select using (user_id = auth.uid());
drop policy if exists marketplace_notifications_update_own on marketplace_notifications;
create policy marketplace_notifications_update_own on marketplace_notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists notification_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  digest_frequency text not null default 'daily' check (digest_frequency in ('instant', 'daily')),
  email_enabled boolean not null default true,
  unsubscribed_at timestamptz
);
alter table notification_preferences enable row level security;

-- Per business: when the 7-day complimentary instant-notification trial
-- started. Starts at the FIRST matched opportunity, not at registration
-- (section 14) — notification_matcher.ts sets trial_started_at the first
-- time it finds a match for a business with no row yet.
create table if not exists notification_trials (
  business_id bigint primary key references business_profiles (id) on delete cascade,
  trial_started_at timestamptz,
  first_opportunity_matched_at timestamptz
);
alter table notification_trials enable row level security;

-- ── Subscriptions (schema + entitlements are real; Stripe is stubbed) ───
create table if not exists subscription_plans (
  id bigint generated always as identity primary key,
  key text not null unique,
  name text not null,
  price_cents integer not null,
  monthly_conversation_allowance integer not null,
  features jsonb not null default '[]',
  sort_order integer not null default 0,
  enabled boolean not null default true
);
alter table subscription_plans enable row level security;
drop policy if exists subscription_plans_public_read on subscription_plans;
create policy subscription_plans_public_read on subscription_plans for select using (enabled = true);

create table if not exists business_subscriptions (
  business_id bigint primary key references business_profiles (id) on delete cascade,
  plan_id bigint not null references subscription_plans (id),
  status text not null default 'active' check (status in ('active', 'canceled', 'past_due')),
  current_period_end timestamptz,
  stripe_customer_id text,
  stripe_subscription_id text,
  -- Founding-business comp access (section 13): set plan_id to the comp
  -- plan and complimentary_until to the expiry; lib/subscriptions.ts's
  -- getEffectivePlan() falls back to the Free plan once this has lapsed
  -- and there's no real stripe_subscription_id, with no cron sweep needed.
  complimentary_until timestamptz,
  granted_by_admin_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table business_subscriptions enable row level security;

create table if not exists conversation_usage (
  business_id bigint not null references business_profiles (id) on delete cascade,
  month text not null,
  used_count integer not null default 0,
  primary key (business_id, month)
);
alter table conversation_usage enable row level security;

-- Atomic conversation-allowance consume: a single UPDATE with a WHERE
-- guard is one statement, so Postgres's row lock serializes concurrent
-- callers for the same (business_id, month) — the second caller's UPDATE
-- blocks until the first commits, then re-reads the already-incremented
-- used_count, so two simultaneous requests can't both slip through at
-- the limit (lib/messaging.ts's tryConsumeAllowance used to do a
-- read-then-write in application code, which could not guarantee this).
create or replace function consume_conversation_allowance(p_business_id bigint, p_month text, p_limit integer)
returns boolean as $$
declare
  v_used integer;
begin
  insert into conversation_usage (business_id, month, used_count)
  values (p_business_id, p_month, 0)
  on conflict (business_id, month) do nothing;

  update conversation_usage
  set used_count = used_count + 1
  where business_id = p_business_id
    and month = p_month
    and used_count < p_limit
  returning used_count into v_used;

  return v_used is not null;
end;
$$ language plpgsql;

-- Accounts created while browsing with the internal-traffic cookie set
-- (lib/admin.ts's INTERNAL_TRAFFIC_COOKIE) or signing up with an admin
-- email — lets the admin funnel (lib/adminMarketplace.ts) exclude test
-- activity from every table that doesn't carry its own is_internal
-- column, by excluding rows owned by these user ids.
create table if not exists internal_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table internal_users enable row level security;

-- ── Platform-wide admin-togglable settings ──────────────────────────────
-- One row per key instead of a table per setting — incoming-message
-- monetization mode ('A'/'B'), request expiry window, reconfirmation
-- interval, notification frequency caps, etc. Read via
-- lib/platformSettings.ts, never hardcoded in UI.
create table if not exists platform_settings (
  key text primary key,
  value jsonb not null
);
alter table platform_settings enable row level security;

-- ── Seed data ────────────────────────────────────────────────────────────
insert into industries (key, name, enabled, sort_order) values ('cleaning', 'Cleaning', true, 0)
  on conflict (key) do nothing;

insert into categories (industry_id, key, name, sort_order)
select i.id, c.key, c.name, c.sort_order
from industries i,
  (values
    ('standard', 'Standard house cleaning', 0),
    ('deep', 'Deep cleaning', 1),
    ('recurring', 'Recurring cleaning', 2),
    ('move_in', 'Move-in cleaning', 3),
    ('move_out', 'Move-out cleaning', 4),
    ('apartment', 'Apartment cleaning', 5),
    ('airbnb', 'Airbnb & vacation rental cleaning', 6),
    ('post_construction', 'Post-construction cleaning', 7),
    ('office', 'Office cleaning', 8),
    ('other', 'Other cleaning services', 9)
  ) as c(key, name, sort_order)
where i.key = 'cleaning'
on conflict (industry_id, key) do nothing;

insert into markets (name, state, enabled) values
  ('Broward County', 'FL', true),
  ('Miami-Dade County', 'FL', true),
  ('Palm Beach County', 'FL', true)
on conflict do nothing;

insert into subscription_plans (key, name, price_cents, monthly_conversation_allowance, features, sort_order) values
  ('free', 'Free', 0, 5, '["Public business profile","Unlimited opportunity browsing","5 new customer conversations/month","Unlimited messaging in unlocked conversations","Saved opportunities","Basic dashboard","Daily opportunity digest"]', 0),
  ('pro', 'Pro', 2999, 30, '["Everything in Free","30 new customer conversations/month","Instant opportunity alerts","Advanced filters","Business analytics","Enhanced opportunity management"]', 1),
  ('business', 'Business', 7999, 100, '["Everything in Pro","100 new customer conversations/month","Multiple service areas","Advanced analytics"]', 2)
on conflict (key) do nothing;

insert into platform_settings (key, value) values
  ('incoming_message_monetization_mode', '"A"'),
  ('request_expiry_days', '30'),
  ('reconfirmation_interval_days', '14'),
  ('notification_trial_days', '7'),
  ('free_conversation_notification_frequency', '"daily"')
on conflict (key) do nothing;

-- Approximate South Florida city-center coordinates for development and
-- launch testing ONLY — these are city centroids reused across every ZIP
-- in that city, not verified per-ZIP precision. Replace with a complete,
-- verified US ZIP centroid dataset before trusting this for real
-- production distance calculations (see the table comment above).
insert into zip_centroids (zip, lat, lng, city, state) values
  ('33301', 26.1224, -80.1373, 'Fort Lauderdale', 'FL'),
  ('33304', 26.1377, -80.1282, 'Fort Lauderdale', 'FL'),
  ('33308', 26.1795, -80.1121, 'Fort Lauderdale', 'FL'),
  ('33311', 26.1486, -80.1659, 'Fort Lauderdale', 'FL'),
  ('33312', 26.1004, -80.1659, 'Fort Lauderdale', 'FL'),
  ('33313', 26.1584, -80.2141, 'Lauderhill', 'FL'),
  ('33317', 26.1197, -80.2141, 'Plantation', 'FL'),
  ('33321', 26.1917, -80.2601, 'Tamarac', 'FL'),
  ('33322', 26.1397, -80.2401, 'Plantation', 'FL'),
  ('33324', 26.1197, -80.2501, 'Plantation', 'FL'),
  ('33325', 26.1197, -80.2801, 'Plantation', 'FL'),
  ('33326', 26.1097, -80.3401, 'Davie', 'FL'),
  ('33328', 26.0697, -80.3001, 'Davie', 'FL'),
  ('33330', 26.0597, -80.3401, 'Davie', 'FL'),
  ('33331', 26.0497, -80.3001, 'Davie', 'FL'),
  ('33332', 26.0497, -80.3601, 'Weston', 'FL'),
  ('33351', 26.1797, -80.2401, 'Lauderhill', 'FL'),
  ('33060', 26.2379, -80.1248, 'Pompano Beach', 'FL'),
  ('33062', 26.2379, -80.1048, 'Pompano Beach', 'FL'),
  ('33063', 26.2679, -80.2048, 'Pompano Beach', 'FL'),
  ('33064', 26.2879, -80.1248, 'Pompano Beach', 'FL'),
  ('33066', 26.2179, -80.2348, 'Pompano Beach', 'FL'),
  ('33067', 26.2979, -80.2348, 'Coral Springs', 'FL'),
  ('33071', 26.2712, -80.2706, 'Coral Springs', 'FL'),
  ('33073', 26.2979, -80.2448, 'Coral Springs', 'FL'),
  ('33065', 26.2412, -80.2606, 'Coral Springs', 'FL'),
  ('33068', 26.2079, -80.1848, 'Pompano Beach', 'FL'),
  ('33009', 26.0112, -80.1495, 'Hollywood', 'FL'),
  ('33019', 26.0112, -80.1195, 'Hollywood', 'FL'),
  ('33020', 26.0112, -80.1695, 'Hollywood', 'FL'),
  ('33021', 26.0278, -80.1895, 'Hollywood', 'FL'),
  ('33023', 25.9978, -80.1995, 'Hollywood', 'FL'),
  ('33024', 26.0278, -80.2295, 'Pembroke Pines', 'FL'),
  ('33025', 26.0078, -80.2963, 'Pembroke Pines', 'FL'),
  ('33026', 25.9878, -80.2563, 'Pembroke Pines', 'FL'),
  ('33027', 25.9578, -80.2963, 'Pembroke Pines', 'FL'),
  ('33028', 25.9978, -80.3363, 'Pembroke Pines', 'FL'),
  ('33029', 25.9678, -80.3263, 'Pembroke Pines', 'FL'),
  ('33023', 25.9861, -80.2322, 'Miramar', 'FL'),
  ('33323', 26.1369, -80.3066, 'Sunrise', 'FL'),
  ('33441', 26.3184, -80.0998, 'Deerfield Beach', 'FL'),
  ('33442', 26.3084, -80.1198, 'Deerfield Beach', 'FL'),
  ('33319', 26.1659, -80.2131, 'Lauderdale Lakes', 'FL'),
  ('33309', 26.1709, -80.1526, 'Oakland Park', 'FL'),
  ('33334', 26.1854, -80.1626, 'Oakland Park', 'FL'),
  ('33305', 26.1554, -80.1442, 'Wilton Manors', 'FL'),
  ('33432', 26.3683, -80.1289, 'Boca Raton', 'FL'),
  ('33433', 26.3583, -80.1489, 'Boca Raton', 'FL'),
  ('33434', 26.3883, -80.1689, 'Boca Raton', 'FL'),
  ('33486', 26.3383, -80.1089, 'Boca Raton', 'FL'),
  ('33487', 26.4083, -80.0989, 'Boca Raton', 'FL'),
  ('33101', 25.7742, -80.1937, 'Miami', 'FL'),
  ('33125', 25.7742, -80.2337, 'Miami', 'FL'),
  ('33130', 25.7642, -80.1937, 'Miami', 'FL'),
  ('33131', 25.7642, -80.1837, 'Miami', 'FL'),
  ('33133', 25.7292, -80.2437, 'Miami', 'FL'),
  ('33134', 25.7442, -80.2637, 'Miami', 'FL')
on conflict (zip) do nothing;
