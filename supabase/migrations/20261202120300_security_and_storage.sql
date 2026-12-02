-- AMAJO Phase 5 · M1d: privileges, Row Level Security and storage.
-- Capability matrix (IMPLEMENTATION_PLAN §9):
--   anon          → published_entries only.
--   agent         → assigned inquiries, their notes and status history; own profile.
--   editor        → working content, media and revisions; publish via function; own profile.
--   administrator → everything above, all inquiries, staff profiles, outbox and audit events.

-- ---------------------------------------------------------------------------
-- Table privileges. TRUNCATE/REFERENCES/TRIGGER bypass or sidestep RLS, so remove them.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
grant select on public.published_entries to anon;
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke truncate, references, trigger on tables from authenticated;

revoke all on all tables in schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Function privileges: nothing is executable unless granted here.
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges for role postgres in schema private revoke execute on functions from public, anon, authenticated;

-- Pure validation helpers used by CHECK constraints are evaluated as the writing role.
grant execute on function private.plain_text(text, integer) to authenticated, service_role;
grant execute on function private.valid_text_list(text[], integer, integer) to authenticated, service_role;
grant execute on function private.valid_email(text) to authenticated, service_role;
grant execute on function private.valid_phone(text) to authenticated, service_role;

-- Role helpers are evaluated inside RLS policies as the signed-in user.
grant execute on function private.has_role(public.staff_role[]) to authenticated;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.is_content_manager() to authenticated;
grant execute on function private.is_staff() to authenticated;

-- Staff entry points; each checks the caller's role itself.
grant execute on function public.publish_content(text, uuid) to authenticated;
grant execute on function public.unpublish_content(text, uuid, boolean) to authenticated;
grant execute on function public.set_staff_access(uuid, public.staff_role, boolean) to authenticated;

-- Durable intake is reachable only with the server's secret key, never the publishable key.
revoke execute on function public.intake_submit_quote(jsonb, uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public.intake_submit_contact(jsonb, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.intake_submit_quote(jsonb, uuid, text, text, text) to service_role;
grant execute on function public.intake_submit_contact(jsonb, uuid, text, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security on every public table.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public'
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

-- Published snapshots: readable by everyone.
create policy "Published content is public" on public.published_entries
  for select to anon, authenticated using (true);

-- Working content, joins, media and revisions: editors and administrators.
do $$
declare t text;
begin
  foreach t in array array[
    'media_assets', 'destinations', 'experiences', 'destination_experiences', 'attractions', 'tours',
    'tour_destinations', 'tour_experiences', 'tour_attractions', 'itinerary_days', 'itinerary_activities',
    'services', 'service_destinations', 'service_experiences', 'attraction_media', 'tour_media', 'service_media',
    'pages', 'content_blocks', 'faqs', 'testimonials', 'team_members', 'site_settings',
    'homepage_sections', 'homepage_section_items']
  loop
    execute format(
      'create policy %I on public.%I for all to authenticated using ((select private.is_content_manager())) with check ((select private.is_content_manager()))',
      'Content managers manage ' || t, t);
  end loop;
end;
$$;

create policy "Content managers read revisions" on public.content_revisions
  for select to authenticated using ((select private.is_content_manager()));

-- Staff profiles: own row, or every row for administrators. Changes only via set_staff_access().
create policy "Staff read own profile; administrators read all" on public.staff_profiles
  for select to authenticated using (user_id = (select auth.uid()) or (select private.is_admin()));

-- Inquiries: administrators see all; agents only records assigned to them; editors none.
create policy "Administrators manage quote requests" on public.quote_requests
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Agents read assigned quote requests" on public.quote_requests
  for select to authenticated
  using (assigned_to = (select auth.uid()) and (select private.has_role('agent')));

create policy "Administrators manage contact messages" on public.contact_messages
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Agents read assigned contact messages" on public.contact_messages
  for select to authenticated
  using (assigned_to = (select auth.uid()) and (select private.has_role('agent')));

-- Child rows follow their parent's visibility (the parent's own RLS applies in the subquery).
create policy "Visible with parent quote" on public.quote_destinations
  for select to authenticated using (exists (select 1 from public.quote_requests q where q.id = quote_request_id));
create policy "Visible with parent quote" on public.quote_experiences
  for select to authenticated using (exists (select 1 from public.quote_requests q where q.id = quote_request_id));

create policy "Visible with parent inquiry" on public.inquiry_status_events
  for select to authenticated using (
    exists (select 1 from public.quote_requests q where q.id = quote_request_id)
    or exists (select 1 from public.contact_messages c where c.id = contact_message_id));

create policy "Visible with parent inquiry" on public.inquiry_notes
  for select to authenticated using (
    exists (select 1 from public.quote_requests q where q.id = quote_request_id)
    or exists (select 1 from public.contact_messages c where c.id = contact_message_id));
create policy "Staff add notes to inquiries they can see" on public.inquiry_notes
  for insert to authenticated with check (
    author_id = (select auth.uid()) and (select private.is_staff()) and (
      exists (select 1 from public.quote_requests q where q.id = quote_request_id)
      or exists (select 1 from public.contact_messages c where c.id = contact_message_id)));

create policy "Administrators read the outbox" on public.notification_outbox
  for select to authenticated using ((select private.is_admin()));
create policy "Administrators read audit events" on public.audit_events
  for select to authenticated using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- Storage: a private staging bucket and a public bucket for approved derivatives.
-- All writes happen on the server after an editor/administrator check, so no
-- client write policy exists. Staged originals are readable only by content managers.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('media-staging', 'media-staging', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('media-public', 'media-public', true, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "Content managers read staged media" on storage.objects
  for select to authenticated
  using (bucket_id = 'media-staging' and (select private.is_content_manager()));
