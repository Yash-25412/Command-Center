import { createClient } from "@/lib/supabase/server";
import { loadWorkspace, DecoratedTask } from "@/lib/workspace";
import { istDate, istToday, fmtDate, recurLabel } from "@/lib/format";
import {
  CADENCE_BUCKETS,
  effectiveWorkType,
  effortLabel,
  fyLabel,
  fyRange,
  fyStartOf,
  spocLabel,
  workTypeLabel,
  type Spoc
} from "@/lib/reporting-shared";

// The CA report: six sections assembled from tasks, projects, people, SPOCs
// and impact stories. Every section is plain columns + rows so the page and
// the Excel / Word export render the same thing. All reads tolerate
// migration-reporting.sql not having run (missing tables become empty lists).

// ids (optional) = the record behind each row, for per-row actions on screen (not exported).
export type ReportSection = { key: string; title: string; note?: string; columns: string[]; rows: string[][]; ids?: string[] };
export type ImpactStory = {
  id: string;
  title: string;
  story_date: string;
  project_id: string | null;
  task_id: string | null;
  spoc_id: string | null;
  insight: string;
  suggested_action: string;
  business_action: string;
  action_date: string | null;
  metric: string;
  before_value: string;
  after_value: string;
  delta: string;
  post_analysis: string;
  person_ids?: string[];
};
export type TagRow = {
  created: string | null;
  status: string;
  missing: boolean;
  id: string;
  title: string;
  owner: string;
  project: string;
  derivedType: string;
  work_type: string | null;
  spoc_id: string | null;
  spoc_ids: string[];
  effort_mode: string | null;
  hours_saved: number | null;
};

export async function loadSpocs(): Promise<Spoc[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("spoc").select("*").order("name");
  if (error || !data) return [];
  return data as Spoc[];
}

export async function loadPersonSpocs(): Promise<Map<string, string[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("person_spoc").select("person_id,spoc_id");
  const m = new Map<string, string[]>();
  if (error || !data) return m;
  data.forEach((r: any) => m.set(r.person_id, [...(m.get(r.person_id) || []), r.spoc_id]));
  return m;
}

// Every SPOC of each task (task_spoc), falling back to the primary spoc_id.
export async function loadTaskSpocs(taskId?: string): Promise<Map<string, string[]>> {
  const supabase = await createClient();
  let q = supabase.from("task_spoc").select("task_id,spoc_id");
  if (taskId) q = q.eq("task_id", taskId);
  const { data, error } = await q;
  const m = new Map<string, string[]>();
  if (error || !data) return m;
  data.forEach((r: any) => m.set(r.task_id, [...(m.get(r.task_id) || []), r.spoc_id]));
  return m;
}

export async function loadImpactStories(): Promise<ImpactStory[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("impact_story").select("*").order("story_date", { ascending: false });
  if (error || !data) return [];
  // Credited CA team members (empty before migration-impact-people.sql).
  const { data: links } = await supabase.from("impact_story_person").select("story_id,person_id");
  const by = new Map<string, string[]>();
  (links || []).forEach((l: any) => by.set(l.story_id, [...(by.get(l.story_id) || []), l.person_id]));
  return (data as ImpactStory[]).map((s) => ({ ...s, person_ids: by.get(s.id) || [] }));
}

export function currentFyStart() {
  return fyStartOf(istToday());
}

