-- AMAJO Phase 5 · M1c: customer inquiries, durable intake, outbox and staff access changes.
-- Visitors never insert into these tables directly. The intake functions below are executable
-- only by the server's secret key, after the Server Action has validated the request.

create type public.quote_status as enum ('new', 'contacted', 'qualified', 'proposal_sent', 'won', 'lost', 'spam', 'archived');
create type public.contact_status as enum ('new', 'in_progress', 'resolved', 'spam', 'archived');

create function private.valid_email(value text)
returns boolean language sql immutable set search_path = ''
as $$ select value ~ '^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$' and char_length(value) <= 254; $$;

create function private.valid_phone(value text)
returns boolean language sql immutable set search_path = ''
as $$
  select value is null or (value ~ '^\+?[0-9\s().-]+$'
    and char_length(regexp_replace(value, '\D', '', 'g')) between 7 and 20 and char_length(value) <= 40);
$$;

create table public.quote_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique check (reference ~ '^AMJ-Q-[A-HJ-NP-Z2-9]{10}$'),
  status public.quote_status not null default 'new',
  assigned_to uuid references public.staff_profiles (user_id) on delete set null,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 100 and private.plain_text(full_name, 100)),
  email text not null check (private.valid_email(email)),
  phone text check (private.valid_phone(phone)),
  residence text not null check (char_length(btrim(residence)) between 2 and 80 and private.plain_text(residence, 80)),
  contact_method text not null check (contact_method in ('email', 'phone', 'whatsapp')),
  recommend_route boolean not null default false,
  -- Optional context with submission-time snapshots that survive archive/rename.
  tour_id uuid references public.tours (id) on delete set null,
  tour_slug text,
  tour_title text,
  service_id uuid references public.services (id) on delete set null,
  service_slug text,
  service_name text,
  interests text not null default '' check (private.plain_text(interests, 1000)),
  departure_date date,
  return_date date,
  flexible_dates boolean not null,
  adults integer not null check (adults between 1 and 50),
  children integer not null check (children between 0 and 30),
  travel_style text not null check (travel_style in ('open', 'budget', 'mid-range', 'luxury')),
  accommodation_preference text not null check (accommodation_preference in ('open', 'lodge', 'hotel', 'tented', 'family')),
  budget_amount bigint check (budget_amount between 1 and 999999999),
  budget_currency text check (budget_currency in ('USD', 'EUR', 'GBP', 'RWF', 'UGX', 'KES')),
  notes text not null default '' check (private.plain_text(notes, 3000)),
  consent_version text not null check (consent_version ~ '^[a-z0-9.-]{1,60}$'),
  consented_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (contact_method = 'email' or phone is not null),
  check (flexible_dates or (departure_date is not null and return_date is not null)),
  check (return_date is null or departure_date is null or return_date >= departure_date),
  check (adults + children <= 60),
  check ((budget_amount is null) = (budget_currency is null)),
  check ((tour_id is null and tour_slug is null) or tour_slug is not null),
  check ((service_id is null and service_slug is null) or service_slug is not null)
);
create index quote_requests_status_created_idx on public.quote_requests (status, created_at desc);
create index quote_requests_assigned_idx on public.quote_requests (assigned_to, created_at desc) where assigned_to is not null;
create index quote_requests_tour_idx on public.quote_requests (tour_id) where tour_id is not null;
create index quote_requests_service_idx on public.quote_requests (service_id) where service_id is not null;
create trigger quote_requests_touch before update on public.quote_requests
  for each row execute function private.touch_row();

create table public.quote_destinations (
  quote_request_id uuid not null references public.quote_requests (id) on delete cascade,
  destination_id uuid not null references public.destinations (id) on delete restrict,
  position integer not null check (position >= 0),
  primary key (quote_request_id, destination_id),
  unique (quote_request_id, position)
);
create index quote_destinations_destination_idx on public.quote_destinations (destination_id);

create table public.quote_experiences (
  quote_request_id uuid not null references public.quote_requests (id) on delete cascade,
  experience_id uuid not null references public.experiences (id) on delete restrict,
  position integer not null check (position >= 0),
  primary key (quote_request_id, experience_id),
  unique (quote_request_id, position)
);
create index quote_experiences_experience_idx on public.quote_experiences (experience_id);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique check (reference ~ '^AMJ-C-[A-HJ-NP-Z2-9]{10}$'),
  status public.contact_status not null default 'new',
  assigned_to uuid references public.staff_profiles (user_id) on delete set null,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 100 and private.plain_text(full_name, 100)),
  email text not null check (private.valid_email(email)),
  phone text check (private.valid_phone(phone)),
  subject text not null check (char_length(btrim(subject)) between 3 and 160 and private.plain_text(subject, 160)),
  message text not null check (char_length(btrim(message)) between 10 and 3000 and private.plain_text(message, 3000)),
  consent_version text not null check (consent_version ~ '^[a-z0-9.-]{1,60}$'),
  consented_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index contact_messages_status_created_idx on public.contact_messages (status, created_at desc);
