-- One-off: Prachi Sota, Jyoti Bhakuni and Suyash Pal KRA sheets (Dec 2026) -> Command Center.
-- Adds their deliverables, project work, ad-hoc requests and impact stories, plus SPOCs.
-- Skips anything already present with the same title. Prachi's "Incentive Check" and
-- "Incentive Making" are left out: they're the existing "Maker & Checker of Incentive Processing".
-- Needs: migration-recurring, -review, -reporting, -task-spocs, -impact-people. Safe to re-run.

do $$
declare
  m uuid; t uuid; s uuid; pj uuid; r record;
begin
  create temp table _people(key text, id uuid) on commit drop;
  insert into _people values
    ('prachi', (select id from person where lower(name) like 'prachi%' order by created_at limit 1)),
    ('jyoti',  (select id from person where lower(name) like 'jyoti%'  order by created_at limit 1)),
    ('suyash', (select id from person where lower(name) like 'suyash%' order by created_at limit 1));
  if exists (select 1 from _people where id is null) then
    raise exception 'Could not find Prachi, Jyoti or Suyash in the team list';
  end if;

  -- SPOCs (skipped if a SPOC with that name already exists)
  insert into spoc (name, function, team) select 'Archana Kumari', 'Rewards & Recognition', '' where not exists (select 1 from spoc where lower(name) = lower('Archana Kumari'));
  insert into spoc (name, function, team) select 'Dinesh Sood', 'Gig payouts', '' where not exists (select 1 from spoc where lower(name) = lower('Dinesh Sood'));
  insert into spoc (name, function, team) select 'Vaishali Rajput', 'Gig payouts', '' where not exists (select 1 from spoc where lower(name) = lower('Vaishali Rajput'));
  insert into spoc (name, function, team) select 'HR Team', 'HR', 'Team' where not exists (select 1 from spoc where lower(name) = lower('HR Team'));
  insert into spoc (name, function, team) select 'Business Teams', 'Business', 'Teams' where not exists (select 1 from spoc where lower(name) = lower('Business Teams'));
  insert into spoc (name, function, team) select 'Payroll Team', 'Payroll', 'Team' where not exists (select 1 from spoc where lower(name) = lower('Payroll Team'));
  insert into spoc (name, function, team) select 'Ops Team', 'Operations', 'Team' where not exists (select 1 from spoc where lower(name) = lower('Ops Team'));
  insert into spoc (name, function, team) select 'SST Team', 'SST', 'Team' where not exists (select 1 from spoc where lower(name) = lower('SST Team'));
  insert into spoc (name, function, team) select 'Product Team', 'Product', 'Team' where not exists (select 1 from spoc where lower(name) = lower('Product Team'));
  insert into spoc (name, function, team) select 'Offline Counselling Team', 'Offline Counselling', 'Team' where not exists (select 1 from spoc where lower(name) = lower('Offline Counselling Team'));
  insert into spoc (name, function, team) select 'Online Counselling Team', 'Online Counselling', 'Team' where not exists (select 1 from spoc where lower(name) = lower('Online Counselling Team'));
  insert into spoc (name, function, team) select 'Tushar Khurana', 'Pi OTT', '' where not exists (select 1 from spoc where lower(name) = lower('Tushar Khurana'));
  insert into spoc (name, function, team) select 'Mayank Tandon', 'Pi OTT', '' where not exists (select 1 from spoc where lower(name) = lower('Mayank Tandon'));
  insert into spoc (name, function, team) select 'Warehouse Team', 'Warehouse / Logistics', 'Team' where not exists (select 1 from spoc where lower(name) = lower('Warehouse Team'));
  insert into spoc (name, function, team) select 'Logistics Team', 'Logistics', 'Team' where not exists (select 1 from spoc where lower(name) = lower('Logistics Team'));
  insert into spoc (name, function, team) select 'ECOM Team', 'ECOM', 'Team' where not exists (select 1 from spoc where lower(name) = lower('ECOM Team'));

  create temp table _t(member text, title text, description text, every text, status text, work_type text,
                       effort text, proj text, spocs text[], created date) on commit drop;
  insert into _t values ('prachi', 'SAP data Pipelines for financial data migration ( PW Online, PW ECOM)', 'Owned and maintained all 8 data pipelines supporting PW Online and ECOM business data pipeline in SAP
Delivered via: Metabase , Jupyter Notebook ,Gitlab.', null, 'active', 'project', 'manual', null, array['Nitin Biyani']::text[], '2026-04-01');
  insert into _t values ('prachi', 'Data reconcillation between SAP Pipeline , DB & Zoho to ensure data accuraacy', 'Performed reconciliation of financial data flowing into SAP against source systems.
Delivered via: Metabase , Jupyter Notebook ,Gitlab.', null, 'active', 'project', 'manual', null, array['Nitin Biyani']::text[], '2026-04-01');
  insert into _t values ('prachi', 'Incentive Portal', 'Drive end-to-end coordination for the development and enhancement of the Incentive Policy Management Platform, managing product improvements and vision, development timelines, user flow testing, and onboarding across Business, Tech, and HR teams.', null, 'active', 'project', 'manual', 'org incentive%', array['Internal Team']::text[], '2026-04-01');
  insert into _t values ('prachi', 'Rewards', 'Monthly RnR data for Sales , Marketing & Support Team
Delivered via: Sheets.', 'monthly', 'recurring', 'deliverable', 'manual', 'org incentive%', array['Archana Kumari']::text[], '2026-04-01');
  insert into _t values ('prachi', 'TDS Certificate', 'Quaterly TDS Certificate Mailing Mailing to Gigs
Delivered via: Jupyter Notebook.', 'quarterly', 'recurring', 'deliverable', 'semi', 'org incentive%', array['Dinesh Sood','Vaishali Rajput']::text[], '2026-04-01');
  insert into _t values ('prachi', 'Invoices', 'Monthly Invoices Mailing to gigs on salary earned
Delivered via: Jupyter Notebook.', 'monthly', 'recurring', 'deliverable', 'semi', 'org incentive%', array['Dinesh Sood','Vaishali Rajput']::text[], '2026-04-01');
  insert into _t values ('prachi', 'Metabase & Power BI Dashboard', 'Developed a centralized Metabase & Power BI dashboard for SST and Business Operations teams, integrating Shopify and store-level e-commerce data to provide a unified view of orders, refunds, fulfilment, delivery, and returns for better tracking and operational decision-making
Delivered via: Metabase, Power BI.', null, 'done', 'project', 'manual', 'ecommerce analytics%', array['ECOM Team','Ops Team','SST Team']::text[], '2026-04-01');
  insert into _t values ('prachi', 'Sap Online BPSO Matview', 'Create, and maintain SAP Online BPSO matview for analytical and reconciliation purposes.
Also involved: Madhav (dags).', null, 'done', 'adhoc', 'manual', null, array['Nitin Biyani']::text[], null);
  insert into _t values ('prachi', 'All Org Matview', 'Creating All Org Orders Matview & Payu Orders flow in the matview
Purpose: Finance Data Single Source requirement.', null, 'done', 'adhoc', 'manual', null, array['Manik Sil']::text[], null);
  insert into _t values ('prachi', 'Data Reconcillation Query between tables of Vinniculum , Store/Shopify & Clickpost', '1. Perform status-wise reconciliation using Vinniculum logs, Clickpost logs, and Store logs to identify data mismatches, operational gaps, and missing status sync across systems                                                                   2. Improved Shopify–Vinculum reconciliation by identifying 698 missing orders, auditing 5,195 orders for payment mismatches, flagging 5,703 AWB mismatches and 1,534 missing tracking cases, and recommending external_order_reference mapping, which was implemented in silver_orders for accurate order reconciliation.', null, 'done', 'adhoc', 'manual', null, array['ECOM Team','Product Team','SST Team','Manik Sil']::text[], null);
  insert into _t values ('prachi', '14 Airflow DAGs', 'Wrote 14 Airflow DAGs for Automation & Mailing (dag_dw_lead_lsq_ob, dag_gew_walkin_lead_repo, dag_incentives_ca_wallah_team_bible, dag_incentives_saarthi_ias_team_bible, dag_med_ed_bda_coupons_mapping, dag_offline_counselling_campaign_data, dag_online_counselling_coupons_list, dag_online_counselling_units_mapper, dag_ps_onboarded_saathi_details, dag_pw_academy_payments_tp_fy25_26, dag_pw_talk_installed, dag_tc_central_campaign_passed_on_leads, dag_vi_finance_reconciliation_mail, dag_vp_daily_assigned_leads_central)', null, 'done', 'automation', 'automated', null, array['Internal Team','Manik Sil','Business Teams']::text[], null);
  insert into _t values ('prachi', 'Automation Scripts', 'Push Leads Passed on Data to DB for VP Counselling & TC Counselling (for 2 months)', null, 'done', 'automation', 'automated', null, array['Offline Counselling Team']::text[], null);
  insert into _t values ('suyash', 'Dates Confirmation Data', 'Provide the data for dates confirmation from the respective categories and update the tables for use by finance team in the process of revenue booking.
Delivered via: Metabase.', 'monthly', 'recurring', 'deliverable', 'semi', 'revenue assurance%', array['Manik Sil']::text[], '2026-04-01');
  insert into _t values ('suyash', 'Mismatch RCA DB vs Finance', 'Provide the reasons for the mismatch between the data in the db and the finance data
Delivered via: Excel.', 'monthly', 'recurring', 'deliverable', 'manual', 'revenue assurance%', array['Manik Sil']::text[], '2026-04-01');
  insert into _t values ('suyash', 'Data Correction and Updation', 'Provide and update the data based on correct logics once the RCA for mismatch is completed
Delivered via: Metabase.', 'monthly', 'recurring', 'deliverable', 'manual', 'data sanity%', array['Org Wide']::text[], '2026-04-01');
  insert into _t values ('suyash', 'SAP - Online', 'Maintain the query for online data migration into SAP. (includes product addition, revenue booking logic update etc)
Delivered via: SQL Query.', 'weekly', 'recurring', 'deliverable', 'manual', null, array['Nitin Biyani']::text[], '2026-04-01');
  insert into _t values ('suyash', 'SAP - Ecom (store + shopify)', 'Maintain the query for ecom data migration into SAP. (includes product addition, revenue booking logic update etc)
Delivered via: SQL Query.', 'weekly', 'recurring', 'deliverable', 'manual', null, array['Nitin Biyani']::text[], '2026-04-01');
  insert into _t values ('suyash', 'SAP - Process Automation', 'Automate the process of manual order update in the SAP portal using UI Path Studio
Delivered via: UI Path Project File.', 'monthly', 'recurring', 'automation', 'manual', null, array['Nitin Biyani']::text[], '2026-04-01');
  insert into _t values ('suyash', 'Matview Maintenance', 'Process of integrating and maintain the updated data calculation logic in the matviews
Delivered via: Metabase.', 'daily', 'recurring', 'deliverable', 'semi', 'data sanity%', array['Org Wide']::text[], '2026-04-01');
  insert into _t values ('jyoti', 'Daily Inventory Mail', 'Automated the daily inventory reporting process for PW Academy, providing hourly inventory visibility to help manage orders against respective SKU codes. Also resolved the dependency on manually sharing new SKU details every day.', 'daily', 'recurring', 'deliverable', 'automated', 'ecommerce analytics%', array['ECOM Team']::text[], '2026-04-01');
  insert into _t values ('jyoti', 'Daily Data Dump for warehouse performance', 'Prepared and automated daily data sharing with the warehouse team, covering inventory availability, order bifurcation and inventory holding ageing to support daily operational planning.', 'daily', 'recurring', 'deliverable', 'automated', 'ecommerce analytics%', array['Warehouse Team']::text[], '2026-04-01');
  insert into _t values ('jyoti', 'Return Orders Inbound Tracking', 'Developed a tracking mechanism for returned orders received at the warehouse to monitor whether the returned inventory is accepted or rejected, providing visibility to the Logistics team for tracking and follow-up.', null, 'done', 'project', 'manual', 'ecommerce analytics%', array['Logistics Team']::text[], '2026-04-01');
  insert into _t values ('jyoti', 'Daily Business Mail', 'Developed a daily business performance report providing visibility into key business metrics across different levels to support business monitoring and decision-making.', 'daily', 'recurring', 'deliverable', 'automated', 'ecommerce analytics%', array['ECOM Team']::text[], '2026-04-01');
  insert into _t values ('jyoti', 'Daily Operations Mail', 'Developed a daily operational report covering inventory health and inbound process performance, enabling warehouse and operations teams to monitor daily activities and identify operational gaps.', 'daily', 'recurring', 'deliverable', 'automated', 'ecommerce analytics%', array['Warehouse Team','Ops Team']::text[], '2026-04-01');
  insert into _t values ('jyoti', 'Inventory Forecasting', 'Working on inventory forecasting using multiple business and operational parameters. Category-level forecasting logic has been established, while store-order-based projection logic is in progress to improve inventory planning and demand visibility.', null, 'active', 'project', 'manual', 'ecommerce analytics%', array['ECOM Team']::text[], '2026-04-01');
  insert into _t values ('jyoti', 'Kitting Orders', 'Developed visibility into inventory currently in the kitting stage, addressing the earlier gap in tracking such inventory and providing warehouse teams with better visibility into stock undergoing kitting operations.', null, 'done', 'project', 'manual', 'ecommerce analytics%', array['Warehouse Team']::text[], '2026-04-01');
  insert into _t values ('jyoti', 'Inbound Data Issues and RCA', 'Identified data discrepancies across inbound, QC and putaway reports, performed root cause analysis and worked on identifying solutions to improve data accuracy and reporting reliability.', null, 'done', 'project', 'manual', 'ecommerce analytics%', array['Warehouse Team']::text[], '2026-04-01');
  insert into _t values ('jyoti', 'Flipkart Data Issues and RCA', 'Performed root cause analysis of Flipkart data discrepancies and data loss to identify reporting gaps and validate the reported figures against internal data sources.', null, 'done', 'project', 'manual', 'ecommerce analytics%', array['ECOM Team']::text[], '2026-04-01');
  insert into _t values ('jyoti', 'Order Pendency Mail', 'Automated email reporting for orders stuck in confirmed and pending stages, providing visibility to KAMs for timely follow-up and resolution of pending orders.', 'daily', 'recurring', 'deliverable', 'automated', 'ecommerce analytics%', array['ECOM Team']::text[], '2026-04-01');
  insert into _t values ('jyoti', 'Metabase Inventory View', 'Developed an inventory reporting view in Metabase for Business and Logistics teams, providing visibility into inventory availability and supporting inventory-related operational decisions.', null, 'done', 'project', 'manual', 'ecommerce analytics%', array['ECOM Team','Logistics Team']::text[], '2026-04-01');

  for r in select * from _t loop
    if exists (select 1 from task where lower(title) = lower(r.title)) then continue; end if;
    m := (select id from _people where key = r.member);
    pj := case when r.proj is null then null else (select id from project where lower(name) like r.proj order by created_at limit 1) end;
    insert into task (title, description, doer_id, status, priority, due_date, project_id, recur_every,
                      work_type, effort_mode, spoc_id, created_at, last_activity_at)
    values (r.title, r.description, m, r.status, 'med',
            case r.every when 'daily' then date '2026-12-10' when 'weekly' then date '2026-12-14'
                         when 'monthly' then date '2027-01-05' when 'quarterly' then date '2027-01-15' end,
            pj, r.every, r.work_type, r.effort,
            (select id from spoc where lower(name) = lower(r.spocs[1]) order by created_at limit 1),
            coalesce(r.created, current_date)::timestamp + interval '12 hours', now())
    returning id into t;
    insert into task_assignee (task_id, person_id) values (t, m) on conflict do nothing;
    insert into task_spoc (task_id, spoc_id)
      select t, id from spoc where lower(name) = any (select lower(x) from unnest(r.spocs) x) on conflict do nothing;
    insert into entry (task_id, kind, body) values (t, 'update',
      'Added from the KRA sheet (Dec 2026).' ||
      case when r.status = 'done' then ' Already completed; set the real Done on date in the sidebar.' else '' end);
  end loop;

  create temp table _s(member text, title text, proj text, spoc text, insight text, suggested text, action text,
                       metric text, before_v text, after_v text, delta text, analysis text) on commit drop;
  insert into _s values ('prachi', 'Automation of Monthly Payout Reporting', null, 'Tushar Khurana', 'Monthly reporting of VI orders processed through the PI OTT platform for invoicing support for Finance Team & Automating the same Automated the monthly payout reporting for Finance invoicing support.', 'Use the automated monthly report for invoicing instead of manual compilation.', 'Automated report adopted for monthly invoicing support (Pi OTT; SPOCs Tushar Khurana, Mayank Tandon).', 'Effort on monthly payout reporting', 'Manual monthly reporting', 'Automated monthly report', 'Saving 9-12 days of effort a year', '');
  insert into _s values ('prachi', 'Online Incentive Threshold Optimization', 'org incentive%', 'Online Counselling Team', 'The existing incentive eligibility threshold required counsellors to achieve a minimum sales target. However, 93–98% of counsellors were meeting the eligibility criteria, indicating that the thresholds needed reassessment in line with current business performance. The analysis aimed to optimize incentive costs by approximately 24% (₹1.2 Cr half-yearly).', 'Revise the online counselling incentive eligibility thresholds in line with current business performance.', 'Ongoing with the Online Counselling team and HR.', 'Incentive cost (half-yearly)', '93-98% of counsellors meeting eligibility', 'Revised thresholds (proposed)', 'Potential 24% reduction in incentive cost (about ₹1.2 Cr half-yearly)', 'Ongoing; impact to be confirmed once thresholds are revised.');
  insert into _s values ('prachi', 'Data Accuracy & Reconcillation during migration from PW Store to Shopify', 'ecommerce analytics%', 'ECOM Team', 'During the migration from PW Store to Shopify there were missing orders and payment / AWB number mismatches. Improved Shopify–Vinculum reconciliation by identifying 698 missing orders, auditing 5,195 orders for payment mismatches, flagging 5,703 AWB mismatches and 1,534 missing tracking cases, and recommending external_order_reference mapping, which was implemented in silver_orders for accurate order reconciliation.', 'Map external_order_reference for order reconciliation.', 'external_order_reference mapping implemented in silver_orders.', 'Order reconciliation accuracy (Shopify vs Vinculum)', 'Missing orders and payment / AWB mismatches', 'Reconciled via external_order_reference mapping', '698 missing orders found; 5,195 orders audited for payment mismatches; 5,703 AWB mismatches and 1,534 missing tracking cases flagged', '');
  insert into _s values ('prachi', 'Cost Optimization in Incentives', 'org incentive%', 'HR Team', 'Worked on Cost reduction in incentives - ( Flagging Incentive Leakage & Respective Discussions with Teams: Power Batch SSM , Curious JR , Online Counselling , Offline Marketing , Medharthi , Offline etc.)', 'Regions where targets for members could be increased , Introduction of Transition season in Online Counselling , Reduction in Incentive Slabs / % Share for verticals earlier Onboarded as New Business with liberal policy structures and are currently successfully creating revenue & have built brand value in the market', 'Discussed with the respective business teams (Power Batch SSM, Curious JR, Online Counselling, Offline Marketing, Medharthi, Offline).', 'Incentive cost', 'Incentive leakage; liberal slabs for matured verticals', 'Leakage flagged; target and slab revisions proposed', 'Cost reduction in incentives (add amount)', '');
  insert into _s values ('prachi', 'Incentive Calculation Automation', 'org incentive%', 'Payroll Team', 'incentive calculation is a recurring process especially when there are no chnages in the policy , have written and maintained 20+ automations in finance & payroll payout using Python , Google sheets , SQL, Airflow for faster calculation', 'Automate recurring incentive calculations where policies are unchanged.', '20+ automations written and maintained for finance and payroll payouts (Python, Google Sheets, SQL, Airflow).', 'Incentive calculation time', 'Manual recurring calculations', '20+ automated calculations', 'Faster incentive calculation (add time saved)', '');
  insert into _s values ('suyash', 'SAP Automation using UI Path Studio', null, 'Nitin Biyani', 'The SAP team had a task to update the data against an order item manually in the portal. On a monthly basis, 50-60K orders were to be updated.', 'Automation project using UI Path Studio', 'Automation project using UI Path Studio for SAP order updates.', 'Manual effort on SAP order updates', '50-60K orders a month updated manually in the SAP portal', 'Automated with UI Path Studio', 'Saves 5-6 hours of effort per day', 'We can use UI Path Studio to automate this process and can save 5-6 hours per day of effort.');
  insert into _s values ('jyoti', 'Inventory Dashboard', 'ecommerce analytics%', 'ECOM Team', 'Limited consolidated visibility into physical and virtual inventory, SKU-level and child-level stock health, ageing inventory, procurement progress and inbound operations made it difficult to identify stock-related risks and operational bottlenecks. Shared visibility into DRR, DOI, inventory health classification, FMSD, child-level ageing, last-sale dates and non-moving inventory.', 'Prioritise replenishment of OOS and low-stock SKUs, review overstock and dead inventory for liquidation, take action on old child inventory with no recent sales', '', '', '', '', '', '');
  insert into _s values ('jyoti', 'BOM Inventory', 'ecommerce analytics%', 'ECOM Team', 'The warehouse team needed visibility into how many kits could be assembled using the available inventory of individual child SKUs. Without BOM-level inventory mapping, identifying actual kit-building capacity was difficult. Developed a BOM-based inventory view to calculate the number of buildable kits using available child SKU inventory, highlighting component-level availability and constraints affecting kit production.', 'Use the buildable kit quantity to plan kitting activities, identify child SKUs restricting kit production and prioritise replenishment of components required to fulfil kit demand.', '', '', '', '', '', '');
  insert into _s values ('jyoti', 'Warehouse Operations & Cost Dashboard', 'ecommerce analytics%', 'Warehouse Team', 'Limited consolidated visibility into warehouse storage utilisation, manpower deployment, labour costs, logistics expenditure, delivery performance and scrap costs made it challenging to identify operational inefficiencies and cost optimisation opportunities. Provided visibility into bin utilisation at bin and SKU levels, identifying underutilised, fully utilised and overutilised bins. Also highlighted labour attendance, average daily headcount, labour cost utilisation, logistics expenditure, OTIF%, order journey TAT, fulfilment performance and scrap-related costs.', 'Optimise warehouse storage allocation based on bin capacity, review manpower deployment and labour utilisation, identify opportunities to control logistics costs, address delivery delays affecting OTIF performance and investigate major scrap cost contributors.', '', '', '', '', '', '');

  for r in select * from _s loop
    if exists (select 1 from impact_story where lower(title) = lower(r.title)) then continue; end if;
    insert into impact_story (title, story_date, project_id, spoc_id, insight, suggested_action, business_action,
                              metric, before_value, after_value, delta, post_analysis)
    values (r.title, date '2026-12-09',
            case when r.proj is null then null else (select id from project where lower(name) like r.proj order by created_at limit 1) end,
            (select id from spoc where lower(name) = lower(r.spoc) order by created_at limit 1),
            r.insight, r.suggested, r.action, r.metric, r.before_v, r.after_v, r.delta, r.analysis)
    returning id into s;
    insert into impact_story_person (story_id, person_id)
      select s, id from _people where key = r.member on conflict do nothing;
  end loop;
end $$;
