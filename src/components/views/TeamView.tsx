import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { loadWorkspace, DecoratedTask } from "@/lib/workspace";
import { addPerson, renamePerson, setPersonActive } from "@/app/actions/people";
import { addSpoc, setSpocActive, updatePersonReporting, updateSpoc } from "@/app/actions/reporting";
import { loadPersonSpocs, loadSpocs } from "@/lib/reporting";
import { spocLabel } from "@/lib/reporting-shared";
import { addDaysISO, diffDaysISO, fmtDateWeekday, initials, istDate, istToday } from "@/lib/format";

// Dashboard → Team. A comparison table across people (turnaround, deadline
// breaches, load), then a drill-down for one person: their numbers, a 12-week
// trend, the projects they're in, what they finished and what's open.
//
// Definitions (keep in sync with docs/PRODUCT.md):
//   Finished   tasks marked Done in the window, plus delivered recurring occurrences
//   Delivered  when the work was handed over: moved to Review (delivered_at), else marked Done
//   TAT        turnaround: created → delivered for tasks, activated → delivered for occurrences
//   Review     delivered → approved (Done), for tasks that went through Review
//   Breach     delivered after its due date (tasks without a due date can't breach)
//   On-time %  on-time ÷ finished-with-a-due-date

type Finished = {
  key: string;
  taskId: string;
  title: string;
  project: string;
  projectId: string | null;
  due: string | null;
  finishedOn: string;
  tatDays: number | null;
  reviewDays: number | null; // delivered → approved, when it went through Review
  lateDays: number | null; // >0 = breached by N days
  recurring: boolean;
};

const RANGES = [
  ["30", "30 days"],
  ["90", "90 days"],
  ["all", "All time"]
] as const;

