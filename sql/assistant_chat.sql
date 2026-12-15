-- Live chat between a client and the site owner, one conversation per project.
-- Run once in the Supabase SQL editor, after assistant.sql. Safe to run again.

-- ── Who the site owner is ─────────────────────────────────────────────────
-- Admins are listed by user id, never by email: sign-up doesn't confirm
-- addresses, so anyone could register with the owner's email. Only the
-- dashboard and the server can change this table. To add an admin:
--   insert into assistant_admins (user_id) values ('<User UID from Authentication → Users>');

create table if not exists assistant_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table assistant_admins enable row level security;
revoke all on assistant_admins from anon, authenticated;

create or replace function assistant_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.assistant_admins a where a.user_id = (select auth.uid()))
$$;
revoke all on function assistant_is_admin() from public, anon;
grant execute on function assistant_is_admin() to authenticated;

-- ── Messages ──────────────────────────────────────────────────────────────

create table if not exists assistant_chat_messages (
  id bigint generated always as identity primary key,
  project_id uuid not null references assistant_projects (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  -- True when the site owner wrote it, false for the client.
  from_owner boolean not null,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists idx_assistant_chat_messages_project
  on assistant_chat_messages (project_id, id);
create index if not exists idx_assistant_chat_messages_sender
  on assistant_chat_messages (sender_id, created_at desc);

-- Stops one client account from flooding the chat.
create or replace function assistant_limit_chat() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not new.from_owner and (
    select count(*) from assistant_chat_messages
    where sender_id = new.sender_id and created_at > now() - interval '1 hour'
  ) >= 60 then
    raise exception 'You''ve sent a lot of messages in the last hour. Please wait a little and try again.'
      using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists trg_assistant_chat_limit on assistant_chat_messages;
create trigger trg_assistant_chat_limit before insert on assistant_chat_messages
  for each row execute function assistant_limit_chat();

alter table assistant_chat_messages enable row level security;
revoke all on assistant_chat_messages from anon, authenticated;
grant select on assistant_chat_messages to authenticated;
-- Only these columns, so nobody can fake the time of a message.
grant insert (project_id, sender_id, from_owner, body) on assistant_chat_messages to authenticated;

drop policy if exists "chat: read own project" on assistant_chat_messages;
create policy "chat: read own project" on assistant_chat_messages
  for select to authenticated
  using (
    (select assistant_is_admin())
    or exists (select 1 from assistant_projects p where p.id = project_id and p.user_id = (select auth.uid()))
  );

drop policy if exists "chat: client writes" on assistant_chat_messages;
create policy "chat: client writes" on assistant_chat_messages
  for insert to authenticated
  with check (
    not from_owner
    and sender_id = (select auth.uid())
    and exists (select 1 from assistant_projects p where p.id = project_id and p.user_id = (select auth.uid()))
  );

drop policy if exists "chat: owner writes" on assistant_chat_messages;
create policy "chat: owner writes" on assistant_chat_messages
  for insert to authenticated
  with check (from_owner and sender_id = (select auth.uid()) and (select assistant_is_admin()));

-- ── How far each side has read ────────────────────────────────────────────

create table if not exists assistant_chat_reads (
  project_id uuid not null references assistant_projects (id) on delete cascade,
  -- Which side this row is for: the site owner (true) or the client (false).
  is_owner boolean not null,
  last_read_id bigint not null,
  primary key (project_id, is_owner)
);

alter table assistant_chat_reads enable row level security;
revoke all on assistant_chat_reads from anon, authenticated;
grant select, insert, update on assistant_chat_reads to authenticated;

drop policy if exists "chat reads: see both sides" on assistant_chat_reads;
create policy "chat reads: see both sides" on assistant_chat_reads
  for select to authenticated
  using (
    (select assistant_is_admin())
    or exists (select 1 from assistant_projects p where p.id = project_id and p.user_id = (select auth.uid()))
  );

drop policy if exists "chat reads: add own side" on assistant_chat_reads;
create policy "chat reads: add own side" on assistant_chat_reads
  for insert to authenticated
  with check (
    case when is_owner then (select assistant_is_admin())
    else exists (select 1 from assistant_projects p where p.id = project_id and p.user_id = (select auth.uid()))
    end
  );

drop policy if exists "chat reads: update own side" on assistant_chat_reads;
create policy "chat reads: update own side" on assistant_chat_reads
  for update to authenticated
  using (
    case when is_owner then (select assistant_is_admin())
    else exists (select 1 from assistant_projects p where p.id = project_id and p.user_id = (select auth.uid()))
    end
  )
  with check (
    case when is_owner then (select assistant_is_admin())
    else exists (select 1 from assistant_projects p where p.id = project_id and p.user_id = (select auth.uid()))
    end
  );

-- Unread messages per project for the caller: as a client, and as the owner.
create or replace function assistant_chat_unread()
returns table (project_id uuid, as_owner boolean, unread bigint)
language sql stable set search_path = public as $$
  select m.project_id, true, count(*)
  from assistant_chat_messages m
  left join assistant_chat_reads r on r.project_id = m.project_id and r.is_owner
  where (select assistant_is_admin()) and not m.from_owner and m.id > coalesce(r.last_read_id, 0)
  group by m.project_id
  union all
  select m.project_id, false, count(*)
  from assistant_chat_messages m
  join assistant_projects p on p.id = m.project_id and p.user_id = (select auth.uid())
  left join assistant_chat_reads r on r.project_id = m.project_id and not r.is_owner
  where m.from_owner and m.id > coalesce(r.last_read_id, 0)
  group by m.project_id
$$;
revoke all on function assistant_chat_unread() from public, anon;
grant execute on function assistant_chat_unread() to authenticated;

-- ── Live updates (the policies above also decide who receives them) ───────

do $$
declare t text;
begin
  foreach t in array array['assistant_chat_messages', 'assistant_chat_reads'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
