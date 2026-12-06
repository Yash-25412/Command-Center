import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { RowTask } from "@/components/TaskRow";
import WorkView from "@/components/WorkView";
import LogMissedButton from "@/components/LogMissedButton";

export const dynamic = "force-dynamic";

export default async function WorkPage({
  searchParams
}: {
  searchParams: { scope?: string; person?: string; q?: string; view?: string };
}) {
  const supabase = createClient();
  const scope = searchParams.scope || "all";
  const personFilter = searchParams.person;
  const q = (searchParams.q || "").trim().toLowerCase();
  const view = searchParams.view === "board" ? "board" : "list";

  const [{ data: tasks }, { data: people }, { data: projects }, { data: assigneeRows }] = await Promise.all([
    supabase
      .from("task")
      // "*" (not a column list) so a not-yet-run migration can't blank the page.
      .select("*")
      .neq("status", "cancelled")
      .order("due_date", { ascending: true, nullsFirst: false }),
    supabase.from("person").select("id,name,is_me,hue,active"),
    supabase.from("project").select("id,name"),
    supabase.from("task_assignee").select("task_id,person_id")
  ]);

  const peopleById = new Map((people || []).map((p) => [p.id, p]));
  const projectsById = new Map((projects || []).map((p) => [p.id, p]));
  const me = (people || []).find((p) => p.is_me);

  const assigneeIdsByTask = new Map<string, string[]>();
  (assigneeRows || []).forEach((r) => {
    const list = assigneeIdsByTask.get(r.task_id) || [];
    list.push(r.person_id);
    assigneeIdsByTask.set(r.task_id, list);
  });

  let rows: RowTask[] = (tasks || []).map((t) => {
    const assignedIds = assigneeIdsByTask.get(t.id) || (t.doer_id ? [t.doer_id] : []);
    const assignedPeople = assignedIds.map((id) => peopleById.get(id)).filter((p): p is NonNullable<typeof p> => !!p);
    const pr = t.project_id ? projectsById.get(t.project_id) : null;
    const first = assignedPeople[0];
    return {
      id: t.id,
      title: t.title,
      status: t.status,
      priority: t.priority,
      due_date: t.due_date,
      next_action: t.next_action || "",
      doerName: first?.name || "Unassigned",
      doerIsMe: !!first?.is_me,
      doerHue: first?.hue ?? 200,
      projectName: pr?.name || "Ad Hoc",
      assignees: assignedPeople.map((p) => ({ id: p.id, name: p.name, is_me: p.is_me, hue: p.hue })),
      flag_type: t.flag_type,
      flag_date: t.flag_date,
      completed_at: t.completed_at || null,
      recur_every: t.recur_every || null,
      doerId: t.doer_id,
      assigneeIds: assignedIds
    } as RowTask & { doerId: string | null; assigneeIds: string[] };
  });

  if (scope === "me") rows = rows.filter((r: any) => r.assignees.some((a: any) => a.is_me));
  if (scope === "team") rows = rows.filter((r: any) => !r.assignees.some((a: any) => a.is_me));
  if (scope === "flagged") rows = rows.filter((r: any) => !!r.flag_type);
  if (personFilter) rows = rows.filter((r: any) => r.assigneeIds.includes(personFilter));
  if (q) rows = rows.filter((r: any) => r.title.toLowerCase().includes(q) || r.next_action.toLowerCase().includes(q));

  function scopeHref(s: string) {
    const params = new URLSearchParams();
    if (s !== "all") params.set("scope", s);
    if (q) params.set("q", q);
    return `/work${params.toString() ? `?${params.toString()}` : ""}`;
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <h1 className="text-[clamp(30px,3.8vw,52px)] font-light leading-none tracking-[-0.03em]">All work</h1>
        <span className="text-ink3">{rows.length} item{rows.length === 1 ? "" : "s"}</span>
        <div className="ml-auto flex items-center gap-2">
          <LogMissedButton />
        </div>
        <form action="/work" className="flex items-center gap-2">
          {scope !== "all" && <input type="hidden" name="scope" value={scope} />}
          <input
            name="q"
            defaultValue={q}
            placeholder="Search title or next action..."
            className="field field-sm h-8 w-[220px] text-[13.5px]"
          />
        </form>
      </div>

      <div className="flex items-center gap-2">
        {(["all", "me", "team", "flagged"] as const).map((s) => (
          <Link
            key={s}
            href={scopeHref(s)}
            className={`h-7 rounded-full border px-3 text-[13px] font-medium ${
              scope === s && !personFilter
                ? "border-transparent bg-ink text-bg"
                : "border-line2 text-ink2 hover:bg-hover"
            }`}
          >
            {s === "all" ? "All" : s === "me" ? "Me" : s === "team" ? "Team" : "Flagged"}
          </Link>
        ))}
        <span className="mx-1 h-5 w-px bg-line2" />
        {(people || [])
          .filter((p) => !p.is_me && p.active)
          .map((p) => (
            <Link
              key={p.id}
              href={`/work?person=${p.id}`}
              className={`h-7 rounded-full border px-3 text-[13px] font-medium ${
                personFilter === p.id ? "border-transparent bg-ink text-bg" : "border-line2 text-ink2 hover:bg-hover"
              }`}
            >
              {p.name}
            </Link>
          ))}
      </div>

      <WorkView initialView={view} rows={rows} />
    </div>
  );
}
