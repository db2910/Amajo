-- Audit events and content revisions stay append-only, but deleting a staff account must
-- still be possible. The account's foreign keys use ON DELETE SET NULL, which the database
-- applies as a nested UPDATE (trigger depth > 1). Allow exactly that change, clearing the
-- actor, and nothing else.
create or replace function private.append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and pg_trigger_depth() > 1 then
    if tg_table_name = 'audit_events' and new.actor_id is null
       and (to_jsonb(new) - 'actor_id') = (to_jsonb(old) - 'actor_id') then
      return new;
    end if;
    if tg_table_name = 'content_revisions' and new.published_by is null
       and (to_jsonb(new) - 'published_by') = (to_jsonb(old) - 'published_by') then
      return new;
    end if;
  end if;
  raise exception '% is append-only', tg_table_name using errcode = 'P0001';
end;
$$;
