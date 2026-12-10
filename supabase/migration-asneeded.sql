-- "As needed" recurrence: the same task comes back whenever it's requested,
-- with no fixed schedule. Parked with no due date between runs.
-- Needs migration-recurring.sql (and -reporting.sql for the longer cadences).
-- Idempotent: safe to run more than once.
alter table task add column if not exists recur_every text;
alter table task drop constraint if exists task_recur_every_check;
alter table task add constraint task_recur_every_check
  check (recur_every is null or recur_every in ('daily','weekdays','weekly','fortnightly','monthly','quarterly','halfyearly','annual','asneeded'));
