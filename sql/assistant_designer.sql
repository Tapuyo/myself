-- AI workflow designer: run this once in the Supabase SQL editor, after assistant.sql.
-- Safe to run again.

-- ── Workflow and requirements live on the project ──────────────────────────
-- Clients save these themselves while the project is a draft (the existing
-- "project: edit own draft" policy covers it). The AI endpoint writes them
-- with the service role.
alter table assistant_projects
  add column if not exists workflow jsonb,
  add column if not exists requirements jsonb;

alter table assistant_projects drop constraint if exists assistant_projects_design_size;
alter table assistant_projects add constraint assistant_projects_design_size check (
  (workflow is null or pg_column_size(workflow) < 200000)
  and (requirements is null or pg_column_size(requirements) < 50000)
);

-- ── Design chat between the client and the AI ─────────────────────────────
-- Only the server (service role) writes here, after checking the daily cap.
create table if not exists assistant_design_messages (
  id bigint generated always as identity primary key,
  project_id uuid not null references assistant_projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 8000),
  created_at timestamptz not null default now()
);

create index if not exists idx_assistant_design_messages_project
  on assistant_design_messages (project_id, id);
create index if not exists idx_assistant_design_messages_user
  on assistant_design_messages (user_id, created_at desc);

alter table assistant_design_messages enable row level security;

revoke all on assistant_design_messages from anon;
revoke insert, update, delete on assistant_design_messages from authenticated;

drop policy if exists "design message: read own" on assistant_design_messages;
create policy "design message: read own" on assistant_design_messages
  for select to authenticated
  using (user_id = (select auth.uid()));
