-- Reference files for AI Business Assistant projects: run this once in the
-- Supabase SQL editor, after assistant.sql and assistant_designer.sql.
-- Safe to run again.
--
-- Files live in a private storage bucket. Each one has a row here saying which
-- step (and whether it's an input or output) it belongs to. The browser adds
-- the row first and then uploads to exactly that row's path, so the row's
-- rules (own project, still a draft, 20 files) also guard the storage.

create table if not exists assistant_project_files (
  id uuid primary key,
  project_id uuid not null references assistant_projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Null for general files that don't belong to one step.
  step_id text check (char_length(step_id) between 1 and 64),
  slot text not null check (slot in ('input', 'output', 'general')),
  file_name text not null check (char_length(file_name) between 1 and 200),
  path text not null unique,
  size_bytes bigint not null check (size_bytes between 1 and 10485760),
  mime_type text not null check (char_length(mime_type) <= 120),
  created_at timestamptz not null default now(),
  check ((slot = 'general') = (step_id is null))
);

create index if not exists idx_assistant_project_files_project
  on assistant_project_files (project_id, created_at);

create or replace function assistant_limit_project_files() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from assistant_project_files where project_id = new.project_id) >= 20 then
    raise exception 'A project can have up to 20 files. Remove one to add another.'
      using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists trg_assistant_project_files_limit on assistant_project_files;
create trigger trg_assistant_project_files_limit before insert on assistant_project_files
  for each row execute function assistant_limit_project_files();

-- ── Who can see and change the rows ───────────────────────────────────────

alter table assistant_project_files enable row level security;
revoke all on assistant_project_files from anon;
revoke update on assistant_project_files from authenticated;

drop policy if exists "project file: read own" on assistant_project_files;
create policy "project file: read own" on assistant_project_files
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "project file: add to own draft" on assistant_project_files;
create policy "project file: add to own draft" on assistant_project_files
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and path like user_id::text || '/' || project_id::text || '/' || id::text || '.%'
    and exists (
      select 1 from assistant_projects p
      where p.id = project_id and p.user_id = (select auth.uid()) and p.status = 'draft'
    )
  );

drop policy if exists "project file: remove from own draft" on assistant_project_files;
create policy "project file: remove from own draft" on assistant_project_files
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from assistant_projects p
      where p.id = project_id and p.user_id = (select auth.uid()) and p.status = 'draft'
    )
  );

-- ── Private bucket: 10 MB per file, known document and image types only ───

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'assistant-files', 'assistant-files', false, 10485760,
  array[
    'image/png', 'image/jpeg', 'image/webp', 'image/gif',
    'application/pdf', 'text/plain', 'text/csv',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "assistant files: read own" on storage.objects;
create policy "assistant files: read own" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'assistant-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "assistant files: upload to own draft" on storage.objects;
create policy "assistant files: upload to own draft" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'assistant-files'
    and exists (
      select 1 from public.assistant_project_files f
      join public.assistant_projects p on p.id = f.project_id
      where f.path = storage.objects.name
        and f.user_id = (select auth.uid())
        and p.status = 'draft'
    )
  );

drop policy if exists "assistant files: remove from own draft" on storage.objects;
create policy "assistant files: remove from own draft" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'assistant-files'
    and exists (
      select 1 from public.assistant_project_files f
      join public.assistant_projects p on p.id = f.project_id
      where f.path = storage.objects.name
        and f.user_id = (select auth.uid())
        and p.status = 'draft'
    )
  );
