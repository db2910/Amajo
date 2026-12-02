-- AMAJO Phase 5 · M1a: foundation, staff profiles and working content tables.
-- Working (draft) content is normalised. Public visitors never read these tables;
-- they read immutable published snapshots (see 20261202120100_publication.sql).

create extension if not exists pgcrypto with schema extensions;

-- Helper functions and internal tables live in a schema that PostgREST does not expose.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

create type public.staff_role as enum ('administrator', 'editor', 'agent');
create type public.content_status as enum ('draft', 'published', 'archived');
create type public.content_source as enum ('development-fixture', 'business-verified');

-- ---------------------------------------------------------------------------
-- Generic helpers
-- ---------------------------------------------------------------------------
create function private.touch_row()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if tg_argv[0] = 'versioned' then
    new.version := old.version + 1;
  end if;
  return new;
end;
$$;

-- Bounded, non-empty, plain-text list items (no markup or control characters).
create function private.valid_text_list(items text[], max_items integer, max_length integer)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(cardinality(items), 0) <= max_items
    and not exists (
      select 1 from unnest(coalesce(items, '{}'::text[])) as item
      where item is null
        or char_length(btrim(item)) = 0
        or char_length(item) > max_length
        or item ~ '[<>\x01-\x08\x0b\x0c\x0e-\x1f]'
    );
$$;

create function private.plain_text(value text, max_length integer)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select value is null or (char_length(value) <= max_length and value !~ '[<>\x01-\x08\x0b\x0c\x0e-\x1f]');
$$;

-- ---------------------------------------------------------------------------
-- Staff profiles and role helpers
-- ---------------------------------------------------------------------------
create table public.staff_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 120 and private.plain_text(display_name, 120)),
  role public.staff_role not null,
  active boolean not null default true,
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index staff_profiles_active_role_idx on public.staff_profiles (role) where active;
create trigger staff_profiles_touch before update on public.staff_profiles
  for each row execute function private.touch_row();

-- Roles are read from the table on every call, so a deactivation or role change
-- takes effect immediately; nothing is trusted from client-editable metadata.
create function private.has_role(variadic roles public.staff_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff_profiles
    where user_id = (select auth.uid()) and active and role = any (roles)
  );
$$;

create function private.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select private.has_role('administrator'); $$;

create function private.is_content_manager()
returns boolean language sql stable security definer set search_path = ''
as $$ select private.has_role('administrator', 'editor'); $$;

create function private.is_staff()
returns boolean language sql stable security definer set search_path = ''
as $$ select private.has_role('administrator', 'editor', 'agent'); $$;

-- There must always be at least one active administrator.
create function private.protect_last_administrator()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Deleting the auth account itself (an operator action with the secret key) cascades here
  -- at trigger depth > 1 and is allowed; role changes, deactivation and direct profile
  -- deletes are not.
  if tg_op = 'DELETE' and pg_trigger_depth() > 1 then
    return old;
  end if;
  if old.role = 'administrator' and old.active
     and (tg_op = 'DELETE' or new.role <> 'administrator' or not new.active)
     and not exists (
       select 1 from public.staff_profiles
       where user_id <> old.user_id and role = 'administrator' and active
     ) then
    raise exception 'At least one active administrator is required' using errcode = 'P0001';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
create trigger staff_profiles_last_admin before update or delete on public.staff_profiles
  for each row execute function private.protect_last_administrator();

