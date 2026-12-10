-- Command Center schema
-- Paste this whole file into Supabase Studio -> SQL Editor -> New query -> Run.
-- Safe to re-run: it drops and recreates its own tables only.

drop table if exists task_occurrence cascade;
drop table if exists reminder cascade;
drop table if exists capture cascade;
drop table if exists entry cascade;
drop table if exists link cascade;
drop table if exists milestone cascade;
drop table if exists routine cascade;
drop table if exists task_assignee cascade;
drop table if exists task cascade;
drop table if exists project cascade;
drop table if exists category cascade;
drop table if exists person cascade;

create table person (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_me boolean not null default false,
  role text,
  active boolean not null default true,
  hue int not null default 200,
  created_at timestamptz not null default now()
);

create table category (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  color text not null default '#6b675e',
  created_at timestamptz not null default now()
);

create table project (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  objective text default '',
  status text not null default 'active' check (status in ('active','paused','done','cancelled')),
  priority text not null default 'med' check (priority in ('high','med','low')),
  owner_id uuid references person(id) on delete set null,
  start_date date,
  target_date date,
  health_override text check (health_override in ('green','amber','red')),
  pinned boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table milestone (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references project(id) on delete cascade,
  name text not null,
  date date,
  done_at timestamptz,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table task (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  project_id uuid references project(id) on delete set null,
  doer_id uuid references person(id) on delete set null,
  category_id uuid references category(id) on delete set null,
  status text not null default 'planned' check (status in ('planned','active','waiting','blocked','review','done','cancelled','recurring')),
  priority text not null default 'med' check (priority in ('high','med','low')),
  start_date date,
  due_date date,
  next_action text default '',
  waiting_on text,
  waiting_since date,
  expected_by date,
  follow_up_on date,
  focus_on date,
  promised_to text,
  checklist jsonb not null default '[]',
  recurrence_id uuid,
  last_activity_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  archived_at timestamptz
);

create table task_assignee (
  task_id uuid not null references task(id) on delete cascade,
  person_id uuid not null references person(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (task_id, person_id)
);

create table entry (
  id uuid primary key default gen_random_uuid(),
  task_id uuid references task(id) on delete cascade,
  project_id uuid references project(id) on delete cascade,
  kind text not null check (kind in ('update','meeting','decision','status','system')),
  body text not null default '',
  reason text,
  occurred_at timestamptz not null default now(),
  status_from text,
  status_to text,
  person_id uuid references person(id) on delete set null,
  link_id uuid,
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  check (task_id is not null or project_id is not null)
);

create table link (
  id uuid primary key default gen_random_uuid(),
  task_id uuid references task(id) on delete cascade,
  project_id uuid references project(id) on delete cascade,
  url text not null,
  title text not null default '',
  type text default 'Link',
  description text default '',
  created_at timestamptz not null default now(),
  check (task_id is not null or project_id is not null)
);

create table routine (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  cadence text not null default 'weekly' check (cadence in ('daily','weekly','monthly')),
  doer_id uuid references person(id) on delete set null,
  category_id uuid references category(id) on delete set null,
  project_id uuid references project(id) on delete set null,
  next_due date not null default current_date,
  created_at timestamptz not null default now()
);

create table capture (
  id uuid primary key default gen_random_uuid(),
  text text not null,
  created_at timestamptz not null default now()
);

create index task_status_idx on task(status);
create index task_project_idx on task(project_id);
create index task_doer_idx on task(doer_id);
create index task_assignee_task_idx on task_assignee(task_id);
create index task_assignee_person_idx on task_assignee(person_id);
create index entry_task_idx on entry(task_id, occurred_at desc);
create index entry_project_idx on entry(project_id, occurred_at desc);
create index link_task_idx on link(task_id);
create index milestone_project_idx on milestone(project_id);

-- Single-user app: enable RLS and allow any authenticated request full access.
-- Locking sign-in to one email address happens in the app (middleware), not here.
alter table person enable row level security;
alter table category enable row level security;
alter table project enable row level security;
alter table milestone enable row level security;
alter table task enable row level security;
alter table task_assignee enable row level security;
alter table entry enable row level security;
alter table link enable row level security;
alter table routine enable row level security;
alter table capture enable row level security;

create policy "authenticated full access" on person for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on category for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on project for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on milestone for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on task for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on task_assignee for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on entry for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on link for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on routine for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on capture for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');


-- Runway reminders (same as migration-reminders.sql)

create table if not exists reminder (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  remind_on date not null default current_date,
  project_id uuid references project(id) on delete set null,
  person_id uuid references person(id) on delete set null,
  done_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists reminder_remind_on_idx on reminder(remind_on);
create index if not exists reminder_open_idx on reminder(remind_on) where done_at is null;

alter table reminder enable row level security;

drop policy if exists "authenticated full access" on reminder;
create policy "authenticated full access" on reminder
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');


-- Recurring tasks (same as migration-recurring.sql)
alter table task add column if not exists recur_every text;
alter table task drop constraint if exists task_recur_every_check;
alter table task add constraint task_recur_every_check
  check (recur_every is null or recur_every in ('daily','weekdays','weekly','fortnightly','monthly'));
create table if not exists task_occurrence (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references task(id) on delete cascade,
  due_on date,
  activated_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists task_occurrence_task_idx on task_occurrence(task_id, created_at desc);
alter table task_occurrence enable row level security;
drop policy if exists "authenticated full access" on task_occurrence;
create policy "authenticated full access" on task_occurrence
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- Athlete mode: Hybrid Athlete Quest progress (ticks per day, shin status,
-- boss test results) stored as one JSON row, like mastery_state.
-- Idempotent: safe to run more than once.

create table if not exists athlete_state (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table athlete_state enable row level security;

drop policy if exists "authenticated full access" on athlete_state;
create policy "authenticated full access" on athlete_state
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

insert into athlete_state (id, data) values ('singleton', '{}'::jsonb)
on conflict (id) do nothing;

-- Review hand-over: a task moved to Review counts as delivered. delivered_at
-- stops the deadline clock (no carried / overdue / breach while a reviewer has
-- it); review_with records who is reviewing. The chase date reuses
-- task.follow_up_on. Idempotent: safe to run more than once.

alter table task add column if not exists delivered_at timestamptz;
alter table task add column if not exists review_with text;

-- CA reporting: SPOC directory, member scope, reporting tags on tasks and
-- projects, longer cadences, and impact stories. Powers Dashboard -> CA report.
-- Idempotent: safe to run more than once.

-- Business / consumer SPOCs, reused everywhere (members, deliverables, ad-hoc, projects).
create table if not exists spoc (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  function text default '',
  team text default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table spoc enable row level security;
drop policy if exists "authenticated full access" on spoc;
create policy "authenticated full access" on spoc
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- Team member: operating scope + their usual SPOCs.
alter table person add column if not exists scope text default '';
create table if not exists person_spoc (
  person_id uuid not null references person(id) on delete cascade,
  spoc_id uuid not null references spoc(id) on delete cascade,
  primary key (person_id, spoc_id)
);
alter table person_spoc enable row level security;
drop policy if exists "authenticated full access" on person_spoc;
create policy "authenticated full access" on person_spoc
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- Task reporting tags. work_type null = derived (recurring -> deliverable,
-- no project -> adhoc, proactive project -> proactive, else project work).
alter table task add column if not exists work_type text;
alter table task drop constraint if exists task_work_type_check;
alter table task add constraint task_work_type_check
  check (work_type is null or work_type in ('deliverable','adhoc','proactive','automation','project'));
alter table task add column if not exists spoc_id uuid references spoc(id) on delete set null;
alter table task add column if not exists effort_mode text;
alter table task drop constraint if exists task_effort_mode_check;
alter table task add constraint task_effort_mode_check
  check (effort_mode is null or effort_mode in ('manual','semi','automated'));
alter table task add column if not exists hours_saved numeric; -- automation: hours saved per month

-- Longer cadences for recurring deliverables. (recur_every normally comes from
-- migration-recurring.sql; added here too so this file runs on its own.)
alter table task add column if not exists recur_every text;
alter table task drop constraint if exists task_recur_every_check;
alter table task add constraint task_recur_every_check
  check (recur_every is null or recur_every in ('daily','weekdays','weekly','fortnightly','monthly','quarterly','halfyearly','annual'));

-- Project: proactive vs requested, and who it served.
alter table project add column if not exists origin text;
alter table project drop constraint if exists project_origin_check;
alter table project add constraint project_origin_check check (origin is null or origin in ('proactive','requested'));
alter table project add column if not exists spoc_id uuid references spoc(id) on delete set null;

-- Impact stories: insight -> suggested action -> business action -> impact -> delta.
create table if not exists impact_story (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  story_date date not null default current_date, -- decides the financial year
  project_id uuid references project(id) on delete set null,
  task_id uuid references task(id) on delete set null,
  spoc_id uuid references spoc(id) on delete set null,
  insight text default '',
  suggested_action text default '',
  business_action text default '',
  action_date date,
  metric text default '',
  before_value text default '',
  after_value text default '',
  delta text default '',
  post_analysis text default '',
  created_at timestamptz not null default now()
);
alter table impact_story enable row level security;
drop policy if exists "authenticated full access" on impact_story;
create policy "authenticated full access" on impact_story
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- Several consumers/SPOCs per task (CA report). task.spoc_id stays as the
-- primary (first picked); task_spoc holds the full list.
-- Needs migration-reporting.sql first. Idempotent: safe to run more than once.

create table if not exists task_spoc (
  task_id uuid not null references task(id) on delete cascade,
  spoc_id uuid not null references spoc(id) on delete cascade,
  primary key (task_id, spoc_id)
);
alter table task_spoc enable row level security;
drop policy if exists "authenticated full access" on task_spoc;
create policy "authenticated full access" on task_spoc
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- CA team members credited on an impact story (who drove it).
-- Needs migration-reporting.sql first. Idempotent: safe to run more than once.
create table if not exists impact_story_person (
  story_id uuid not null references impact_story(id) on delete cascade,
  person_id uuid not null references person(id) on delete cascade,
  primary key (story_id, person_id)
);
alter table impact_story_person enable row level security;
drop policy if exists "authenticated full access" on impact_story_person;
create policy "authenticated full access" on impact_story_person
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- "As needed" recurrence: the same task comes back whenever it's requested,
-- with no fixed schedule. Parked with no due date between runs.
-- Needs migration-recurring.sql (and -reporting.sql for the longer cadences).
-- Idempotent: safe to run more than once.
alter table task add column if not exists recur_every text;
alter table task drop constraint if exists task_recur_every_check;
alter table task add constraint task_recur_every_check
  check (recur_every is null or recur_every in ('daily','weekdays','weekly','fortnightly','monthly','quarterly','halfyearly','annual','asneeded'));
