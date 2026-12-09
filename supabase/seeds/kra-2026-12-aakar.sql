-- One-off: Aakar Bhardwaj's KRA sheet (Dec 2026) -> Command Center.
-- Adds his recurring deliverables, ad-hoc requests and impact stories, plus
-- team-level SPOCs. Skips anything already present with the same title, and
-- leaves out "Monthly revenue creation & reporting" (same as the existing
-- "Category and Center Revenue Summary").
-- Needs: migration-recurring, -reporting, -task-spocs, -impact-people.
-- Safe to re-run.

do $$
declare
  aakar uuid := (select id from person where lower(name) like 'aakar%' order by created_at limit 1);
  p_youtube uuid := (select id from project where lower(name) like 'youtube analytics%' order by created_at limit 1);
  p_royalty uuid := (select id from project where lower(name) like 'royalty analytics%' order by created_at limit 1);
  p_quarterly uuid := (select id from project where lower(name) like 'quarterly figures%' order by created_at limit 1);
  t uuid;
  s uuid;
  sp record;
begin
  if aakar is null then
    raise exception 'No team member named Aakar found';
  end if;

  -- Team-level SPOCs (reuse existing people for FP&A and Finance).
  for sp in
    select * from (values
      ('ECOM Team', 'ECOM', 'Team'),
      ('Marketing Team', 'Marketing', 'Team'),
      ('Exam category teams', 'Content', 'Team'),
      ('CFO', 'Finance leadership', ''),
      ('Business Finance', 'Finance', 'Team'),
      ('Leadership / IPO team', 'Leadership', 'Team'),
      ('COS', 'Marketing / Growth', ''),
      ('L2', 'Cross-functional', 'Leadership'),
      ('Product / Tech / Academic teams', 'Product', 'Team'),
      ('Product / CX / Marketing / Batch Ops', 'Product & CX', 'Team')
    ) v(name, fn, team)
  loop
    insert into spoc (name, function, team)
    select sp.name, sp.fn, sp.team
    where not exists (select 1 from spoc where lower(spoc.name) = lower(sp.name));
  end loop;

  ---------------------------------------------------------------- deliverables
  -- helper pattern per task: insert if the title is new, then assignee + SPOCs + journey note
  create temp table if not exists _kra_tasks (
    title text, description text, every text, due date, project uuid, effort text, spocs text[]
  ) on commit drop;
  delete from _kra_tasks;
  insert into _kra_tasks values
    ('3P Channel Sales data pipeline',
     'Automated, centralized e-commerce 3P channel sales data pipeline (Python, SQL, ETL) feeding a single data source; daily ingestion, additions of new channels and ongoing maintenance.' || chr(10) || 'Delivered via: Python, centralized database.',
     'daily', date '2026-12-10', null, 'automated', array['ECOM Team']),
    ('Cart-to-order conversion funnel tracking',
     'SQL-based weekly product funnel tracking across finance categories to spot checkout drop-offs and optimization opportunities.' || chr(10) || 'Delivered via: weekly report.',
     'weekly', date '2026-12-14', null, 'automated', array['Marketing Team']),
    ('YouTube channel analytics refresh (350+ channels)',
     'Scheduled refreshes of YouTube (350+ channels) via browser extension, extraction console and central database; CTR and audience-retention insights for exam category teams (titles, thumbnails, lecture pacing, hooks).' || chr(10) || 'Delivered via: centralised database, YouTube analytics BI web app.',
     'daily', date '2026-12-10', p_youtube, 'automated', array['Exam category teams']),
    ('Category-wise engagement time to Finance',
     'Monthly category-wise engagement time data shared with Finance.' || chr(10) || 'Delivered via: centralised database, email.',
     'monthly', date '2027-01-05', null, 'automated', array['Vinay Tripathi']),
    ('Author royalty execution (physical + digital books)',
     'One-click Python automation for quarterly royalty computation and reconciliation (earlier a 7-day manual process); plus royalty analytics web app for author, portfolio and SKU-level profitability.' || chr(10) || 'Delivered via: Python automation + web app.',
     'quarterly', date '2027-01-15', p_royalty, 'automated', array['ECOM Team', 'Manik Sil']),
    ('Quarterly results creation & reporting',
     'End-to-end analytics delivery for SEBI DRHP/RHP filings; org-wide product, growth and revenue analytics automated via GA4, Python, SQL and Alteryx.' || chr(10) || 'Delivered via: reports.',
     'quarterly', date '2027-01-31', p_quarterly, 'semi', array['Manik Sil', 'Leadership / IPO team']);

  -- ad-hoc requests (raised on the requested date, left Active for you to close)
  create temp table if not exists _kra_adhoc (
    title text, description text, raised date, spocs text[]
  ) on commit drop;
  delete from _kra_adhoc;
  insert into _kra_adhoc values
    ('Signups and marketing campaign analysis',
     'Signup acquisition and quality, campaign effectiveness, retargeting strategy, signup-to-conversion funnel and overall conversion improvement. (Marketing / Growth)',
     date '2026-12-01', array['COS']),
    ('Wispr Flow and other AI use cases with departments',
     'Connect AI tools and use cases with departments to improve productivity. (Cross-functional)',
     date '2026-10-01', array['L2']),
    ('Amazon S3 bucket access script: creation, additions, maintenance',
     'Script giving teams access to S3 bucket data, extended and maintained as needed. (Tech / Data)',
     date '2026-09-01', array['ECOM Team']);

  for sp in select * from _kra_tasks loop
    if not exists (select 1 from task where lower(title) = lower(sp.title)) then
      insert into task (title, description, doer_id, status, priority, due_date, project_id, recur_every,
                        work_type, effort_mode, spoc_id, created_at, last_activity_at)
      values (sp.title, sp.description, aakar, 'recurring', 'med', sp.due, sp.project, sp.every,
              'deliverable', sp.effort,
              (select id from spoc where lower(name) = lower(sp.spocs[1]) order by created_at limit 1),
              timestamptz '2026-04-01 12:00+05:30', now())
      returning id into t;
      insert into task_assignee (task_id, person_id) values (t, aakar) on conflict do nothing;
      insert into task_spoc (task_id, spoc_id)
        select t, id from spoc where lower(name) = any (select lower(x) from unnest(sp.spocs) x) on conflict do nothing;
      insert into entry (task_id, kind, body) values (t, 'update', 'Added from Aakar''s KRA sheet (Dec 2026).');
    end if;
  end loop;

  for sp in select * from _kra_adhoc loop
    if not exists (select 1 from task where lower(title) = lower(sp.title)) then
      insert into task (title, description, doer_id, status, priority, project_id, work_type, spoc_id, created_at, last_activity_at)
      values (sp.title, sp.description, aakar, 'active', 'med', null, 'adhoc',
              (select id from spoc where lower(name) = lower(sp.spocs[1]) order by created_at limit 1),
              (sp.raised::timestamp + interval '12 hours') at time zone 'Asia/Kolkata', now())
      returning id into t;
      insert into task_assignee (task_id, person_id) values (t, aakar) on conflict do nothing;
      insert into task_spoc (task_id, spoc_id)
        select t, id from spoc where lower(name) = any (select lower(x) from unnest(sp.spocs) x) on conflict do nothing;
      insert into entry (task_id, kind, body) values (t, 'update', 'Logged later from Aakar''s KRA sheet: requested on ' || sp.raised || '.');
    end if;
  end loop;

  ---------------------------------------------------------------- impact stories
  create temp table if not exists _kra_stories (
    title text, project uuid, spoc text, insight text, suggested text, action text,
    metric text, before_v text, after_v text, delta text, analysis text
  ) on commit drop;
  delete from _kra_stories;
  insert into _kra_stories values
    ('Quarterly royalty automation and analytics', p_royalty, 'ECOM Team',
     'Quarterly author royalty was a 7-day manual process with frequent reconciliation discrepancies and no profitability view by author, portfolio or SKU. Built one-click Python automation and a royalty analytics web app showing author-, portfolio- and SKU-level profitability, royalty cost and marketing spend efficiency.',
     'Use profitability and royalty-cost views to optimize royalty terms and marketing spend.',
     'Adopted for quarterly royalty processing (ECOM and Finance teams).',
     'Royalty processing time, reconciliation discrepancies, contribution margin',
     '7-day manual process; frequent discrepancies', 'One-click automation with profitability analytics',
     'Discrepancies down 60%; ~10% contribution margin improvement', ''),
    ('Day-1 monthly revenue visibility', null, 'CFO',
     'Official finance revenue arrives 6-9 days into the next month, delaying decisions, market guidance and forecasting. Built a revenue creation model (SQL, Python, Alteryx, Excel) giving revenue on day 1 of each month.',
     'Use day-1 revenue for decisions, guidance and forecast preparation instead of waiting for the official release.',
     'Used by CFO, Business Finance and FP&A for monthly decisions, guidance and forecasts.',
     'Monthly revenue availability', 'Day 6-9 of the following month', 'Day 1 of the month',
     'Decision-making, guidance and forecast preparedness accelerated by 80%+', ''),
    ('SEBI DRHP/RHP analytics and reporting automation', p_quarterly, 'Leadership / IPO team',
     'IPO filings needed accurate, auditable analytics, while org-wide reporting was manual and slow. Owned end-to-end analytics for DRHP/RHP filings and automated product, growth and revenue reporting (GA4, Python, SQL, Alteryx).',
     'Use automated reporting for filings and recurring org-wide reviews.',
     'Supported the IPO listing on NSE and BSE; automated reporting adopted for org-wide reviews.',
     'Reporting efficiency and team productivity', 'Manual, slow org-wide reporting', 'Automated reporting for filings and reviews',
     'Reporting efficiency up 40%; team productivity up 50%', ''),
    ('3P channel single-source data pipeline', null, 'ECOM Team',
     '3P e-commerce channel data was scattered and manually compiled, hurting accuracy and turnaround. Engineered a centralized automated pipeline (Python, SQL, ETL) as a single source of truth.',
     'Use the central source for analytics, planning and decision-making.',
     'ECOM team uses the central source for analytics and planning.',
     'Analytics delivery TAT, manual effort, data accuracy', 'Scattered, manually compiled channel data', 'Single automated source of truth',
     'Analytics delivery TAT improved 30%; less manual effort; better data accuracy', ''),
    ('YouTube and social analytics ecosystem', p_youtube, 'Exam category teams',
     'YouTube reporting across 350+ channels was manual, with no structured link between title, thumbnail and retention insights and content decisions. Led a 0-to-1 product (BRD/PRD): multi-channel browser extension, configurable extraction console, central database and BI web app, sharing CTR and audience-retention insights.',
     'Refine titles and thumbnails, lecture pacing, hooks and topic structure.',
     'Exam category teams applied the guidance.',
     'Manual reporting effort; watch hours', 'Manual reporting across 350+ channels', 'Automated ecosystem with BI web app',
     'Manual reporting effort cut 80%; watch hours up 15%', ''),
    ('QuizWallah AI: AI-powered gamified testing', null, 'Product / Tech / Academic teams',
     'DPP engagement analysis showed shorter tests drive higher engagement; no adaptive or gamified testing product existed. Authored BRD and PRD, defined user journeys, features, event taxonomy and tracking; designed AI adaptive testing, personalization, gamification and weak-topic remediation.',
     'Build and launch QuizWallah AI with shorter, adaptive, gamified tests.',
     'Launched by Product, Tech and Academic teams.',
     'Test completion, learning outcomes, personalization', 'No adaptive or gamified testing product', 'QuizWallah AI live',
     '70% higher test completion; 1.5x learning outcomes; 100% personalized learning paths', ''),
    ('Cart-to-order conversion optimization', null, 'Marketing Team',
     'It was unclear where users dropped off between cart and order across finance categories. Weekly SQL funnel analysis identified checkout drop-offs by category.',
     'Fix checkout drop-off points and optimize the funnel.',
     'Marketing executed funnel optimizations.',
     'Cart-to-order conversion', 'Unclear drop-off points', 'Drop-offs tracked weekly and fixed',
     'Cart-to-order conversion improved 15%', ''),
    ('EdTech sentiment analysis (in progress)', null, 'Product / CX / Marketing / Batch Ops',
     'Feedback across ~10M comments on multiple platforms and languages is unstructured; user concerns and trends are not visible. Building a domain-specific sentiment model classifying sentiment, topics, subtopics and concerns into a structured dataset for BI dashboards, later a web product.',
     'Prioritize fixes for top complaints, act on suggestions, track emerging trends. (Expected impact; to be validated.)',
     'In progress.',
     'Visibility of user concerns and trends', 'Unstructured feedback (~10M comments)', 'Structured sentiment dataset and dashboards (in build)',
     'To be updated once the model is live', 'In progress; impact to be measured after launch.');

  for sp in select * from _kra_stories loop
    if not exists (select 1 from impact_story where lower(title) = lower(sp.title)) then
      insert into impact_story (title, story_date, project_id, spoc_id, insight, suggested_action, business_action,
                                metric, before_value, after_value, delta, post_analysis)
      values (sp.title, date '2026-12-09', sp.project,
              (select id from spoc where lower(name) = lower(sp.spoc) order by created_at limit 1),
              sp.insight, sp.suggested, sp.action, sp.metric, sp.before_v, sp.after_v, sp.delta, sp.analysis)
      returning id into s;
      insert into impact_story_person (story_id, person_id) values (s, aakar) on conflict do nothing;
    end if;
  end loop;
end $$;