-- ---------------------------------------------------------------------------
-- Media
-- ---------------------------------------------------------------------------
create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('bundled', 'storage')),
  bundled_path text unique check (bundled_path ~ '^/images/[a-z0-9-]+\.(jpg|jpeg|png|webp|avif)$'),
  storage_bucket text check (storage_bucket in ('media-staging', 'media-public')),
  storage_path text check (storage_path ~ '^[a-z0-9-]+/[a-z0-9-]+\.(jpg|png|webp|avif)$'),
  mime_type text check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif')),
  width integer check (width between 1 and 12000),
  height integer check (height between 1 and 12000),
  byte_size integer check (byte_size between 1 and 10485760),
  alt_text text not null check (char_length(btrim(alt_text)) between 1 and 300 and private.plain_text(alt_text, 300)),
  caption text not null default '' check (private.plain_text(caption, 300)),
  source_url text check (source_url ~ '^https://[^\s<>]+$' and char_length(source_url) <= 500),
  license_name text check (char_length(btrim(license_name)) between 1 and 120 and private.plain_text(license_name, 120)),
  license_url text check (license_url ~ '^https://[^\s<>]+$' and char_length(license_url) <= 500),
  content_source public.content_source not null default 'business-verified',
  uploaded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (storage_bucket, storage_path),
  check ((license_name is null) = (license_url is null)),
  check (
    (kind = 'bundled' and bundled_path is not null and storage_bucket is null and storage_path is null)
    or (kind = 'storage' and bundled_path is null and storage_bucket is not null and storage_path is not null
        and mime_type is not null and width is not null and height is not null and byte_size is not null)
  )
);
create trigger media_assets_touch before update on public.media_assets
  for each row execute function private.touch_row();

-- ---------------------------------------------------------------------------
-- Content roots. Each has: draft/published/archived status, optimistic version,
-- publication pointers (FK added in the publication migration) and authorship.
-- ---------------------------------------------------------------------------
create table public.destinations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 100),
  name text not null check (char_length(btrim(name)) between 1 and 80 and private.plain_text(name, 80)),
  eyebrow text not null default '' check (private.plain_text(eyebrow, 120)),
  introduction text not null check (char_length(btrim(introduction)) between 1 and 600 and private.plain_text(introduction, 600)),
  headline text not null check (char_length(btrim(headline)) between 1 and 200 and private.plain_text(headline, 200)),
  story text[] not null default '{}' check (private.valid_text_list(story, 12, 2000)),
  hero_media_id uuid not null references public.media_assets (id) on delete restrict,
  hero_alt text check (char_length(btrim(hero_alt)) between 1 and 300 and private.plain_text(hero_alt, 300)),
  sort_order integer not null default 0,
  status public.content_status not null default 'draft',
  version integer not null default 1 check (version > 0),
  content_source public.content_source not null default 'business-verified',
  seo_title text check (private.plain_text(seo_title, 70)),
  seo_description text check (private.plain_text(seo_description, 200)),
  published_revision_id uuid,
  published_at timestamptz,
  archived_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.experiences (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 100),
  name text not null check (char_length(btrim(name)) between 1 and 80 and private.plain_text(name, 80)),
  description text not null check (char_length(btrim(description)) between 1 and 600 and private.plain_text(description, 600)),
  image_media_id uuid not null references public.media_assets (id) on delete restrict,
  image_alt text check (char_length(btrim(image_alt)) between 1 and 300 and private.plain_text(image_alt, 300)),
  image_caption text check (private.plain_text(image_caption, 300)),
  sort_order integer not null default 0,
  status public.content_status not null default 'draft',
  version integer not null default 1 check (version > 0),
  content_source public.content_source not null default 'business-verified',
  seo_title text check (private.plain_text(seo_title, 70)),
  seo_description text check (private.plain_text(seo_description, 200)),
  published_revision_id uuid,
  published_at timestamptz,
  archived_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.attractions (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid not null references public.destinations (id) on delete restrict,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 100),
  name text not null check (char_length(btrim(name)) between 1 and 120 and private.plain_text(name, 120)),
  location text not null check (char_length(btrim(location)) between 1 and 200 and private.plain_text(location, 200)),
  introduction text not null check (char_length(btrim(introduction)) between 1 and 1200 and private.plain_text(introduction, 1200)),
  description text not null check (char_length(btrim(description)) between 1 and 4000 and private.plain_text(description, 4000)),
  special text[] not null default '{}' check (private.valid_text_list(special, 12, 300)),
  activities text[] not null default '{}' check (private.valid_text_list(activities, 20, 300)),
  guidance text[] not null default '{}' check (private.valid_text_list(guidance, 12, 600)),
  sort_order integer not null default 0,
  status public.content_status not null default 'draft',
  version integer not null default 1 check (version > 0),
  content_source public.content_source not null default 'business-verified',
  seo_title text check (private.plain_text(seo_title, 70)),
  seo_description text check (private.plain_text(seo_description, 200)),
  published_revision_id uuid,
  published_at timestamptz,
  archived_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (destination_id, slug)
);
create index attractions_destination_idx on public.attractions (destination_id, sort_order);

