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
