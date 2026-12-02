-- PL/pgSQL does not short-circuit AND, so table-specific columns must only be read inside
-- a branch for that table (the previous version read new.actor_id on content_revisions).
create or replace function private.append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and pg_trigger_depth() > 1 then
    -- ON DELETE SET NULL from a deleted staff account: allow clearing the actor only.
    if tg_table_name = 'audit_events' then
      if new.actor_id is null and (to_jsonb(new) - 'actor_id') = (to_jsonb(old) - 'actor_id') then
        return new;
      end if;
    elsif tg_table_name = 'content_revisions' then
      if new.published_by is null and (to_jsonb(new) - 'published_by') = (to_jsonb(old) - 'published_by') then
        return new;
      end if;
    end if;
  end if;
  raise exception '% is append-only', tg_table_name using errcode = 'P0001';
end;
$$;