create table public.destination_experiences (
  destination_id uuid not null references public.destinations (id) on delete cascade,
  experience_id uuid not null references public.experiences (id) on delete restrict,
  position integer not null check (position >= 0),
  primary key (destination_id, experience_id),
  unique (destination_id, position)
);
create index destination_experiences_experience_idx on public.destination_experiences (experience_id);

create table public.tours (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 100),
  title text not null check (char_length(btrim(title)) between 1 and 140 and private.plain_text(title, 140)),
  overview text not null check (char_length(btrim(overview)) between 1 and 600 and private.plain_text(overview, 600)),
  story text not null default '' check (private.plain_text(story, 6000)),
  duration_days integer not null check (duration_days between 1 and 60),
  primary_experience_id uuid not null references public.experiences (id) on delete restrict,
  budget_tier text not null check (budget_tier in ('budget', 'mid-range', 'luxury')),
  -- Indicative price in integer minor units; never a booking guarantee.
  starting_price_minor bigint check (starting_price_minor >= 0),
  price_currency text check (price_currency = 'USD'),
  difficulty text not null default '' check (private.plain_text(difficulty, 300)),
  accommodation text not null default '' check (private.plain_text(accommodation, 1500)),
  highlights text[] not null default '{}' check (private.valid_text_list(highlights, 20, 300)),
  inclusions text[] not null default '{}' check (private.valid_text_list(inclusions, 30, 300)),
  exclusions text[] not null default '{}' check (private.valid_text_list(exclusions, 30, 300)),
  recommendations text[] not null default '{}' check (private.valid_text_list(recommendations, 20, 300)),
  packing text[] not null default '{}' check (private.valid_text_list(packing, 30, 300)),
  notes text[] not null default '{}' check (private.valid_text_list(notes, 20, 300)),
  cover_media_id uuid not null references public.media_assets (id) on delete restrict,
  cover_alt text check (char_length(btrim(cover_alt)) between 1 and 300 and private.plain_text(cover_alt, 300)),
  cover_caption text check (private.plain_text(cover_caption, 300)),
  catalog_created_at timestamptz not null default now(),
  sort_order integer not null default 0,
  status public.content_status not null default 'draft',
  version integer not null default 1 check (version > 0),
  content_source public.content_source not null default 'business-verified',
  seo_title text check (private.plain_text(seo_title, 70)),
  seo_description text check (private.plain_text(seo_description, 200)),
  published_revision_id uuid,
  published_at timestamptz,
  archived_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((starting_price_minor is null) = (price_currency is null))
);
create index tours_status_idx on public.tours (status, sort_order);

create table public.tour_destinations (
  tour_id uuid not null references public.tours (id) on delete cascade,
  destination_id uuid not null references public.destinations (id) on delete restrict,
  position integer not null check (position >= 0),
  primary key (tour_id, destination_id),
  unique (tour_id, position)
);
create index tour_destinations_destination_idx on public.tour_destinations (destination_id);

create table public.tour_experiences (
  tour_id uuid not null references public.tours (id) on delete cascade,
  experience_id uuid not null references public.experiences (id) on delete restrict,
  position integer not null check (position >= 0),
  primary key (tour_id, experience_id),
  unique (tour_id, position)
);
create index tour_experiences_experience_idx on public.tour_experiences (experience_id);

create table public.tour_attractions (
  tour_id uuid not null references public.tours (id) on delete cascade,
  attraction_id uuid not null references public.attractions (id) on delete restrict,
  position integer not null check (position >= 0),
  primary key (tour_id, attraction_id),
  unique (tour_id, position)
);
create index tour_attractions_attraction_idx on public.tour_attractions (attraction_id);