function avg(xs: number[]) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}
function median(xs: number[]) {
  if (!xs.length) return null;
  const s = xs.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
function fmtTat(d: number | null) {
  if (d === null) return "—";
  return d < 1 ? `${Math.max(0.1, d * 24).toFixed(1)} h` : `${d.toFixed(1)} d`;
}
function days(a: string, b: string) {
  return (new Date(a).getTime() - new Date(b).getTime()) / 86400000;
}

export default async function TeamView({ personId, range = "90" }: { personId?: string; range?: string }) {
  const { tasks, people } = await loadWorkspace();
  const [spocs, personSpocs] = await Promise.all([loadSpocs(), loadPersonSpocs()]);
  const supabase = createClient();
  const { data: occ } = await supabase.from("task_occurrence").select("*").not("delivered_at", "is", null);
  const today = istToday();
  const rangeKey = RANGES.some(([k]) => k === range) ? range : "90";
  const from = rangeKey === "all" ? "0000-00-00" : addDaysISO(today, -Number(rangeKey) + 1);
  const everyone = people;
  const active = people.filter((p) => p.active);
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const assigned = (t: DecoratedTask, pid: string) => t.assignees.some((a) => a.id === pid);

  function finishedFor(pid: string): Finished[] {
    const out: Finished[] = [];
    tasks.forEach((t) => {
      if (!assigned(t, pid) || t.status !== "done" || !t.completed_at) return;
      // Judge the deadline on hand-over, not on the reviewer's approval.
      const handed = (t as any).delivered_at && (t as any).delivered_at < t.completed_at ? (t as any).delivered_at : t.completed_at;
      const on = istDate(handed)!;
      const review = handed !== t.completed_at ? days(t.completed_at, handed) : null;
      out.push({
        key: t.id,
        taskId: t.id,
        title: t.title,
        project: t.project?.name || "Ad Hoc",
        projectId: t.project_id,
        due: t.due_date,
        finishedOn: on,
        tatDays: t.created_at ? Math.max(0, days(handed, t.created_at)) : null,
        reviewDays: review,
        lateDays: t.due_date ? diffDaysISO(on, t.due_date) : null,
        recurring: false
      });
    });
    (occ || []).forEach((o: any) => {
      const t = byId.get(o.task_id);
      if (!t || !assigned(t, pid)) return;
      const on = istDate(o.delivered_at)!;
      out.push({
        key: o.id,
        taskId: t.id,
        title: t.title,
        project: t.project?.name || "Ad Hoc",
        projectId: t.project_id,
        due: o.due_on,
        finishedOn: on,
        tatDays: o.activated_at ? Math.max(0, days(o.delivered_at, o.activated_at)) : null,
        reviewDays: null,
        lateDays: o.due_on ? diffDaysISO(on, o.due_on) : null,
        recurring: true
      });
    });
    return out.sort((a, b) => b.finishedOn.localeCompare(a.finishedOn));
  }

  function statsFor(pid: string) {
    const all = finishedFor(pid);
    const fin = all.filter((f) => f.finishedOn >= from);
    const dated = fin.filter((f) => f.lateDays !== null);
    const breached = dated.filter((f) => (f.lateDays || 0) > 0);
    const open = tasks.filter((t) => t.isOpen && assigned(t, pid));
    const overdueNow = open.filter((t) => t.overdue);
    const tats = fin.map((f) => f.tatDays).filter((x): x is number => x !== null);
    const reviews = fin.map((f) => f.reviewDays).filter((x): x is number => x !== null);
    const inReview = tasks.filter((t) => t.status === "review" && assigned(t, pid));
    const projects = new Map<string, { id: string | null; name: string; open: number; done: number }>();
    tasks
      .filter((t) => assigned(t, pid))
      .forEach((t) => {
        const k = t.project_id || "adhoc";
        const e = projects.get(k) || { id: t.project_id, name: t.project?.name || "Ad Hoc", open: 0, done: 0 };
        if (t.isOpen) e.open++;
        else if (t.status === "done") e.done++;
        projects.set(k, e);
      });
    return {
      all,
      fin,
      breached,
      onTimePct: dated.length ? Math.round(((dated.length - breached.length) / dated.length) * 100) : null,
      avgTat: avg(tats),
      medTat: median(tats),
      avgLate: avg(breached.map((b) => b.lateDays || 0)),
      avgReview: avg(reviews),
      reviewed: reviews.length,
      inReview,
      open,
      overdueNow,
      projects: Array.from(projects.values()).sort((a, b) => b.open + b.done - (a.open + a.done))
    };
  }

  const rows = active.map((p) => ({ person: p, s: statsFor(p.id) }));
  const selected = rows.find((r) => r.person.id === personId) || rows.find((r) => !r.person.is_me) || rows[0];
  const href = (q: Record<string, string>) => {
    const sp = new URLSearchParams({ tab: "team", range: rangeKey, ...(selected ? { person: selected.person.id } : {}), ...q });
    return `/dashboard?${sp.toString()}`;
  };

  // 12-week trend for the selected person
  const weeks = selected
    ? Array.from({ length: 12 }, (_, i) => {
        const end = addDaysISO(today, -7 * (11 - i));
        const start = addDaysISO(end, -6);
        const inWeek = selected.s.all.filter((f) => f.finishedOn >= start && f.finishedOn <= end);
        return { start, done: inWeek.length, late: inWeek.filter((f) => (f.lateDays || 0) > 0).length };
      })
    : [];
  const maxWeek = Math.max(3, ...weeks.map((w) => w.done));
  const avatar = (p: { hue: number; is_me: boolean }) =>
    p.is_me ? { background: "linear-gradient(135deg,#f4f7f9,#c9dae4)", color: "#07080a" } : { background: `hsl(${p.hue} 22% 26%)`, color: `hsl(${p.hue} 45% 82%)` };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <h2 className="text-[26px] font-light tracking-[-0.02em]">Team performance</h2>
          <p className="max-w-[680px] text-ink2">
            Turnaround (TAT), deadline breaches and load per person. Pick someone to see what they finished, where they
            slipped and which projects they carry.
          </p>
        </div>
        <div className="inline-flex gap-0.5 rounded-full border border-[var(--glass-line)] bg-white/[0.03] p-[3px]">
          {RANGES.map(([k, l]) => (
            <Link key={k} href={href({ range: k })} className={`seg inline-flex items-center ${rangeKey === k ? "seg-on" : ""}`}>
              {l}
            </Link>
          ))}
        </div>
      </div>

      <section className="glass overflow-x-auto rounded-[24px]">
        <table className="w-full min-w-[820px] text-[13.5px]">
          <thead>
            <tr className="text-left">
              {["Person", "Open", "Overdue now", "Finished", "On-time", "Breaches", "Avg TAT", "Projects"].map((h) => (
                <th key={h} className="eyebrow px-4 py-3.5 font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ person: p, s }) => {
              const on = selected?.person.id === p.id;
              return (
                <tr key={p.id} className={`border-t border-[var(--glass-line)] ${on ? "bg-[rgba(220,232,239,0.06)]" : "row-hover"}`}>
                  <td className="px-4 py-2.5">
                    <Link href={href({ person: p.id })} className="flex items-center gap-2.5 font-medium" aria-current={on}>
                      <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full text-[10.5px] font-semibold" style={avatar(p)}>
                        {p.is_me ? "Me" : initials(p.name)}
                      </span>
                      {p.is_me ? `${p.name} (me)` : p.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 font-mono">{s.open.length}</td>
                  <td className={`px-4 py-2.5 font-mono ${s.overdueNow.length ? "text-red" : "text-ink3"}`}>{s.overdueNow.length}</td>
                  <td className="px-4 py-2.5 font-mono">{s.fin.length}</td>
                  <td className="px-4 py-2.5 font-mono">{s.onTimePct === null ? "—" : `${s.onTimePct}%`}</td>
                  <td className={`px-4 py-2.5 font-mono ${s.breached.length ? "text-amber" : "text-ink3"}`}>{s.breached.length}</td>
                  <td className="px-4 py-2.5 font-mono">{fmtTat(s.avgTat)}</td>
                  <td className="px-4 py-2.5 text-ink2">{s.projects.length}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {selected && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3.5">
            <span className="flex h-12 w-12 items-center justify-center rounded-full text-[14px] font-semibold" style={avatar(selected.person)}>
              {selected.person.is_me ? "Me" : initials(selected.person.name)}
            </span>
            <div className="flex flex-col">
              <span className="text-[22px] font-light tracking-[-0.02em]">{selected.person.name}</span>
              <span className="text-[12.5px] text-ink3">
                {selected.person.role || "Team member"} · {RANGES.find(([k]) => k === rangeKey)?.[1].toLowerCase()}
              </span>
            </div>
            <Link href={`/work?person=${selected.person.id}`} className="btn btn-sm ml-auto">
              View all their work
            </Link>
          </div>

          <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
            {[
              { k: "Finished", v: String(selected.s.fin.length), note: "tasks + recurring deliveries" },
              { k: "On-time", v: selected.s.onTimePct === null ? "—" : `${selected.s.onTimePct}%`, note: "of finished with a due date" },
              { k: "Breaches", v: String(selected.s.breached.length), note: selected.s.avgLate === null ? "none in this window" : `avg ${selected.s.avgLate.toFixed(1)}d late`, tone: selected.s.breached.length ? "amber" : "" },
              { k: "Avg TAT", v: fmtTat(selected.s.avgTat), note: `median ${fmtTat(selected.s.medTat)}` },
              { k: "Review time", v: fmtTat(selected.s.avgReview), note: `${selected.s.reviewed} reviewed · ${selected.s.inReview.length} in review now` },
              { k: "Open now", v: String(selected.s.open.length), note: "assigned and not done" },
              { k: "Overdue now", v: String(selected.s.overdueNow.length), note: "past due, still open", tone: selected.s.overdueNow.length ? "red" : "" }
            ].map((t) => (
              <div key={t.k} className="glass flex flex-col gap-1.5 rounded-[20px] p-4">
                <span className="eyebrow">{t.k}</span>
                <span className={`text-[32px] font-light leading-none tracking-[-0.03em] ${t.tone === "red" ? "text-red" : t.tone === "amber" ? "text-amber" : ""}`}>{t.v}</span>
                <span className="font-mono text-[11px] text-ink3">{t.note}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-4">
            <section className="glass flex min-w-0 flex-[999_1_420px] flex-col gap-3 rounded-[24px] p-5">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="eyebrow">Finished per week · 12 weeks</span>
                <span className="flex gap-3 text-[11.5px] text-ink3">
                  <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-accent" />On time</span>
                  <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-amber" />Breached</span>
                </span>
              </div>
              <div className="grid h-[130px] grid-cols-12 items-end gap-1.5 border-b border-[var(--glass-line)]">
                {weeks.map((w) => (
                  <div key={w.start} title={`Week of ${fmtDateWeekday(w.start)}: ${w.done} finished, ${w.late} breached`} className="flex h-full flex-col justify-end">
                    <div className="rounded-t bg-amber" style={{ height: `${(w.late / maxWeek) * 100}%` }} />
                    <div className={`bg-accent ${w.late ? "" : "rounded-t"}`} style={{ height: `${((w.done - w.late) / maxWeek) * 100}%` }} />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-12 gap-1.5 text-center font-mono text-[10px] text-ink3">
                {weeks.map((w) => (
                  <span key={w.start}>{Number(w.start.slice(8))}/{Number(w.start.slice(5, 7))}</span>
                ))}
              </div>
            </section>
            <section className="glass flex min-w-0 flex-[1_1_280px] flex-col gap-2 rounded-[24px] p-5">
              <span className="eyebrow mb-1">Projects they’re in</span>
              {selected.s.projects.length === 0 && <span className="text-[13px] text-ink3">No assigned work yet.</span>}
              {selected.s.projects.map((pr) => (
                <Link key={pr.name} href={pr.id ? `/project/${pr.id}` : "/project/adhoc"} className="row-hover flex items-center gap-3 rounded-[12px] px-2 py-2">
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">{pr.name}</span>
                  <span className="font-mono text-[11.5px] text-ink2">{pr.open} open</span>
                  <span className="font-mono text-[11.5px] text-ink3">{pr.done} done</span>
                </Link>
              ))}
            </section>
          </div>

          <section className="glass flex flex-col rounded-[24px]">
            <div className="flex items-baseline justify-between px-5 pb-2 pt-4">
              <span className="eyebrow">Finished · {RANGES.find(([k]) => k === rangeKey)?.[1].toLowerCase()}</span>
              <span className="font-mono text-[11.5px] text-ink3">latest first</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-[13px]">
                <thead>
                  <tr className="text-left">
                    {["Task", "Project", "Due", "Delivered", "TAT", "Review", "Result"].map((h) => (
                      <th key={h} className="px-5 py-2 text-[11px] font-normal uppercase tracking-[0.12em] text-ink3">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {selected.s.fin.slice(0, 25).map((f) => (
                    <tr key={f.key} className="row-hover border-t border-[var(--glass-line)]">
                      <td className="max-w-[320px] px-5 py-2.5">
                        <Link href={`/task/${f.taskId}`} className="block truncate font-medium hover:text-white">
                          {f.recurring && <span className="mr-1.5 text-[#e9d9c3]">↻</span>}
                          {f.title}
                        </Link>
                      </td>
                      <td className="px-5 py-2.5 text-ink2">{f.project}</td>
                      <td className="px-5 py-2.5 font-mono text-ink2">{f.due ? fmtDateWeekday(f.due) : "—"}</td>
                      <td className="px-5 py-2.5 font-mono text-ink2">{fmtDateWeekday(f.finishedOn)}</td>
                      <td className="px-5 py-2.5 font-mono">{fmtTat(f.tatDays)}</td>
                      <td className="px-5 py-2.5 font-mono text-ink2">{f.reviewDays === null ? "—" : fmtTat(f.reviewDays)}</td>
                      <td className="px-5 py-2.5">
                        {f.lateDays === null ? (
                          <span className="text-ink3">No due date</span>
                        ) : f.lateDays > 0 ? (
                          <span className="rounded-full border border-amber px-2 py-0.5 text-[11.5px] text-amber">{f.lateDays}d late</span>
                        ) : (
                          <span className="rounded-full border border-[rgba(157,211,200,0.5)] px-2 py-0.5 text-[11.5px] text-green">On time</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {selected.s.fin.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-5 py-5 text-ink3">
                        Nothing finished in this window.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {selected.s.fin.length > 25 && (
              <span className="border-t border-[var(--glass-line)] px-5 py-3 text-[12.5px] text-ink3">
                Showing the latest 25 of {selected.s.fin.length}.
              </span>
            )}
          </section>

          {selected.s.open.length > 0 && (
            <section className="glass flex flex-col gap-1 rounded-[24px] p-5">
              <span className="eyebrow mb-1">Open now · by urgency</span>
              {selected.s.open
                .slice()
                .sort((a, b) => a.rank - b.rank)
                .slice(0, 8)
                .map((t) => (
                  <Link key={t.id} href={`/task/${t.id}`} className="row-hover flex items-center gap-3 rounded-[12px] px-2 py-2 text-[13.5px]">
                    <span className="h-[7px] w-[7px] flex-none rounded-full" style={{ background: t.overdue ? "var(--red)" : t.status === "waiting" ? "var(--amber)" : "var(--accent)" }} />
                    <span className="min-w-0 flex-1 truncate">{t.title}</span>
                    <span className="text-[12px] text-ink3">{t.project?.name || "Ad Hoc"}</span>
                    <span className={`w-24 text-right font-mono text-[11.5px] ${t.overdue ? "text-red" : "text-ink3"}`}>{t.due.label}</span>
                  </Link>
                ))}
            </section>
          )}
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-ink3">Manage team</h2>
        <div className="card overflow-hidden">
          {everyone.map((p) => (
            <div key={p.id} className="border-t border-line first:border-t-0">
            <div className="flex items-center gap-2.5 px-4 py-2.5">
              <span
                className="avatar h-8 w-8 flex-none text-xs"
                style={{ background: `hsl(${p.hue} 30% 88%)`, color: `hsl(${p.hue} 35% 32%)`, opacity: p.active ? 1 : 0.5 }}
              >
                {initials(p.name)}
              </span>
              <form action={renamePerson} className="flex flex-1 items-center gap-2">
                <input type="hidden" name="personId" value={p.id} />
                <input
                  name="name"
                  defaultValue={p.name}
                  className="field field-sm h-8 flex-1 text-[13.5px]"
                  style={p.active ? undefined : { opacity: 0.6 }}
                />
                {p.is_me && <span className="chip chip-accent flex-none">You</span>}
                <input
                  name="role"
                  defaultValue={p.role || ""}
                  placeholder="Role (optional)"
                  className="field field-sm h-8 w-[160px] text-[13.5px]"
                />
                <button type="submit" className="btn btn-sm">
                  Save
                </button>
              </form>
              {!p.is_me && (
                <form action={setPersonActive}>
                  <input type="hidden" name="personId" value={p.id} />
                  <input type="hidden" name="active" value={String(!p.active)} />
                  <button type="submit" className={`btn btn-sm ${p.active ? "" : "btn-pri"}`}>
                    {p.active ? "Remove" : "Restore"}
                  </button>
                </form>
              )}
            </div>
            {p.active && (
              <details className="px-4 pb-2.5 pl-[58px]">
                <summary className="cursor-pointer text-[12.5px] text-ink3">
                  Scope &amp; SPOCs{" · "}
                  <span className="text-ink2">
                    {[p.scope, (personSpocs.get(p.id) || []).map((id) => spocs.find((s) => s.id === id)?.name).filter(Boolean).join(", ")]
                      .filter(Boolean)
                      .join(" — ") || "not set"}
                  </span>
                </summary>
                <form action={updatePersonReporting} className="mt-2 flex flex-col gap-2">
                  <input type="hidden" name="personId" value={p.id} />
                  <input name="scope" defaultValue={p.scope || ""} placeholder="Operating scope, e.g. Ecom revenue MIS, store inventory, Category P&L" className="field field-sm h-8 text-[13px]" />
                  {spocs.filter((s) => s.active).length ? (
                    <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                      {spocs
                        .filter((s) => s.active)
                        .map((s) => (
                          <label key={s.id} className="flex items-center gap-1.5 text-[12.5px] text-ink2">
                            <input type="checkbox" name="spocIds" value={s.id} defaultChecked={(personSpocs.get(p.id) || []).includes(s.id)} />
                            {spocLabel(s)}
                          </label>
                        ))}
                    </div>
                  ) : (
                    <span className="text-[12.5px] text-ink3">Add SPOCs in the directory below, then tick the ones this person works with.</span>
                  )}
                  <button type="submit" className="btn btn-sm self-start">
                    Save scope &amp; SPOCs
                  </button>
                </form>
              </details>
            )}
            </div>
          ))}
          {everyone.length === 0 && <div className="p-3.5 text-[13px] text-ink3">Nobody added yet.</div>}
        </div>
        <form action={addPerson} className="card flex items-center gap-2 p-2.5">
          <input name="name" placeholder="Name" className="field field-sm h-8 flex-1 text-[13.5px]" />
          <input name="role" placeholder="Role (optional)" className="field field-sm h-8 w-[160px] text-[13.5px]" />
          <button type="submit" className="btn btn-pri btn-sm">
            Add person
          </button>
        </form>
        <p className="text-[13px] text-ink3">
          Removing someone doesn't delete their history — their past tasks and updates stay exactly as they are. They
          just drop out of new assignment pickers, and you can restore them any time.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-ink3">SPOC directory · business &amp; data consumers</h2>
        <div className="card overflow-hidden">
          {spocs.map((s) => (
            <div key={s.id} className="flex items-center gap-2 border-t border-line px-4 py-2.5 first:border-t-0" style={s.active ? undefined : { opacity: 0.55 }}>
              <form action={updateSpoc} className="flex flex-1 flex-wrap items-center gap-2">
                <input type="hidden" name="spocId" value={s.id} />
                <input name="name" defaultValue={s.name} className="field field-sm h-8 min-w-[140px] flex-1 text-[13.5px]" />
                <input name="function" defaultValue={s.function || ""} placeholder="Function (e.g. Ecom Category)" className="field field-sm h-8 w-[190px] text-[13.5px]" />
                <input name="team" defaultValue={s.team || ""} placeholder="Team / role" className="field field-sm h-8 w-[150px] text-[13.5px]" />
                <button type="submit" className="btn btn-sm">
                  Save
                </button>
              </form>
              <form action={setSpocActive}>
                <input type="hidden" name="spocId" value={s.id} />
                <input type="hidden" name="active" value={String(!s.active)} />
                <button type="submit" className={`btn btn-sm ${s.active ? "" : "btn-pri"}`}>
                  {s.active ? "Retire" : "Restore"}
                </button>
              </form>
            </div>
          ))}
          {spocs.length === 0 && (
            <div className="p-3.5 text-[13px] text-ink3">
              No SPOCs yet. Add the business and support people who consume your team&apos;s data. (Needs supabase/migration-reporting.sql.)
            </div>
          )}
        </div>
        <form action={addSpoc} className="card flex flex-wrap items-center gap-2 p-2.5">
          <input name="name" placeholder="SPOC name" className="field field-sm h-8 min-w-[140px] flex-1 text-[13.5px]" />
          <input name="function" placeholder="Function (e.g. Supply Chain)" className="field field-sm h-8 w-[190px] text-[13.5px]" />
          <input name="team" placeholder="Team / role" className="field field-sm h-8 w-[150px] text-[13.5px]" />
          <button type="submit" className="btn btn-pri btn-sm">
            Add SPOC
          </button>
        </form>
        <p className="text-[13px] text-ink3">
          Pick these as the consumer on tasks and projects, and as each member&apos;s usual SPOCs above. Retiring a SPOC keeps it on past work.
        </p>
      </section>
    </div>
  );
}
