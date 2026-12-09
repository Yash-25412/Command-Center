-- Fills the blank fields of Jyoti's three impact stories with wording derived
-- from her own KRA inputs (qualitative only; no figures were given). Only empty
-- fields are touched, so anything you've already typed is kept. Safe to re-run.
-- Run after kra-2026-12-prachi-jyoti-suyash.sql.

update impact_story set
  business_action = case when coalesce(business_action, '') = '' then
    'Business and warehouse teams use the dashboard to prioritise replenishment of out-of-stock and low-stock SKUs, review overstock and dead inventory for liquidation, and act on old child inventory with no recent sales.' else business_action end,
  metric = case when coalesce(metric, '') = '' then
    'Inventory visibility and stock health (OOS / low-stock SKUs, overstock, ageing and non-moving inventory)' else metric end,
  before_value = case when coalesce(before_value, '') = '' then
    'No consolidated view of physical and virtual inventory, SKU- and child-level stock health, ageing, procurement and inbound' else before_value end,
  after_value = case when coalesce(after_value, '') = '' then
    'Single dashboard covering DRR, DOI, inventory health classification, FMSD, child-level ageing, last-sale dates and non-moving stock' else after_value end,
  delta = case when coalesce(delta, '') = '' then
    'Stock risks and operational bottlenecks now visible in one place; faster replenishment and liquidation decisions (add measured impact, e.g. OOS SKUs or dead-stock value reduced)' else delta end,
  post_analysis = case when coalesce(post_analysis, '') = '' then
    'Derived from Jyoti''s KRA inputs; confirm with her. Suggested measures to track: number of OOS / low-stock SKUs, dead and ageing inventory value, and days of inventory (DOI) before vs after.' else post_analysis end
where title = 'Inventory Dashboard';

update impact_story set
  business_action = case when coalesce(business_action, '') = '' then
    'Warehouse and ECOM teams plan kitting from the buildable-kit quantity, identify child SKUs that restrict kit production, and prioritise replenishment of the components needed to meet kit demand.' else business_action end,
  metric = case when coalesce(metric, '') = '' then
    'Kit-building capacity and component availability' else metric end,
  before_value = case when coalesce(before_value, '') = '' then
    'No BOM-level inventory mapping; actual kit-building capacity unclear' else before_value end,
  after_value = case when coalesce(after_value, '') = '' then
    'BOM-based view showing buildable kits from available child SKU inventory, with component-level constraints' else after_value end,
  delta = case when coalesce(delta, '') = '' then
    'Kitting planned against real component availability; limiting child SKUs identified for replenishment (add measured impact, e.g. kit fulfilment rate or kit stock-outs reduced)' else delta end,
  post_analysis = case when coalesce(post_analysis, '') = '' then
    'Derived from Jyoti''s KRA inputs; confirm with her. Suggested measures to track: kits built vs demand, kit stock-out days, and component shortages flagged before they block production.' else post_analysis end
where title = 'BOM Inventory';

update impact_story set
  business_action = case when coalesce(business_action, '') = '' then
    'Warehouse team uses the dashboard to optimise storage allocation by bin capacity, review manpower deployment and labour utilisation, control logistics costs, address delivery delays affecting OTIF and investigate major scrap cost contributors.' else business_action end,
  metric = case when coalesce(metric, '') = '' then
    'Warehouse efficiency and cost (bin utilisation, labour cost, logistics spend, OTIF%, order journey TAT, scrap cost)' else metric end,
  before_value = case when coalesce(before_value, '') = '' then
    'No consolidated view of storage utilisation, manpower, labour and logistics costs, delivery performance or scrap' else before_value end,
  after_value = case when coalesce(after_value, '') = '' then
    'Single dashboard with bin- and SKU-level utilisation, attendance and headcount, labour cost utilisation, logistics spend, OTIF%, order journey TAT, fulfilment and scrap costs' else after_value end,
  delta = case when coalesce(delta, '') = '' then
    'Operational inefficiencies and cost-optimisation opportunities now identifiable (add measured impact, e.g. OTIF% improvement, labour or logistics cost saved, scrap cost reduced)' else delta end,
  post_analysis = case when coalesce(post_analysis, '') = '' then
    'Derived from Jyoti''s KRA inputs; confirm with her. Suggested measures to track: OTIF%, order journey TAT, labour cost per order, logistics cost per order, scrap cost and bin utilisation before vs after.' else post_analysis end
where title = 'Warehouse Operations & Cost Dashboard';

-- Inventory Dashboard had no SPOC in the sheet; default to ECOM Team if still blank.
update impact_story set spoc_id = (select id from spoc where lower(name) = 'ecom team' order by created_at limit 1)
where title = 'Inventory Dashboard' and spoc_id is null;