create table public.itinerary_days (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.tours (id) on delete cascade,
  day_number integer not null check (day_number between 1 and 60),
  title text not null check (char_length(btrim(title)) between 1 and 200 and private.plain_text(title, 200)),
  description text not null check (char_length(btrim(description)) between 1 and 3000 and private.plain_text(description, 3000)),
  attraction_id uuid references public.attractions (id) on delete restrict,
  media_id uuid references public.media_assets (id) on delete restrict,
  media_alt text check (char_length(btrim(media_alt)) between 1 and 300 and private.plain_text(media_alt, 300)),
  media_caption text check (private.plain_text(media_caption, 300)),
  accommodation text not null default '' check (private.plain_text(accommodation, 1000)),
  meals text[] check (private.valid_text_list(meals, 6, 80)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tour_id, day_number)
);
create trigger itinerary_days_touch before update on public.itinerary_days
  for each row execute function private.touch_row();

create table public.itinerary_activities (
  id uuid primary key default gen_random_uuid(),
  day_id uuid not null references public.itinerary_days (id) on delete cascade,
  position integer not null check (position >= 0),
  title text not null check (char_length(btrim(title)) between 1 and 300 and private.plain_text(title, 300)),
  unique (day_id, position)
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 100),
  name text not null check (char_length(btrim(name)) between 1 and 120 and private.plain_text(name, 120)),
  category text not null check (category in ('itinerary-planning', 'experiences', 'travel-styles', 'journey-details')),
  summary text not null check (char_length(btrim(summary)) between 1 and 300 and private.plain_text(summary, 300)),
  introduction text not null check (char_length(btrim(introduction)) between 1 and 600 and private.plain_text(introduction, 600)),
  overview text not null check (char_length(btrim(overview)) between 1 and 3000 and private.plain_text(overview, 3000)),
  hero_media_id uuid not null references public.media_assets (id) on delete restrict,
  hero_alt text check (char_length(btrim(hero_alt)) between 1 and 300 and private.plain_text(hero_alt, 300)),
  hero_caption text check (private.plain_text(hero_caption, 300)),
  sort_order integer not null default 0,
  status public.content_status not null default 'draft',
  version integer not null default 1 check (version > 0),
  content_source public.content_source not null default 'business-verified',
  seo_title text check (private.plain_text(seo_title, 70)),
  seo_description text check (private.plain_text(seo_description, 200)),
  published_revision_id uuid,
  published_at timestamptz,
  archived_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.service_destinations (
  service_id uuid not null references public.services (id) on delete cascade,
  destination_id uuid not null references public.destinations (id) on delete restrict,
  position integer not null check (position >= 0),
  primary key (service_id, destination_id),
  unique (service_id, position)
);
create index service_destinations_destination_idx on public.service_destinations (destination_id);

create table public.service_experiences (
  service_id uuid not null references public.services (id) on delete cascade,
  experience_id uuid not null references public.experiences (id) on delete restrict,
  position integer not null check (position >= 0),
  primary key (service_id, experience_id),
  unique (service_id, position)
);
create index service_experiences_experience_idx on public.service_experiences (experience_id);

-- Ordered galleries with per-use alt/caption overrides.
create table public.attraction_media (
  attraction_id uuid not null references public.attractions (id) on delete cascade,
  media_id uuid not null references public.media_assets (id) on delete restrict,
  position integer not null check (position >= 0),
  alt_override text check (char_length(btrim(alt_override)) between 1 and 300 and private.plain_text(alt_override, 300)),
  caption_override text check (private.plain_text(caption_override, 300)),
  primary key (attraction_id, position),
  unique (attraction_id, media_id)
);
create index attraction_media_media_idx on public.attraction_media (media_id);

create table public.tour_media (
  tour_id uuid not null references public.tours (id) on delete cascade,
  media_id uuid not null references public.media_assets (id) on delete restrict,
  position integer not null check (position >= 0),
  alt_override text check (char_length(btrim(alt_override)) between 1 and 300 and private.plain_text(alt_override, 300)),
  caption_override text check (private.plain_text(caption_override, 300)),
  primary key (tour_id, position),
  unique (tour_id, media_id)
);
create index tour_media_media_idx on public.tour_media (media_id);