create index contact_messages_assigned_idx on public.contact_messages (assigned_to, created_at desc) where assigned_to is not null;
create trigger contact_messages_touch before update on public.contact_messages
  for each row execute function private.touch_row();

create table public.inquiry_status_events (
  id bigint generated always as identity primary key,
  quote_request_id uuid references public.quote_requests (id) on delete cascade,
  contact_message_id uuid references public.contact_messages (id) on delete cascade,
  previous_status text,
  new_status text not null,
  actor_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check (num_nonnulls(quote_request_id, contact_message_id) = 1)
);
create index inquiry_status_events_quote_idx on public.inquiry_status_events (quote_request_id, created_at) where quote_request_id is not null;
create index inquiry_status_events_contact_idx on public.inquiry_status_events (contact_message_id, created_at) where contact_message_id is not null;

create table public.inquiry_notes (
  id uuid primary key default gen_random_uuid(),
  quote_request_id uuid references public.quote_requests (id) on delete cascade,
  contact_message_id uuid references public.contact_messages (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 5000 and private.plain_text(body, 5000)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(quote_request_id, contact_message_id) = 1)
);
create index inquiry_notes_quote_idx on public.inquiry_notes (quote_request_id, created_at) where quote_request_id is not null;
create index inquiry_notes_contact_idx on public.inquiry_notes (contact_message_id, created_at) where contact_message_id is not null;
create trigger inquiry_notes_touch before update on public.inquiry_notes
  for each row execute function private.touch_row();

-- Durable delivery jobs. Phase 5 only queues them; a provider processes them in Phase 8.
create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('staff_new_quote', 'staff_new_contact')),
  quote_request_id uuid references public.quote_requests (id) on delete cascade,
  contact_message_id uuid references public.contact_messages (id) on delete cascade,
  idempotency_key text not null unique check (char_length(idempotency_key) <= 120),
  status text not null default 'pending' check (status in ('pending', 'processing', 'sent', 'failed', 'cancelled')),
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  provider_message_id text check (char_length(provider_message_id) <= 200),
  last_error text check (char_length(last_error) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(quote_request_id, contact_message_id) = 1)
);
create index notification_outbox_due_idx on public.notification_outbox (status, next_attempt_at);
create trigger notification_outbox_touch before update on public.notification_outbox
  for each row execute function private.touch_row();

