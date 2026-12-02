-- This project does not automatically grant API roles access to new tables, so the
-- privileges are explicit. Row Level Security (enabled on every public table) remains the
-- boundary for signed-in users; tables without a matching policy stay inaccessible.

grant usage on schema public to anon, authenticated, service_role;

-- Server-side tasks (intake, invitations, storage bookkeeping) use the secret key.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Signed-in staff: row access decided by RLS policies.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Defence in depth: records that only trusted functions may write get no direct write
-- privilege at all, regardless of policies.
revoke insert, update, delete on public.published_entries, public.content_revisions, public.audit_events,
  public.notification_outbox, public.staff_profiles, public.inquiry_status_events
  from authenticated;

-- Visitors: published snapshots only (granted in 20261202120300; restated for clarity).
grant select on public.published_entries to anon;

alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges for role postgres in schema public
  grant usage, select on sequences to authenticated, service_role;