create table public.service_media (
  service_id uuid not null references public.services (id) on delete cascade,
  media_id uuid not null references public.media_assets (id) on delete restrict,
  position integer not null check (position >= 0),
  alt_override text check (char_length(btrim(alt_override)) between 1 and 300 and private.plain_text(alt_override, 300)),
  caption_override text check (private.plain_text(caption_override, 300)),
  primary key (service_id, position),
  unique (service_id, media_id)
);
create index service_media_media_idx on public.service_media (media_id);

-- Predefined pages: About, Contact, the Services overview and policy outlines.
create table public.pages (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key in ('about', 'contact', 'services', 'privacy', 'terms', 'permit-policy')),
  title text not null check (char_length(btrim(title)) between 1 and 140 and private.plain_text(title, 140)),
  description text not null default '' check (private.plain_text(description, 300)),
  introduction text not null default '' check (private.plain_text(introduction, 2000)),
  policy_status text check (policy_status in ('draft', 'approved')),
  review_topics text[] not null default '{}' check (private.valid_text_list(review_topics, 20, 300)),
  status public.content_status not null default 'draft',
  version integer not null default 1 check (version > 0),
  content_source public.content_source not null default 'business-verified',
  seo_title text check (private.plain_text(seo_title, 70)),
  seo_description text check (private.plain_text(seo_description, 200)),
  published_revision_id uuid,
  published_at timestamptz,
  archived_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((key in ('privacy', 'terms', 'permit-policy')) = (policy_status is not null))
);

-- Ordered structured sections with exactly one owner.
create table public.content_blocks (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid references public.destinations (id) on delete cascade,
  attraction_id uuid references public.attractions (id) on delete cascade,
  service_id uuid references public.services (id) on delete cascade,
  page_id uuid references public.pages (id) on delete cascade,
  kind text not null check (kind in ('practical', 'season', 'source', 'benefit', 'process', 'section', 'philosophy')),
  position integer not null check (position >= 0),
  block_key text check (block_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(block_key) <= 60),
  title text not null check (char_length(btrim(title)) between 1 and 200 and private.plain_text(title, 200)),
  body text not null default '' check (private.plain_text(body, 4000)),
  paragraphs text[] not null default '{}' check (private.valid_text_list(paragraphs, 20, 4000)),
  url text check (url ~ '^https://[^\s<>]+$' and char_length(url) <= 500),
  check (num_nonnulls(destination_id, attraction_id, service_id, page_id) = 1),
  unique nulls not distinct (destination_id, attraction_id, service_id, page_id, kind, position)
);
create index content_blocks_destination_idx on public.content_blocks (destination_id) where destination_id is not null;
create index content_blocks_attraction_idx on public.content_blocks (attraction_id) where attraction_id is not null;
create index content_blocks_service_idx on public.content_blocks (service_id) where service_id is not null;
create index content_blocks_page_idx on public.content_blocks (page_id) where page_id is not null;

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid references public.destinations (id) on delete cascade,
  attraction_id uuid references public.attractions (id) on delete cascade,
  tour_id uuid references public.tours (id) on delete cascade,
  service_id uuid references public.services (id) on delete cascade,
  page_id uuid references public.pages (id) on delete cascade,
  position integer not null check (position >= 0),
  question text not null check (char_length(btrim(question)) between 1 and 300 and private.plain_text(question, 300)),
  answer text not null check (char_length(btrim(answer)) between 1 and 3000 and private.plain_text(answer, 3000)),
  check (num_nonnulls(destination_id, attraction_id, tour_id, service_id, page_id) = 1),
  unique nulls not distinct (destination_id, attraction_id, tour_id, service_id, page_id, position)
);
create index faqs_destination_idx on public.faqs (destination_id) where destination_id is not null;
create index faqs_attraction_idx on public.faqs (attraction_id) where attraction_id is not null;
create index faqs_tour_idx on public.faqs (tour_id) where tour_id is not null;
create index faqs_service_idx on public.faqs (service_id) where service_id is not null;
create index faqs_page_idx on public.faqs (page_id) where page_id is not null;

