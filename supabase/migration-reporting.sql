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
