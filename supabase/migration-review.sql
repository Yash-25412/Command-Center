-- Review hand-over: a task moved to Review counts as delivered. delivered_at
-- stops the deadline clock (no carried / overdue / breach while a reviewer has
-- it); review_with records who is reviewing. The chase date reuses
-- task.follow_up_on. Idempotent: safe to run more than once.

alter table task add column if not exists delivered_at timestamptz;
alter table task add column if not exists review_with text;
