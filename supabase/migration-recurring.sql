-- Recurring tasks.
-- A recurring task has a cadence (recur_every). Between occurrences its status
-- is 'recurring'. Activating it opens an occurrence (activated_at) and makes it
-- Active; marking it done stamps delivered_at on that occurrence, moves the
-- task's due_date to the next occurrence and returns it to 'recurring'.
--
-- Paste into Supabase Studio -> SQL Editor -> New query -> Run. Safe to re-run.

alter table task drop constraint if exists task_status_check;
alter table task add constraint task_status_check
  check (status in ('planned','active','waiting','blocked','review','done','cancelled','recurring'));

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