-- Server-managed deduplication and rate-limit records (not exposed through the API).
create table private.submission_keys (
  key uuid primary key,
  kind text not null check (kind in ('quote', 'contact')),
  request_hash text not null check (request_hash ~ '^[a-f0-9]{64}$'),
  reference text not null,
  accepted_at timestamptz not null,
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index submission_keys_expiry_idx on private.submission_keys (expires_at);

-- Fingerprints are HMACs computed by the server; raw IP addresses are never stored.
create table private.intake_rate_events (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('quote', 'contact')),
  fingerprint text not null check (fingerprint ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);
create index intake_rate_events_lookup_idx on private.intake_rate_events (kind, fingerprint, created_at);

-- Unambiguous references (no 0/O/1/I/L) from cryptographic randomness.
create function private.new_reference(p_prefix text)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(10);
  result text := p_prefix;
begin
  for i in 0..9 loop
    result := result || substr(alphabet, (get_byte(bytes, i) % 31) + 1, 1);
  end loop;
  return result;
end;
$$;

-- Shared guard: idempotency replay/conflict and rate limits. Returns null to proceed.
create function private.intake_guard(p_kind text, p_key uuid, p_request_hash text, p_fingerprint text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare existing private.submission_keys;
begin
  if p_request_hash !~ '^[a-f0-9]{64}$' or p_fingerprint !~ '^[a-f0-9]{64}$' or p_key is null then
    return jsonb_build_object('status', 'invalid');
  end if;
  -- Serialise retries of the same submission and bursts from the same fingerprint.
  perform pg_advisory_xact_lock(hashtextextended('amajo-intake-key:' || p_key::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('amajo-intake-rate:' || p_kind || ':' || p_fingerprint, 0));
  delete from private.submission_keys where expires_at < now();
  delete from private.intake_rate_events where created_at < now() - interval '1 day';

  select * into existing from private.submission_keys where key = p_key;
  if found then
    if existing.kind = p_kind and existing.request_hash = p_request_hash then
      return jsonb_build_object('status', 'replayed', 'reference', existing.reference, 'acceptedAt', existing.accepted_at);
    end if;
    return jsonb_build_object('status', 'conflict');
  end if;
  if (select count(*) from private.intake_rate_events
      where kind = p_kind and fingerprint = p_fingerprint and created_at > now() - interval '10 minutes') >= 5
     or (select count(*) from private.intake_rate_events
         where kind = p_kind and fingerprint = p_fingerprint and created_at > now() - interval '1 day') >= 20 then
    return jsonb_build_object('status', 'rate_limited');
  end if;
  return null;
end;
$$;

create function private.intake_record(p_kind text, p_key uuid, p_request_hash text, p_fingerprint text, p_reference text, p_accepted_at timestamptz)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.intake_rate_events (kind, fingerprint) values (p_kind, p_fingerprint);
  insert into private.submission_keys (key, kind, request_hash, reference, accepted_at)
  values (p_key, p_kind, p_request_hash, p_reference, p_accepted_at);
$$;

create function public.intake_submit_quote(
  p_payload jsonb,
  p_idempotency_key uuid,
  p_request_hash text,
  p_fingerprint text,
  p_consent_version text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  guard jsonb;
  v_tour public.tours;
  v_service public.services;
  v_id uuid;
  v_reference text;
  v_accepted timestamptz := now();
  v_departure date;
  v_return date;
  v_budget bigint;
  v_missing text;
begin
  guard := private.intake_guard('quote', p_idempotency_key, p_request_hash, p_fingerprint);
  if guard is not null then return guard; end if;
  if jsonb_typeof(p_payload) <> 'object' or (p_payload ->> 'privacyConsent') is distinct from 'true'
     or p_consent_version !~ '^[a-z0-9.-]{1,60}$' then
    return jsonb_build_object('status', 'invalid');
  end if;

  -- Optional context must refer to currently published records.
  if coalesce(p_payload ->> 'tour', '') <> '' then
    select t.* into v_tour from public.tours t
    where t.slug = p_payload ->> 'tour' and private.is_published('tour', t.id);
    if not found then return jsonb_build_object('status', 'invalid', 'field', 'tour'); end if;
  end if;
  if coalesce(p_payload ->> 'service', '') <> '' then
    select s.* into v_service from public.services s
    where s.slug = p_payload ->> 'service' and private.is_published('service', s.id);
    if not found then return jsonb_build_object('status', 'invalid', 'field', 'service'); end if;
  end if;
  select c into v_missing from jsonb_array_elements_text(coalesce(p_payload -> 'countries', '[]')) c
  where not exists (select 1 from public.destinations d where d.slug = c and private.is_published('destination', d.id)) limit 1;
  if v_missing is not null then return jsonb_build_object('status', 'invalid', 'field', 'countries'); end if;
  select x into v_missing from jsonb_array_elements_text(coalesce(p_payload -> 'experiences', '[]')) x
  where not exists (select 1 from public.experiences e where e.slug = x and private.is_published('experience', e.id)) limit 1;
  if v_missing is not null then return jsonb_build_object('status', 'invalid', 'field', 'experiences'); end if;
  if jsonb_array_length(coalesce(p_payload -> 'countries', '[]')) = 0 and (p_payload ->> 'recommendRoute') is distinct from 'true' then
    return jsonb_build_object('status', 'invalid', 'field', 'countries');
  end if;

  begin
    v_departure := nullif(p_payload ->> 'departureDate', '')::date;
    v_return := nullif(p_payload ->> 'returnDate', '')::date;
    if (v_departure is not null and v_departure <= current_date) or (v_return is not null and v_return <= current_date) then
      return jsonb_build_object('status', 'invalid', 'field', 'departureDate');
    end if;
    v_budget := nullif(btrim(p_payload ->> 'budget'), '')::bigint;

    loop
      begin
        v_reference := private.new_reference('AMJ-Q-');
        insert into public.quote_requests (
          reference, full_name, email, phone, residence, contact_method, recommend_route,
          tour_id, tour_slug, tour_title, service_id, service_slug, service_name, interests,
          departure_date, return_date, flexible_dates, adults, children, travel_style, accommodation_preference,
          budget_amount, budget_currency, notes, consent_version, consented_at, created_at)
        values (
          v_reference, btrim(p_payload ->> 'fullName'), lower(btrim(p_payload ->> 'email')), nullif(btrim(p_payload ->> 'phone'), ''),
          btrim(p_payload ->> 'residence'), p_payload ->> 'contactMethod', (p_payload ->> 'recommendRoute')::boolean,
          v_tour.id, v_tour.slug, v_tour.title, v_service.id, v_service.slug, v_service.name, btrim(coalesce(p_payload ->> 'interests', '')),
          v_departure, v_return, (p_payload ->> 'flexibleDates')::boolean, (p_payload ->> 'adults')::integer,
          (p_payload ->> 'children')::integer, p_payload ->> 'travelStyle', p_payload ->> 'accommodation',
          v_budget, case when v_budget is not null then nullif(p_payload ->> 'currency', '') end,
          btrim(coalesce(p_payload ->> 'notes', '')), p_consent_version, v_accepted, v_accepted)
        returning id into v_id;
        exit;
      exception when unique_violation then
        -- Astronomically unlikely reference collision: draw again.
        null;
      end;
    end loop;

    insert into public.quote_destinations (quote_request_id, destination_id, position)
    select v_id, d.id, (c.ord - 1)::integer
    from jsonb_array_elements_text(coalesce(p_payload -> 'countries', '[]')) with ordinality as c (slug, ord)
    join public.destinations d on d.slug = c.slug;

    insert into public.quote_experiences (quote_request_id, experience_id, position)
    select v_id, e.id, (x.ord - 1)::integer
    from jsonb_array_elements_text(coalesce(p_payload -> 'experiences', '[]')) with ordinality as x (slug, ord)
    join public.experiences e on e.slug = x.slug;
  exception
    when check_violation or not_null_violation or invalid_text_representation or invalid_datetime_format
      or datetime_field_overflow or numeric_value_out_of_range or unique_violation or foreign_key_violation then
      return jsonb_build_object('status', 'invalid');
  end;

  insert into public.inquiry_status_events (quote_request_id, previous_status, new_status) values (v_id, null, 'new');
  insert into public.notification_outbox (kind, quote_request_id, idempotency_key)
  values ('staff_new_quote', v_id, 'staff_new_quote:' || v_id);
  perform private.intake_record('quote', p_idempotency_key, p_request_hash, p_fingerprint, v_reference, v_accepted);
  return jsonb_build_object('status', 'accepted', 'reference', v_reference, 'acceptedAt', v_accepted);
end;
$$;

create function public.intake_submit_contact(
  p_payload jsonb,
  p_idempotency_key uuid,
  p_request_hash text,
  p_fingerprint text,
  p_consent_version text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  guard jsonb;
  v_id uuid;
  v_reference text;
  v_accepted timestamptz := now();
begin
  guard := private.intake_guard('contact', p_idempotency_key, p_request_hash, p_fingerprint);
  if guard is not null then return guard; end if;
  if jsonb_typeof(p_payload) <> 'object' or (p_payload ->> 'privacyConsent') is distinct from 'true'
     or p_consent_version !~ '^[a-z0-9.-]{1,60}$' then
    return jsonb_build_object('status', 'invalid');
  end if;
  begin
    loop
      begin
        v_reference := private.new_reference('AMJ-C-');
        insert into public.contact_messages (reference, full_name, email, phone, subject, message, consent_version, consented_at, created_at)
        values (v_reference, btrim(p_payload ->> 'fullName'), lower(btrim(p_payload ->> 'email')), nullif(btrim(p_payload ->> 'phone'), ''),
                btrim(p_payload ->> 'subject'), btrim(p_payload ->> 'message'), p_consent_version, v_accepted, v_accepted)
        returning id into v_id;
        exit;
      exception when unique_violation then
        null;
      end;
    end loop;
  exception
    when check_violation or not_null_violation or invalid_text_representation then
      return jsonb_build_object('status', 'invalid');
  end;
  insert into public.inquiry_status_events (contact_message_id, previous_status, new_status) values (v_id, null, 'new');
  insert into public.notification_outbox (kind, contact_message_id, idempotency_key)
  values ('staff_new_contact', v_id, 'staff_new_contact:' || v_id);
  perform private.intake_record('contact', p_idempotency_key, p_request_hash, p_fingerprint, v_reference, v_accepted);
  return jsonb_build_object('status', 'accepted', 'reference', v_reference, 'acceptedAt', v_accepted);
end;
$$;

-- ---------------------------------------------------------------------------
-- Staff access changes: administrators only, audited, last administrator protected.
-- New staff profiles are created by the server after an Admin API invitation.
-- ---------------------------------------------------------------------------
create function public.set_staff_access(p_user_id uuid, p_role public.staff_role, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Only administrators can change staff access' using errcode = '42501';
  end if;
  update public.staff_profiles set role = p_role, active = p_active where user_id = p_user_id;
  if not found then
    raise exception 'Staff profile not found' using errcode = 'P0002';
  end if;
end;
$$;

create function private.audit_staff_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.audit((select auth.uid()), case when tg_op = 'INSERT' then 'staff.create' else 'staff.update' end,
    'staff_profile', new.user_id, jsonb_build_object('role', new.role, 'active', new.active));
  return new;
end;
$$;
create trigger staff_profiles_audit after insert or update of role, active on public.staff_profiles
  for each row execute function private.audit_staff_change();
