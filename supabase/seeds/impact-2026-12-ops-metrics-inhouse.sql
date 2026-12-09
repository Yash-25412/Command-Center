-- One-off: adds the "Operational Metrics reporting moved in-house" impact
-- story (from Vinay's mail, 9 Dec 2026), credited to Aakar and Yash (the
-- "Me" row). Run after migration-reporting.sql and migration-impact-people.sql.
-- Safe to re-run: it skips if a story with this title already exists.

-- SPOC: Vinay (sender of the announcement). Set his function in Dashboard -> Team.
insert into spoc (name, function, team)
select 'Vinay', '', ''
where not exists (select 1 from spoc where lower(name) = 'vinay');

with s as (
  insert into impact_story (
    title, story_date, spoc_id, insight, suggested_action, business_action, action_date,
    metric, before_value, after_value, delta, post_analysis
  )
  select
    'Quarterly Operational Metrics reporting moved in-house (from BB Associates)',
    date '2026-12-09',
    (select id from spoc where lower(name) = 'vinay' order by created_at limit 1),
    'Quarterly Operational Metrics reporting was outsourced to an external partner (BB Associates), adding vendor cost and sending confidential business numbers outside the company.',
    'Bring the quarterly Operational Metrics reporting in-house, with Central Analytics supporting the transition alongside HR and Finance Controllership.',
    'Reporting moved in-house effective Q2 FY27; the first in-house cycle was delivered by Raghavendra, Archit and Ankita, with HR, Finance Controllership and Central Analytics support.',
    null,
    'Quarterly Operational Metrics reporting: delivery model and cost',
    'Outsourced to BB Associates',
    'In-house from Q2 FY27; first cycle completed successfully',
    'Vendor cost saved (add amount); confidential business numbers now stay within the company',
    'First in-house cycle completed successfully. Next: keep improving output quality and on-time completion each cycle. Announced by Vinay, with a special mention of Yash Verma (Central Analytics) for supporting the transition.'
  where not exists (
    select 1 from impact_story where title = 'Quarterly Operational Metrics reporting moved in-house (from BB Associates)'
  )
  returning id
)
insert into impact_story_person (story_id, person_id)
select s.id, p.id
from s
join person p on (lower(p.name) like 'aakar%' or p.is_me)
on conflict do nothing;