-- Testimonials and team members can only be published as verified business content
-- (enforced by the publish function), never as development data.
create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  quote text not null check (char_length(btrim(quote)) between 1 and 1000 and private.plain_text(quote, 1000)),
  attribution text not null check (char_length(btrim(attribution)) between 1 and 120 and private.plain_text(attribution, 120)),
  rating integer check (rating between 1 and 5),
  consent_recorded_at timestamptz,
  consent_evidence text check (private.plain_text(consent_evidence, 1000)),
  sort_order integer not null default 0,
  status public.content_status not null default 'draft',
  version integer not null default 1 check (version > 0),
  content_source public.content_source not null default 'business-verified',
  published_revision_id uuid,
  published_at timestamptz,
  archived_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120 and private.plain_text(name, 120)),
  role_title text not null check (char_length(btrim(role_title)) between 1 and 120 and private.plain_text(role_title, 120)),
  biography text not null check (char_length(btrim(biography)) between 1 and 2000 and private.plain_text(biography, 2000)),
  portrait_media_id uuid not null references public.media_assets (id) on delete restrict,
  sort_order integer not null default 0,
  status public.content_status not null default 'draft',
  version integer not null default 1 check (version > 0),
  content_source public.content_source not null default 'business-verified',
  published_revision_id uuid,
  published_at timestamptz,
  archived_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Singleton business settings. Contact channels are only published once verified.
create table public.site_settings (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),
  business_name text not null default 'AMAJO — Essence of Africa' check (private.plain_text(business_name, 120)),
  contact_email text check (contact_email ~ '^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$' and char_length(contact_email) <= 254),
  contact_phone text check (contact_phone ~ '^\+?[0-9 ().-]{7,30}$'),
  contact_whatsapp text check (contact_whatsapp ~ '^\+?[0-9 ().-]{7,30}$'),
  office_address text check (private.plain_text(office_address, 300)),
  office_map_url text check (office_map_url ~ '^https://[^\s<>]+$' and char_length(office_map_url) <= 500),
  contact_verified boolean not null default false,
  status public.content_status not null default 'draft',
  version integer not null default 1 check (version > 0),
  content_source public.content_source not null default 'business-verified',
  published_revision_id uuid,
  published_at timestamptz,
  archived_at timestamptz,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Typed homepage sections; featured records are referenced by ID.
create table public.homepage_sections (
  id uuid primary key default gen_random_uuid(),
  section_type text not null unique check (section_type in ('featured_destinations', 'featured_tours', 'testimonials')),
  position integer not null unique check (position >= 0),
  enabled boolean not null default true,
  heading text check (private.plain_text(heading, 200)),
  status public.content_status not null default 'draft',
  version integer not null default 1 check (version > 0),
  content_source public.content_source not null default 'business-verified',
  published_revision_id uuid,
  published_at timestamptz,
  archived_at timestamptz,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.homepage_section_items (
  section_id uuid not null references public.homepage_sections (id) on delete cascade,
  position integer not null check (position >= 0),
  destination_id uuid references public.destinations (id) on delete restrict,
  tour_id uuid references public.tours (id) on delete restrict,
  testimonial_id uuid references public.testimonials (id) on delete restrict,
  primary key (section_id, position),
  check (num_nonnulls(destination_id, tour_id, testimonial_id) = 1)
);

-- Timestamps and optimistic versions on every content root.
do $$
declare t text;
begin
  foreach t in array array['destinations', 'experiences', 'attractions', 'tours', 'services', 'pages',
                           'testimonials', 'team_members', 'site_settings', 'homepage_sections']
  loop
    execute format('create trigger %I before update on public.%I for each row execute function private.touch_row(%L)',
                   t || '_touch', t, 'versioned');
  end loop;
end;
$$;
