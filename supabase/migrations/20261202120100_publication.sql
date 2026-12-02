-- AMAJO Phase 5 · M1b: publication model.
-- publish_content() validates references, builds an immutable snapshot from the
-- normalised working rows, appends it to content_revisions and replaces the live row in
-- published_entries in one transaction. Editing working rows never changes what is live.

create table public.audit_events (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (action ~ '^[a-z_]+\.[a-z_]+$'),
  entity_type text not null check (char_length(entity_type) <= 40),
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);
create index audit_events_entity_idx on public.audit_events (entity_type, entity_id, created_at desc);
create index audit_events_created_idx on public.audit_events (created_at desc);

create function private.append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = 'P0001';
end;
$$;
create trigger audit_events_append_only before update or delete on public.audit_events
  for each row execute function private.append_only();

create function private.audit(p_actor uuid, p_action text, p_entity_type text, p_entity_id uuid, p_metadata jsonb default '{}'::jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_events (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor, p_action, p_entity_type, p_entity_id, coalesce(p_metadata, '{}'::jsonb));
$$;

create table public.content_revisions (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('destination', 'experience', 'attraction', 'tour', 'service', 'page',
                                                   'site_settings', 'homepage', 'testimonial', 'team_member')),
  entity_id uuid not null,
  revision_number integer not null check (revision_number > 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  media_ids uuid[] not null default '{}',
  published_by uuid references auth.users (id) on delete set null,
  published_at timestamptz not null default now(),
  unique (entity_type, entity_id, revision_number)
);
create trigger content_revisions_append_only before update or delete on public.content_revisions
  for each row execute function private.append_only();
create index content_revisions_media_idx on public.content_revisions using gin (media_ids);

-- The only content table anonymous visitors can read.
create table public.published_entries (
  entity_type text not null,
  entity_id uuid not null,
  public_key text not null,
  parent_key text not null default '',
  revision_id uuid not null references public.content_revisions (id) on delete restrict,
  payload jsonb not null,
  media_ids uuid[] not null default '{}',
  sort_order integer not null default 0,
  published_at timestamptz not null,
  primary key (entity_type, entity_id),
  unique (entity_type, parent_key, public_key)
);
create index published_entries_listing_idx on public.published_entries (entity_type, parent_key, sort_order, public_key);
create index published_entries_media_idx on public.published_entries using gin (media_ids);

do $$
declare t text;
begin
  foreach t in array array['destinations', 'experiences', 'attractions', 'tours', 'services', 'pages',
                           'testimonials', 'team_members', 'site_settings', 'homepage_sections']
  loop
    execute format('alter table public.%I add constraint %I foreign key (published_revision_id) references public.content_revisions (id) on delete restrict',
                   t, t || '_published_revision_fk');
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Snapshot helpers
-- ---------------------------------------------------------------------------
create function private.publish_error(message text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'publish_validation: %', message using errcode = 'P0001';
end;
$$;

create function private.is_published(p_type text, p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.published_entries where entity_type = p_type and entity_id = p_id);
$$;

-- Storage-backed images must have been promoted to the public bucket before use.
create function private.assert_public_media(p_media_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare m public.media_assets;
begin
  if p_media_id is null then return; end if;
  select * into m from public.media_assets where id = p_media_id;
  if not found then perform private.publish_error('missing media asset'); end if;
  if m.kind = 'storage' and m.storage_bucket <> 'media-public' then
    perform private.publish_error('media asset ' || p_media_id || ' has not been approved for public use');
  end if;
end;
$$;

-- Public image shape. Storage images use a 'storage:' prefix that the server maps to the
-- public bucket URL, so snapshots never embed environment-specific hosts.
create function private.media_json(p_media_id uuid, p_alt text default null, p_caption text default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'src', case m.kind when 'bundled' then m.bundled_path else 'storage:' || m.storage_path end,
    'alt', coalesce(p_alt, m.alt_text),
    'caption', coalesce(p_caption, m.caption),
    'sourceHref', m.source_url,
    'license', case when m.license_name is not null
                    then jsonb_build_object('name', m.license_name, 'href', m.license_url) end
  ))
  from public.media_assets m
  where m.id = p_media_id;
$$;

create function private.faqs_json(p_column text, p_owner uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare result jsonb;
begin
  execute format(
    'select coalesce(jsonb_agg(jsonb_build_object(''question'', question, ''answer'', answer) order by position), ''[]''::jsonb)
       from public.faqs where %I = $1', p_column)
  into result using p_owner;
  return result;
end;
$$;

create function private.blocks_json(p_column text, p_owner uuid, p_kind text, p_text_field text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare result jsonb;
begin
  execute format(
    'select coalesce(jsonb_agg(jsonb_build_object(''title'', title, %L, body) order by position), ''[]''::jsonb)
       from public.content_blocks where %I = $1 and kind = $2', p_text_field, p_column)
  into result using p_owner, p_kind;
  return result;
end;
$$;

create function private.sections_json(p_page uuid, p_kind text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('key', block_key, 'title', title, 'paragraphs', to_jsonb(paragraphs))
                  order by position), '[]'::jsonb)
  from public.content_blocks where page_id = p_page and kind = p_kind;
$$;

-- ---------------------------------------------------------------------------
-- Builders: each validates its references and returns the public snapshot.
-- ---------------------------------------------------------------------------
create type private.snapshot as (
  payload jsonb,
  public_key text,
  parent_key text,
  sort_order integer,
  media_ids uuid[]
);

create function private.build_experience(p_id uuid)
returns private.snapshot
language plpgsql
stable
security definer
set search_path = ''
as $$
declare e public.experiences; s private.snapshot;
begin
  select * into e from public.experiences where id = p_id;
  perform private.assert_public_media(e.image_media_id);
  s.payload := jsonb_build_object(
    'slug', e.slug, 'name', e.name, 'description', e.description,
    'image', private.media_json(e.image_media_id, e.image_alt, e.image_caption));
  s.public_key := e.slug; s.parent_key := ''; s.sort_order := e.sort_order;
  s.media_ids := array[e.image_media_id];
  return s;
end;
$$;

create function private.build_destination(p_id uuid)
returns private.snapshot
language plpgsql
stable
security definer
set search_path = ''
as $$
declare d public.destinations; hero jsonb; s private.snapshot;
begin
  select * into d from public.destinations where id = p_id;
  perform private.assert_public_media(d.hero_media_id);
  if exists (select 1 from public.destination_experiences de
             where de.destination_id = p_id and not private.is_published('experience', de.experience_id)) then
    perform private.publish_error('destination references an unpublished experience');
  end if;
  hero := private.media_json(d.hero_media_id, d.hero_alt);
  s.payload := jsonb_build_object(
    'slug', d.slug, 'name', d.name, 'eyebrow', d.eyebrow, 'introduction', d.introduction,
    'image', hero ->> 'src', 'imageAlt', hero ->> 'alt',
    'headline', d.headline, 'story', to_jsonb(d.story),
    'experiences', coalesce((select jsonb_agg(e.slug order by de.position)
                             from public.destination_experiences de join public.experiences e on e.id = de.experience_id
                             where de.destination_id = p_id), '[]'::jsonb),
    'practical', private.blocks_json('destination_id', p_id, 'practical', 'text'),
    'seasons', private.blocks_json('destination_id', p_id, 'season', 'text'),
    'faqs', private.faqs_json('destination_id', p_id),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('title', b.title, 'href', b.url) order by b.position)
                         from public.content_blocks b where b.destination_id = p_id and b.kind = 'source'), '[]'::jsonb));
  s.public_key := d.slug; s.parent_key := ''; s.sort_order := d.sort_order;
  s.media_ids := array[d.hero_media_id];
  return s;
end;
$$;

create function private.build_attraction(p_id uuid)
returns private.snapshot
language plpgsql
stable
security definer
set search_path = ''
as $$
declare a public.attractions; country text; src jsonb; s private.snapshot;
begin
  select * into a from public.attractions where id = p_id;
  if not private.is_published('destination', a.destination_id) then
    perform private.publish_error('attraction belongs to an unpublished destination');
  end if;
  perform private.assert_public_media(m.media_id) from public.attraction_media m where m.attraction_id = p_id;
  select slug into country from public.destinations where id = a.destination_id;
  select jsonb_build_object('title', b.title, 'href', b.url) into src
    from public.content_blocks b where b.attraction_id = p_id and b.kind = 'source' order by b.position limit 1;
  if src is null or src ->> 'href' is null then
    perform private.publish_error('attraction requires a source link');
  end if;
  s.payload := jsonb_build_object(
    'slug', a.slug, 'country', country, 'name', a.name, 'location', a.location,
    'introduction', a.introduction, 'description', a.description,
    'special', to_jsonb(a.special), 'activities', to_jsonb(a.activities), 'guidance', to_jsonb(a.guidance),
    'gallery', coalesce((select jsonb_agg(private.media_json(m.media_id, m.alt_override, m.caption_override) order by m.position)
                         from public.attraction_media m where m.attraction_id = p_id), '[]'::jsonb),
    'faqs', private.faqs_json('attraction_id', p_id),
    'source', src);
  s.public_key := a.slug; s.parent_key := country; s.sort_order := a.sort_order;
  s.media_ids := coalesce((select array_agg(media_id) from public.attraction_media where attraction_id = p_id), '{}');
  return s;
end;
$$;

create function private.build_tour(p_id uuid)
returns private.snapshot
language plpgsql
stable
security definer
set search_path = ''
as $$
declare t public.tours; cover jsonb; day_count integer; max_day integer; s private.snapshot;
begin
  select * into t from public.tours where id = p_id;
  if not exists (select 1 from public.tour_destinations where tour_id = p_id) then
    perform private.publish_error('tour requires at least one destination');
  end if;
  if exists (select 1 from public.tour_destinations td where td.tour_id = p_id
             and not private.is_published('destination', td.destination_id)) then
    perform private.publish_error('tour references an unpublished destination');
  end if;
  if not exists (select 1 from public.tour_experiences where tour_id = p_id and experience_id = t.primary_experience_id) then
    perform private.publish_error('the primary experience must be one of the tour experiences');
  end if;
  if exists (select 1 from public.tour_experiences te where te.tour_id = p_id
             and not private.is_published('experience', te.experience_id)) then
    perform private.publish_error('tour references an unpublished experience');
  end if;
  if exists (select 1 from public.tour_attractions ta where ta.tour_id = p_id
             and not private.is_published('attraction', ta.attraction_id))
     or exists (select 1 from public.itinerary_days d where d.tour_id = p_id and d.attraction_id is not null
                and not private.is_published('attraction', d.attraction_id)) then
    perform private.publish_error('tour references an unpublished attraction');
  end if;
  select count(*), coalesce(max(day_number), 0) into day_count, max_day from public.itinerary_days where tour_id = p_id;
  if day_count = 0 or day_count <> max_day or max_day > t.duration_days then
    perform private.publish_error('itinerary days must be numbered 1..n within the tour duration');
  end if;
  perform private.assert_public_media(t.cover_media_id);
  perform private.assert_public_media(m.media_id) from public.tour_media m where m.tour_id = p_id;
  perform private.assert_public_media(d.media_id) from public.itinerary_days d where d.tour_id = p_id;

  cover := private.media_json(t.cover_media_id, t.cover_alt, t.cover_caption);
  s.payload := jsonb_strip_nulls(jsonb_build_object(
    'id', t.id, 'slug', t.slug, 'title', t.title,
    'countries', (select jsonb_agg(d.slug order by td.position) from public.tour_destinations td
                  join public.destinations d on d.id = td.destination_id where td.tour_id = p_id),
    'durationDays', t.duration_days,
    'experience', (select slug from public.experiences where id = t.primary_experience_id),
    'overview', t.overview,
    'image', cover ->> 'src', 'imageAlt', cover ->> 'alt', 'coverMedia', cover,
    'startingPrice', case when t.starting_price_minor is not null
                          then jsonb_build_object('amountMinor', t.starting_price_minor, 'currency', t.price_currency) end,
    'contentSource', t.content_source,
    'experiences', (select jsonb_agg(e.slug order by te.position) from public.tour_experiences te
                    join public.experiences e on e.id = te.experience_id where te.tour_id = p_id),
    'attractionKeys', coalesce((select jsonb_agg(d.slug || '/' || a.slug order by ta.position) from public.tour_attractions ta
                                join public.attractions a on a.id = ta.attraction_id
                                join public.destinations d on d.id = a.destination_id where ta.tour_id = p_id), '[]'::jsonb),
    'budgetTier', t.budget_tier,
    'createdAt', to_char(t.catalog_created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
    'story', t.story,
    'highlights', to_jsonb(t.highlights),
    'gallery', coalesce((select jsonb_agg(private.media_json(m.media_id, m.alt_override, m.caption_override) order by m.position)
                         from public.tour_media m where m.tour_id = p_id), '[]'::jsonb),
    'itinerary', (select jsonb_agg(jsonb_build_object(
                     'day', d.day_number, 'title', d.title, 'description', d.description,
                     'activities', coalesce((select jsonb_agg(a.title order by a.position)
                                             from public.itinerary_activities a where a.day_id = d.id), '[]'::jsonb),
                     'attractionKey', (select ds.slug || '/' || at.slug from public.attractions at
                                       join public.destinations ds on ds.id = at.destination_id where at.id = d.attraction_id),
                     'image', case when d.media_id is not null then private.media_json(d.media_id, d.media_alt, d.media_caption) end,
                     'accommodation', d.accommodation,
                     'meals', to_jsonb(d.meals)) order by d.day_number)
                  from public.itinerary_days d where d.tour_id = p_id),
    'inclusions', to_jsonb(t.inclusions), 'exclusions', to_jsonb(t.exclusions),
    'accommodation', t.accommodation, 'difficulty', t.difficulty,
    'recommendations', to_jsonb(t.recommendations), 'packing', to_jsonb(t.packing), 'notes', to_jsonb(t.notes),
    'faqs', private.faqs_json('tour_id', p_id)));
  s.public_key := t.slug; s.parent_key := ''; s.sort_order := t.sort_order;
  s.media_ids := array(select distinct x from unnest(
      array[t.cover_media_id]
      || coalesce((select array_agg(media_id) from public.tour_media where tour_id = p_id), '{}')
      || coalesce((select array_agg(media_id) from public.itinerary_days where tour_id = p_id and media_id is not null), '{}')) x);
  return s;
end;
$$;

create function private.build_service(p_id uuid)
returns private.snapshot
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v public.services; s private.snapshot;
begin
  select * into v from public.services where id = p_id;
  if exists (select 1 from public.service_destinations sd where sd.service_id = p_id
             and not private.is_published('destination', sd.destination_id))
     or exists (select 1 from public.service_experiences se where se.service_id = p_id
                and not private.is_published('experience', se.experience_id)) then
    perform private.publish_error('service references unpublished destinations or experiences');
  end if;
  perform private.assert_public_media(v.hero_media_id);
  perform private.assert_public_media(m.media_id) from public.service_media m where m.service_id = p_id;
  s.payload := jsonb_build_object(
    'slug', v.slug, 'name', v.name, 'category', v.category, 'summary', v.summary,
    'introduction', v.introduction, 'overview', v.overview,
    'countries', coalesce((select jsonb_agg(d.slug order by sd.position) from public.service_destinations sd
                           join public.destinations d on d.id = sd.destination_id where sd.service_id = p_id), '[]'::jsonb),
    'experiences', coalesce((select jsonb_agg(e.slug order by se.position) from public.service_experiences se
                             join public.experiences e on e.id = se.experience_id where se.service_id = p_id), '[]'::jsonb),
    'image', private.media_json(v.hero_media_id, v.hero_alt, v.hero_caption),
    'gallery', coalesce((select jsonb_agg(private.media_json(m.media_id, m.alt_override, m.caption_override) order by m.position)
                         from public.service_media m where m.service_id = p_id), '[]'::jsonb),
    'benefits', private.blocks_json('service_id', p_id, 'benefit', 'description'),
    'process', private.blocks_json('service_id', p_id, 'process', 'description'),
    'faqs', private.faqs_json('service_id', p_id),
    'contentSource', v.content_source);
  s.public_key := v.slug; s.parent_key := ''; s.sort_order := v.sort_order;
  s.media_ids := array[v.hero_media_id]
    || coalesce((select array_agg(media_id) from public.service_media where service_id = p_id), '{}');
  return s;
end;
$$;

create function private.build_page(p_id uuid)
returns private.snapshot
language plpgsql
stable
security definer
set search_path = ''
as $$
declare p public.pages; s private.snapshot;
begin
  select * into p from public.pages where id = p_id;
  s.payload := case
    when p.key = 'about' then jsonb_build_object(
      'introduction', p.introduction,
      'story', (select x from jsonb_array_elements(private.sections_json(p_id, 'section')) x where x ->> 'key' = 'story'),
      'mission', (select x from jsonb_array_elements(private.sections_json(p_id, 'section')) x where x ->> 'key' = 'mission'),
      'vision', (select x from jsonb_array_elements(private.sections_json(p_id, 'section')) x where x ->> 'key' = 'vision'),
      'philosophy', private.sections_json(p_id, 'philosophy'))
    when p.key = 'contact' then jsonb_build_object('faqs', private.faqs_json('page_id', p_id))
    when p.key = 'services' then jsonb_build_object('process', private.blocks_json('page_id', p_id, 'process', 'description'))
    else jsonb_build_object(
      'slug', p.key, 'title', p.title, 'description', p.description, 'status', p.policy_status,
      'sections', private.sections_json(p_id, 'section'), 'reviewTopics', to_jsonb(p.review_topics))
  end;
  if p.key = 'about' and (s.payload -> 'story' is null or s.payload -> 'mission' is null or s.payload -> 'vision' is null) then
    perform private.publish_error('about page requires story, mission and vision sections');
  end if;
  s.public_key := p.key; s.parent_key := ''; s.sort_order := 0; s.media_ids := '{}';
  return s;
end;
$$;

create function private.build_site_settings(p_id uuid)
returns private.snapshot
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v public.site_settings; s private.snapshot;
begin
  select * into v from public.site_settings where id = p_id;
  -- Only verified channels are ever published; otherwise the public page shows none.
  s.payload := case when v.contact_verified then jsonb_strip_nulls(jsonb_build_object(
      'email', v.contact_email, 'phone', v.contact_phone, 'whatsapp', v.contact_whatsapp,
      'office', case when v.office_address is not null
                     then jsonb_build_object('address', v.office_address, 'mapHref', v.office_map_url) end,
      'verified', true))
    else jsonb_build_object('verified', true) end;
  s.public_key := 'site'; s.parent_key := ''; s.sort_order := 0; s.media_ids := '{}';
  return s;
end;
$$;

create function private.build_testimonial(p_id uuid)
returns private.snapshot
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v public.testimonials; s private.snapshot;
begin
  select * into v from public.testimonials where id = p_id;
  if v.content_source <> 'business-verified' or v.consent_recorded_at is null then
    perform private.publish_error('testimonials require verified business content and recorded consent');
  end if;
  s.payload := jsonb_build_object('id', v.id, 'quote', v.quote, 'attribution', v.attribution, 'verified', true);
  s.public_key := v.id::text; s.parent_key := ''; s.sort_order := v.sort_order; s.media_ids := '{}';
  return s;
end;
$$;

create function private.build_team_member(p_id uuid)
returns private.snapshot
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v public.team_members; s private.snapshot;
begin
  select * into v from public.team_members where id = p_id;
  if v.content_source <> 'business-verified' then
    perform private.publish_error('team members require verified business content');
  end if;
  perform private.assert_public_media(v.portrait_media_id);
  s.payload := jsonb_build_object('id', v.id, 'name', v.name, 'role', v.role_title, 'biography', v.biography,
                                  'portrait', private.media_json(v.portrait_media_id), 'verified', true);
  s.public_key := v.id::text; s.parent_key := ''; s.sort_order := v.sort_order; s.media_ids := array[v.portrait_media_id];
  return s;
end;
$$;

-- The homepage is one publishable entity: its sections and featured items.
create function private.build_homepage(p_id uuid)
returns private.snapshot
language plpgsql
stable
security definer
set search_path = ''
as $$
declare s private.snapshot;
begin
  if exists (
    select 1 from public.homepage_section_items i join public.homepage_sections h on h.id = i.section_id
    where h.enabled and (
      (i.destination_id is not null and not private.is_published('destination', i.destination_id))
      or (i.tour_id is not null and not private.is_published('tour', i.tour_id))
      or (i.testimonial_id is not null and not private.is_published('testimonial', i.testimonial_id)))) then
    perform private.publish_error('homepage features unpublished records');
  end if;
  s.payload := jsonb_build_object('sections', coalesce((
    select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'type', h.section_type, 'heading', h.heading,
      'items', coalesce((select jsonb_agg(coalesce(d.slug, t.slug, i.testimonial_id::text) order by i.position)
                         from public.homepage_section_items i
                         left join public.destinations d on d.id = i.destination_id
                         left join public.tours t on t.id = i.tour_id
                         where i.section_id = h.id), '[]'::jsonb))) order by h.position)
    from public.homepage_sections h where h.enabled), '[]'::jsonb));
  s.public_key := 'home'; s.parent_key := ''; s.sort_order := 0; s.media_ids := '{}';
  return s;
