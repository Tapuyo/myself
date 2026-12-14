-- AI Business Assistant: client accounts and their projects.
-- Run once in the Supabase SQL editor (after schema.sql). Safe to re-run.
--
-- Unlike call_sessions and contacts (server-only), these tables are read and
-- written from the browser with the signed-in user's own session, so the
-- row-level security policies below are what keep each client to their own
-- rows. The browser only ever holds the public anon key.
--
-- Supabase dashboard setup (once):
--   1. Authentication → Sign In / Providers → Email: enabled. Sign-up works
--      either way: with "Confirm email" off clients are signed in at once;
--      turn it on later (once SMTP is set up) to require a confirmation link.
--   2. Authentication → URL Configuration: Site URL = https://johntaps.vercel.app,
--      and add these Redirect URLs (used by confirmation and password reset):
--        https://johntaps.vercel.app/assistant/**
--        http://localhost:5173/assistant/**
--   3. Authentication → Emails → SMTP: connect your own sender (e.g. Resend).
--      Supabase's built-in sender only allows a few emails an hour, which
--      password-reset emails depend on until then.

create extension if not exists pgcrypto;

-- ── Tables ──────────────────────────────────────────────────────────────

create table if not exists assistant_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null check (char_length(full_name) between 1 and 120),
  phone text not null check (char_length(phone) between 5 and 40),
  contact_method text not null default 'email'
    check (contact_method in ('email', 'phone', 'whatsapp')),
  country text check (char_length(country) <= 80),
  timezone text check (char_length(timezone) <= 80),
  business_name text not null check (char_length(business_name) between 1 and 160),
  industry text not null check (char_length(industry) between 1 and 80),
  job_title text check (char_length(job_title) <= 120),
  team_size text check (team_size in ('1', '2-10', '11-50', '51-200', '200+')),
  website text check (char_length(website) <= 300),
  business_description text not null
    check (char_length(business_description) between 1 and 2000),
  goals text check (char_length(goals) <= 2000),
  referral text check (char_length(referral) <= 200),
  -- Must be true: we only keep these details to follow up on their project.
  contact_consent boolean not null check (contact_consent),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Stages a project moves through. Clients can only create and edit drafts;
-- every later stage is set by the admin through the server (service role).
create table if not exists assistant_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text check (char_length(description) <= 2000),
  status text not null default 'draft' check (status in (
    'draft', 'submitted', 'in_progress', 'recording_ready',
    'changes_requested', 'approved', 'payment_requested', 'paid'
  )),
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_assistant_projects_user
  on assistant_projects (user_id, updated_at desc);

-- ── Triggers ────────────────────────────────────────────────────────────

create or replace function assistant_touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists trg_assistant_profiles_touch on assistant_profiles;
create trigger trg_assistant_profiles_touch before update on assistant_profiles
  for each row execute function assistant_touch_updated_at();

drop trigger if exists trg_assistant_projects_touch on assistant_projects;
create trigger trg_assistant_projects_touch before update on assistant_projects
  for each row execute function assistant_touch_updated_at();

-- Caps projects per client so a single account can't flood the table.
create or replace function assistant_limit_projects() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from assistant_projects where user_id = new.user_id) >= 10 then
    raise exception 'You can have up to 10 projects. Delete a draft to start a new one.'
      using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists trg_assistant_projects_limit on assistant_projects;
create trigger trg_assistant_projects_limit before insert on assistant_projects
  for each row execute function assistant_limit_projects();

-- ── Row-level security ──────────────────────────────────────────────────

alter table assistant_profiles enable row level security;
alter table assistant_projects enable row level security;

-- Signed-out visitors get nothing at all.
revoke all on assistant_profiles, assistant_projects from anon;

drop policy if exists "profile: read own" on assistant_profiles;
create policy "profile: read own" on assistant_profiles
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "profile: create own" on assistant_profiles;
create policy "profile: create own" on assistant_profiles
  for insert to authenticated
  with check (user_id = (select auth.uid()) and email = (select auth.jwt() ->> 'email'));

drop policy if exists "profile: update own" on assistant_profiles;
create policy "profile: update own" on assistant_profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and email = (select auth.jwt() ->> 'email'));

drop policy if exists "project: read own" on assistant_projects;
create policy "project: read own" on assistant_projects
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "project: create draft" on assistant_projects;
create policy "project: create draft" on assistant_projects
  for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'draft' and submitted_at is null);

drop policy if exists "project: edit own draft" on assistant_projects;
create policy "project: edit own draft" on assistant_projects
  for update to authenticated
  using (user_id = (select auth.uid()) and status = 'draft')
  with check (user_id = (select auth.uid()) and status = 'draft' and submitted_at is null);

drop policy if exists "project: delete own draft" on assistant_projects;
create policy "project: delete own draft" on assistant_projects
  for delete to authenticated
  using (user_id = (select auth.uid()) and status = 'draft');
