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