end;
$$;

create function private.entity_table(p_type text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_type
    when 'destination' then 'destinations' when 'experience' then 'experiences'
    when 'attraction' then 'attractions' when 'tour' then 'tours' when 'service' then 'services'
    when 'page' then 'pages' when 'site_settings' then 'site_settings' when 'testimonial' then 'testimonials'
    when 'team_member' then 'team_members' end;
$$;

-- ---------------------------------------------------------------------------
-- Publish / unpublish (internal; wrapped by authorized public functions)
-- ---------------------------------------------------------------------------
create function private.publish_entity(p_type text, p_id uuid, p_actor uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  tbl text := private.entity_table(p_type);
  snap private.snapshot;
  rev_id uuid;
  rev_number integer;
begin
  perform set_config('amajo.publishing', 'on', true);
  if p_type = 'homepage' then
    -- The homepage snapshot is keyed to the featured-tours section row.
    tbl := 'homepage_sections';
  elsif tbl is null then
    raise exception 'publish_validation: unknown content type %', p_type using errcode = 'P0001';
  end if;
  execute format('select 1 from public.%I where id = $1 for update', tbl) using p_id;
  if not found then
    raise exception 'publish_validation: % % not found', p_type, p_id using errcode = 'P0001';
  end if;

  snap := case p_type
    when 'destination' then private.build_destination(p_id)
    when 'experience' then private.build_experience(p_id)
    when 'attraction' then private.build_attraction(p_id)
    when 'tour' then private.build_tour(p_id)
    when 'service' then private.build_service(p_id)
    when 'page' then private.build_page(p_id)
    when 'site_settings' then private.build_site_settings(p_id)
    when 'testimonial' then private.build_testimonial(p_id)
    when 'team_member' then private.build_team_member(p_id)
    when 'homepage' then private.build_homepage(p_id)
  end;

  select coalesce(max(revision_number), 0) + 1 into rev_number
    from public.content_revisions where entity_type = p_type and entity_id = p_id;
  insert into public.content_revisions (entity_type, entity_id, revision_number, payload, media_ids, published_by)
  values (p_type, p_id, rev_number, snap.payload, coalesce(snap.media_ids, '{}'), p_actor)
  returning id into rev_id;

  insert into public.published_entries (entity_type, entity_id, public_key, parent_key, revision_id, payload, media_ids, sort_order, published_at)
  values (p_type, p_id, snap.public_key, snap.parent_key, rev_id, snap.payload, coalesce(snap.media_ids, '{}'), snap.sort_order, now())
  on conflict (entity_type, entity_id) do update
    set public_key = excluded.public_key, parent_key = excluded.parent_key, revision_id = excluded.revision_id,
        payload = excluded.payload, media_ids = excluded.media_ids, sort_order = excluded.sort_order,
        published_at = excluded.published_at;

  if p_type = 'homepage' then
    update public.homepage_sections set status = 'published', published_revision_id = rev_id, published_at = now(), archived_at = null
      where id is not null;
  else
    execute format('update public.%I set status = ''published'', published_revision_id = $1, published_at = now(), archived_at = null where id = $2', tbl)
      using rev_id, p_id;
  end if;
  perform private.audit(p_actor, 'content.publish', p_type, p_id, jsonb_build_object('revision', rev_number));
  return rev_id;
end;
$$;

-- Published records that still depend on the entity, based on what is actually live.
create function private.published_dependents(p_type text, p_id uuid)
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
declare k text; parent text; n bigint := 0;
begin
  select public_key, parent_key into k, parent from public.published_entries where entity_type = p_type and entity_id = p_id;
  if k is null then return 0; end if;
  if p_type = 'destination' then
    select count(*) into n from public.published_entries e
    where (e.entity_type = 'attraction' and e.parent_key = k)
       or (e.entity_type in ('tour', 'service') and e.payload -> 'countries' ? k)
       or (e.entity_type = 'homepage' and jsonb_path_exists(e.payload, '$.sections[*] ? (@.type == "featured_destinations").items[*] ? (@ == $k)', jsonb_build_object('k', k)));
  elsif p_type = 'experience' then
    select count(*) into n from public.published_entries e
    where (e.entity_type in ('tour', 'service', 'destination') and e.payload -> 'experiences' ? k)
       or (e.entity_type = 'tour' and e.payload ->> 'experience' = k);
  elsif p_type = 'attraction' then
    select count(*) into n from public.published_entries e
    where e.entity_type = 'tour' and (e.payload -> 'attractionKeys' ? (parent || '/' || k)
      or jsonb_path_exists(e.payload, '$.itinerary[*] ? (@.attractionKey == $k)', jsonb_build_object('k', parent || '/' || k)));
  elsif p_type = 'tour' then
    select count(*) into n from public.published_entries e
    where e.entity_type = 'homepage' and jsonb_path_exists(e.payload, '$.sections[*] ? (@.type == "featured_tours").items[*] ? (@ == $k)', jsonb_build_object('k', k));
  elsif p_type = 'testimonial' then
    select count(*) into n from public.published_entries e
    where e.entity_type = 'homepage' and jsonb_path_exists(e.payload, '$.sections[*].items[*] ? (@ == $k)', jsonb_build_object('k', k));
  end if;
  return n;
end;
$$;

create function private.unpublish_entity(p_type text, p_id uuid, p_actor uuid, p_archive boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare tbl text := case when p_type = 'homepage' then 'homepage_sections' else private.entity_table(p_type) end;
begin
  if tbl is null then
    raise exception 'publish_validation: unknown content type %', p_type using errcode = 'P0001';
  end if;
  perform set_config('amajo.publishing', 'on', true);
  if private.published_dependents(p_type, p_id) > 0 then
    raise exception 'publish_validation: other published content depends on this record' using errcode = 'P0001';
  end if;
  delete from public.published_entries where entity_type = p_type and entity_id = p_id;
  if p_type = 'homepage' then
    update public.homepage_sections set status = case when p_archive then 'archived'::public.content_status else 'draft' end
      where id is not null;
  else
    execute format('update public.%I set status = $1, archived_at = case when $2 then now() end where id = $3', tbl)
      using case when p_archive then 'archived'::public.content_status else 'draft'::public.content_status end, p_archive, p_id;
  end if;
  perform private.audit(p_actor, case when p_archive then 'content.archive' else 'content.unpublish' end, p_type, p_id);
end;
$$;

-- Publication state can only change inside publish/unpublish, never by a direct edit.
create function private.guard_publication_state()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(current_setting('amajo.publishing', true), '') = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.status <> 'draft' or new.published_revision_id is not null or new.published_at is not null then
      raise exception 'New content starts as a draft; use publish_content()' using errcode = 'P0001';
    end if;
  elsif (new.status, new.published_revision_id, new.published_at, new.archived_at)
        is distinct from (old.status, old.published_revision_id, old.published_at, old.archived_at) then
    raise exception 'Publication state changes only through publish_content()/unpublish_content()' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['destinations', 'experiences', 'attractions', 'tours', 'services', 'pages',
                           'testimonials', 'team_members', 'site_settings', 'homepage_sections']
  loop
    execute format('create trigger %I before insert or update on public.%I for each row execute function private.guard_publication_state()',
                   t || '_publication_guard', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Authorized entry points (editors and administrators only)
-- ---------------------------------------------------------------------------
create function public.publish_content(p_entity_type text, p_entity_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_content_manager() then
    raise exception 'Not authorized to publish content' using errcode = '42501';
  end if;
  return private.publish_entity(p_entity_type, p_entity_id, (select auth.uid()));
end;
$$;

create function public.unpublish_content(p_entity_type text, p_entity_id uuid, p_archive boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_content_manager() then
    raise exception 'Not authorized to unpublish content' using errcode = '42501';
  end if;
  perform private.unpublish_entity(p_entity_type, p_entity_id, (select auth.uid()), p_archive);
end;
$$;
