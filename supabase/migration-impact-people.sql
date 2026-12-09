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