export async function loadReport(fyStart: number, month: string) {
  const [{ tasks, people, projects }, spocs, personSpocs, stories, taskSpocs] = await Promise.all([
    loadWorkspace(),
    loadSpocs(),
    loadPersonSpocs(),
    loadImpactStories(),
    loadTaskSpocs()
  ]);
  const supabase = await createClient();
  const { data: occ } = await supabase.from("task_occurrence").select("task_id,delivered_at,due_on").not("delivered_at", "is", null);

  const [from, to] = fyRange(fyStart);
  const [pFrom] = fyRange(fyStart - 1);
  const inFy = (d: string | null) => !!d && d >= from && d <= to;
  const spocById = new Map(spocs.map((s) => [s.id, s]));
  const projectById = new Map(projects.map((p: any) => [p.id, p]));
  const spocName = (id?: string | null) => spocLabel(id ? spocById.get(id) : null) || "—";
  // All SPOCs of a task, primary first.
  const spocIdsOf = (t: DecoratedTask): string[] => {
    const all = taskSpocs.get(t.id) || [];
    const primary = t.spoc_id ? [t.spoc_id] : [];
    return Array.from(new Set([...primary, ...all]));
  };
  const spocsOf = (t: DecoratedTask) => spocIdsOf(t).map((id) => spocName(id)).join("; ") || "—";
  const owners = (t: DecoratedTask) => t.assignees.map((a) => a.name).join(", ") || "—";
  const type = (t: DecoratedTask) => effectiveWorkType(t, t.project?.origin);
  const created = (t: DecoratedTask) => istDate((t as any).created_at);
  const handed = (t: DecoratedTask) => (t.status === "done" || t.status === "review" ? istDate(t.delivered_at || t.completed_at) : null);
  const d = (x: string | null) => (x ? fmtDate(x) : "—");
  const firstLine = (s?: string | null) => (s || "").split("\n").find((l) => l.trim())?.trim() || "—";

  // Work that touched this FY: created in it, delivered in it, or still open.
  const fyTasks = tasks.filter((t) => inFy(created(t)) || inFy(handed(t)) || (t.isOpen && (created(t) || "") <= to));
  const occByTask = new Map<string, any[]>();
  (occ || []).forEach((o: any) => occByTask.set(o.task_id, [...(occByTask.get(o.task_id) || []), o]));

  /* 1. Member-wise details */
  const s1: ReportSection = {
    key: "members",
    title: "1. Member-wise details",
    columns: ["Member", "Role", "Operating scope", "Business SPOCs", "Regular deliverables", "Projects", "Ad-hoc (FY)", "Delivered (FY)", "On time", "Impact stories"],
    rows: people
      .filter((p) => p.active)
      .map((p) => {
        const mine = fyTasks.filter((t) => t.assignees.some((a) => a.id === p.id));
        const spocIds = new Set([...(personSpocs.get(p.id) || []), ...mine.flatMap((t) => spocIdsOf(t))]);
        const deliverables = mine.filter((t) => type(t) === "deliverable").map((t) => t.title);
        const projs = Array.from(new Set(mine.map((t) => t.project?.name).filter(Boolean) as string[]));
        const delivered = mine.filter((t) => inFy(handed(t)));
        const withDue = delivered.filter((t) => t.due_date);
        const onTime = withDue.filter((t) => (handed(t) || "") <= (t.due_date || ""));
        return [
          p.name,
          p.role || "—",
          p.scope || "—",
          Array.from(spocIds).map((id) => spocName(id)).join("; ") || "—",
          deliverables.join("; ") || "—",
          projs.join("; ") || "—",
          String(mine.filter((t) => type(t) === "adhoc").length),
          String(delivered.length),
          withDue.length ? `${Math.round((onTime.length / withDue.length) * 100)}%` : "—",
          stories.filter((s) => (s.person_ids || []).includes(p.id) && inFy(s.story_date)).map((s) => s.title).join("; ") || "—"
        ];
      })
  };

  /* 2. Activity breakdown by cadence */
  const deliverables = tasks.filter((t) => type(t) === "deliverable" && ((t as any).recur_every || inFy(created(t)) || inFy(handed(t))));
  const rows2: string[][] = [];
  CADENCE_BUCKETS.forEach((b) => {
    deliverables
      .filter((t) => b.every.includes((t as any).recur_every || ""))
      .forEach((t) => {
        const runs = (occByTask.get(t.id) || []).filter((o) => inFy(istDate(o.delivered_at)));
        rows2.push([b.label, t.title, recurLabel((t as any).recur_every), owners(t), spocsOf(t), effortLabel(t.effort_mode) || "—", String(runs.length), t.status === "done" ? `ended (last due ${d(t.due_date)})` : t.due_date ? `${(t as any).recur_every === "asneeded" ? "current run due" : "next"} ${d(t.due_date)}` : (t as any).recur_every === "asneeded" ? "waiting for next request" : "—"]);
      });
  });
  deliverables
    .filter((t) => !(t as any).recur_every)
    .forEach((t) => rows2.push(["One-off", t.title, "—", owners(t), spocsOf(t), effortLabel(t.effort_mode) || "—", inFy(handed(t)) ? "1" : "0", handed(t) ? `done ${d(handed(t))}` : t.status]));
  const s2: ReportSection = {
    key: "activities",
    title: "2. Activity breakdown (daily to annual deliverables)",
    columns: ["Frequency", "Deliverable", "Cadence", "Owner", "Consumer / SPOC", "Effort", "Delivered (FY)", "Status"],
    rows: rows2
  };

  /* 3. Impact stories, last FY and this FY */
  const s3: ReportSection = {
    key: "impact",
    title: "3. Impact stories (last FY and current FY)",
    columns: ["FY", "Story", "CA team", "Insight shared", "Suggested action", "Business action (date)", "Metric", "Before", "After", "Delta", "Post-execution analysis", "SPOC", "Project"],
    ids: stories.filter((s) => s.story_date >= pFrom && s.story_date <= to).map((s) => s.id),
    rows: stories
      .filter((s) => s.story_date >= pFrom && s.story_date <= to)
      .map((s) => [
        fyLabel(fyStartOf(s.story_date)),
        s.title,
        (s.person_ids || []).map((id) => people.find((p) => p.id === id)?.name).filter(Boolean).join(", ") || "—",
        s.insight || "—",
        s.suggested_action || "—",
        `${s.business_action || "—"}${s.action_date ? ` (${d(s.action_date)})` : ""}`,
        s.metric || "—",
        s.before_value || "—",
        s.after_value || "—",
        s.delta || "—",
        s.post_analysis || "—",
        spocName(s.spoc_id),
        (s.project_id && (projectById.get(s.project_id) as any)?.name) || "—"
      ])
  };

  /* 4. Ad-hoc activities this FY */
  const s4: ReportSection = {
    key: "adhoc",
    title: "4. Ad-hoc activities (current FY)",
    columns: ["Activity", "Purpose", "Consumer / SPOC", "Owner", "Raised", "Status"],
    rows: tasks
      .filter((t) => type(t) === "adhoc" && inFy(created(t)))
      .sort((a, b) => (created(a) || "").localeCompare(created(b) || ""))
      .map((t) => [t.title, firstLine(t.description), spocsOf(t), owners(t), d(created(t)), handed(t) ? `Done ${d(handed(t))}` : t.status])
  };

  /* 5. Proactive projects */
  const proactiveProjects = projects.filter((p: any) => {
    if (p.origin !== "proactive") return false;
    const start = p.start_date || istDate(p.created_at) || "";
    const ended = p.archived_at ? istDate(p.archived_at) : null;
    return start <= to && (!ended || ended >= from);
  });
  const rows5: string[][] = proactiveProjects.map((p: any) => {
    const ts = tasks.filter((t) => t.project_id === p.id);
    const owner = people.find((x) => x.id === p.owner_id)?.name || "—";
    return [p.name, p.objective || "—", spocName(p.spoc_id), owner, d(p.start_date || istDate(p.created_at)), p.status, `${ts.filter((t) => t.status === "done").length}/${ts.length}`];
  });
  tasks
    .filter((t) => t.work_type === "proactive" && t.project?.origin !== "proactive" && (inFy(created(t)) || inFy(handed(t))))
    .forEach((t) => rows5.push([`${t.title} (task)`, firstLine(t.description), spocsOf(t), owners(t), d(created(t)), handed(t) ? "done" : t.status, "—"]));
  const s5: ReportSection = {
    key: "proactive",
    title: "5. Proactive projects",
    columns: ["Project", "Objective", "Function / SPOC", "Owner", "Started", "Status", "Tasks done"],
    rows: rows5
  };

  /* 6. Tasks & automation this month */
  const inMonth = (x: string | null) => !!x && x.slice(0, 7) === month;
  const monthDone = tasks.filter((t) => inMonth(handed(t)));
  const automationsOpen = tasks.filter((t) => type(t) === "automation" && t.isOpen && t.status !== "review");
  const rows6 = [
    ...monthDone.map((t) => [t.title, workTypeLabel(type(t)), owners(t), spocsOf(t), effortLabel(t.effort_mode) || "—", d(handed(t)), t.hours_saved ? String(t.hours_saved) : "—"]),
    ...automationsOpen.map((t) => [t.title, "Automation (in progress)", owners(t), spocsOf(t), effortLabel(t.effort_mode) || "—", "—", t.hours_saved ? String(t.hours_saved) : "—"])
  ];
  const autoDone = monthDone.filter((t) => type(t) === "automation");
  const hours = autoDone.reduce((a, t) => a + (Number(t.hours_saved) || 0), 0);
  const s6: ReportSection = {
    key: "month",
    title: "6. Tasks & automation this month",
    note: `${monthDone.length} tasks delivered · ${autoDone.length} automations shipped${hours ? ` · ${hours} hours/month saved` : ""} · ${automationsOpen.length} automations in progress`,
    columns: ["Task", "Type", "Owner", "Consumer / SPOC", "Effort", "Delivered", "Hours saved / month"],
    rows: rows6
  };

  // Every task touching this FY, for the bulk tagger; "missing" = no SPOC or effort yet.
  const allRows: TagRow[] = fyTasks
    .slice()
    .sort((a, b) => (created(b) || "").localeCompare(created(a) || ""))
    .map((t) => ({
      created: created(t),
      status: t.status,
      missing: !t.spoc_id || !t.effort_mode,
      id: t.id,
      title: t.title,
      owner: owners(t),
      project: t.project?.name || "Ad Hoc",
      derivedType: effectiveWorkType({ ...t, work_type: null }, t.project?.origin),
      work_type: t.work_type || null,
      spoc_id: t.spoc_id || null,
      spoc_ids: spocIdsOf(t),
      effort_mode: t.effort_mode || null,
      hours_saved: t.hours_saved ?? null
    }));
  const untagged = allRows.filter((x) => x.missing);

  return {
    fyStart,
    month,
    sections: [s1, s2, s3, s4, s5, s6],
    stories,
    spocs,
    projects: projects.map((p: any) => ({ id: p.id, name: p.name })),
    people: people.filter((p) => p.active).map((p) => ({ id: p.id, name: p.name })),
    untagged,
    allRows,
    tagged: fyTasks.length - untagged.length,
    total: fyTasks.length
  };
}
