import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import JourneyComposer from "@/components/JourneyComposer";
import { changeStatus, followUp, resumeFromWaiting, addLink } from "@/app/actions/tasks";
import { chaseReview } from "@/app/actions/review";
import { ChangesRequestedButton } from "@/components/ReviewDialog";
import ProjectPicker from "@/components/ProjectPicker";
import TaskFieldSelect from "@/components/TaskFieldSelect";
import TaskFieldDate from "@/components/TaskFieldDate";
import DeleteTaskButton from "@/components/DeleteTaskButton";
import TaskAssignees from "@/components/TaskAssignees";
import NextActionEditor from "@/components/NextActionEditor";
import StatusPicker from "@/components/StatusPicker";
import TaskFlagPanel from "@/components/TaskFlagPanel";
import TaskTitleEditor from "@/components/TaskTitleEditor";
import RecurrencePanel from "@/components/RecurrencePanel";
import ReportingFields from "@/components/ReportingFields";
import BackButton from "@/components/BackButton";
import PastOccurrences from "@/components/PastOccurrences";
import { deleteOccurrence } from "@/app/actions/recurring";
import { loadSpocs, loadTaskSpocs } from "@/lib/reporting";
import { effectiveWorkType } from "@/lib/reporting-shared";
import { STATUS_META, FLAG_META, taskDueLabel, fmtDateWeekday, initials, istDate, diffDaysISO, recurLabel } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function TaskDetailPage({ params }: { params: { id: string } }) {
  const supabase = createClient();

  const [{ data: task }, { data: entries }, { data: links }, { data: people }, { data: projects }, { data: categories }, { data: assigneeRows }] =
    await Promise.all([
      supabase.from("task").select("*").eq("id", params.id).maybeSingle(),
      supabase.from("entry").select("*").eq("task_id", params.id).order("occurred_at", { ascending: false }),
      supabase.from("link").select("*").eq("task_id", params.id),
      supabase.from("person").select("id,name,is_me,hue,active"),
      supabase.from("project").select("*"),
      supabase.from("category").select("id,name"),
      supabase.from("task_assignee").select("person_id").eq("task_id", params.id)
    ]);
  const [spocs, taskSpocs] = await Promise.all([loadSpocs(), loadTaskSpocs(params.id)]);
  // Recurring history. Errors (migration not run yet) just mean no history.
  const { data: occurrences } = await supabase
    .from("task_occurrence")
    .select("*")
    .eq("task_id", params.id)
    .order("due_on", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(200);

  if (!task) notFound();

  const assigneeIds = (assigneeRows || []).map((r) => r.person_id);
  const assignees = (people || []).filter((p) => assigneeIds.includes(p.id));
  const project = projects?.find((p) => p.id === task.project_id);
  const category = categories?.find((c) => c.id === task.category_id);
  const due = taskDueLabel(task.status, task.due_date, (task as any).delivered_at);
  const status = STATUS_META[task.status];

  const assigneeOptions = (people || [])
    .filter((p) => p.active || assigneeIds.includes(p.id))
    .map((p) => ({ id: p.id, label: p.is_me ? "Me" : p.name + (p.active ? "" : " (removed)") }));
  const categoryOptions = (categories || []).map((c) => ({ value: c.id, label: c.name }));
  const priorityOptions = [
    { value: "high", label: "High" },
    { value: "med", label: "Medium" },
    { value: "low", label: "Low" }
  ];

  return (
    <div className="flex flex-col gap-5">
      <BackButton fallback="/work" fallbackLabel="All work" />

      <div className="grid grid-cols-[minmax(0,1fr)_260px] items-start gap-10">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-col gap-3">
            <TaskTitleEditor taskId={task.id} title={task.title} />
            <div className="flex flex-wrap items-center gap-2">
              <span className={`chip ${status.className}`}>{status.label}</span>
              {task.priority === "high" && <span className="chip chip-red">High priority</span>}
              <span className="chip">
                {assignees.length > 0 ? assignees.map((a) => (a.is_me ? "Me" : a.name)).join(", ") : "Unassigned"}
              </span>
              <span className={`chip ${due.cls}`}>{due.label}</span>
              {category && <span className="chip">{category.name}</span>}
              {task.recur_every && <span className="chip chip-recur">↻ {recurLabel(task.recur_every)}</span>}
              {task.flag_type && (
                <span className={`chip ${FLAG_META[task.flag_type].cls}`}>
                  {FLAG_META[task.flag_type].label}
                  {task.flag_date ? ` · ${fmtDateWeekday(task.flag_date)}` : ""}
                </span>
              )}
            </div>
          </div>

          <NextActionEditor taskId={task.id} value={task.next_action || ""} />

          {task.status === "waiting" && (
            <div className="card flex flex-col gap-2.5 border-transparent bg-amberbg p-4">
              <span className="text-xs font-semibold uppercase tracking-wide text-amber">Waiting for</span>
              <span className="font-medium">
                {task.waiting_on}
                {task.waiting_since ? `, since ${fmtDateWeekday(task.waiting_since)}` : ""}
                {task.expected_by ? `, expected ${fmtDateWeekday(task.expected_by)}` : ""}
              </span>
              <div className="flex gap-2">
                <form action={followUp}>
                  <input type="hidden" name="taskId" value={task.id} />
                  <input type="hidden" name="who" value={task.waiting_on || "them"} />
                  <button className="btn btn-sm">Followed up, +2 days</button>
                </form>
                <form action={resumeFromWaiting}>
                  <input type="hidden" name="taskId" value={task.id} />
                  <input type="hidden" name="who" value={task.waiting_on || "them"} />
                  <button className="btn btn-sm">Got it, resume</button>
                </form>
              </div>
            </div>
          )}

          {task.status === "review" && (
            <div className="card flex flex-col gap-2.5 border-transparent bg-tealbg p-4">
              <span className="text-xs font-semibold uppercase tracking-wide text-teal">Delivered · in review</span>
              <span className="font-medium">
                With {(task as any).review_with || "reviewer"}
                {(task as any).delivered_at ? `, delivered ${fmtDateWeekday(istDate((task as any).delivered_at))}` : ""}
                {task.due_date ? ` (due ${fmtDateWeekday(task.due_date)})` : ""}
                {task.follow_up_on ? `. Chase on ${fmtDateWeekday(task.follow_up_on)}` : ""}
              </span>
              <div className="flex flex-wrap gap-2">
                <form action={chaseReview}>
                  <input type="hidden" name="taskId" value={task.id} />
                  <button className="btn btn-sm">Chased, +2 days</button>
                </form>
                <form action={changeStatus}>
                  <input type="hidden" name="taskId" value={task.id} />
                  <input type="hidden" name="from" value="review" />
                  <input type="hidden" name="to" value="done" />
                  <button className="btn btn-sm">Approved, mark done</button>
                </form>
                <ChangesRequestedButton taskId={task.id} title={task.title} due={task.due_date} />
              </div>
            </div>
          )}

          {task.status === "blocked" && (
            <div className="card flex flex-col gap-1.5 border-transparent bg-redbg p-4">
              <span className="text-xs font-semibold uppercase tracking-wide text-red">Blocked by</span>
              <span className="font-medium">{task.waiting_on}</span>
            </div>
          )}

          {task.description && (
            <section className="flex flex-col gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-ink3">Context</h2>
              <p className="max-w-[680px] leading-relaxed">{task.description}</p>
            </section>
          )}

          {task.recur_every && (
            <section className="flex flex-col gap-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-ink3">Occurrences</h2>
              <PastOccurrences
                taskId={task.id}
                every={task.recur_every}
                due={task.due_date}
                existing={(occurrences || []).map((o: any) => o.due_on).filter(Boolean)}
              />
              <div className="card overflow-x-auto">
                <table className="w-full min-w-[520px] text-[13px]">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-ink3">
                      <th className="px-4 py-2.5 font-medium">Due</th>
                      <th className="px-4 py-2.5 font-medium">Activated</th>
                      <th className="px-4 py-2.5 font-medium">Delivered</th>
                      <th className="px-4 py-2.5 font-medium">Turnaround</th>
                      <th className="px-4 py-2.5 font-medium">On time</th>
                      <th className="px-2 py-2.5" />
                    </tr>
                  </thead>
                  <tbody>
                    {(occurrences || []).map((o: any) => {
                      const act = istDate(o.activated_at);
                      const del = istDate(o.delivered_at);
                      const tat = o.activated_at && o.delivered_at ? (new Date(o.delivered_at).getTime() - new Date(o.activated_at).getTime()) / 3600000 : null;
                      const late = del && o.due_on ? diffDaysISO(del, o.due_on) : null;
                      return (
                        <tr key={o.id} className="border-t border-line">
                          <td className="px-4 py-2.5 font-mono">{o.due_on ? fmtDateWeekday(o.due_on) : "—"}</td>
                          <td className="px-4 py-2.5 font-mono text-ink2">{act ? `${fmtDateWeekday(act)} ${new Date(o.activated_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })}` : "—"}</td>
                          <td className="px-4 py-2.5 font-mono text-ink2">{del ? `${fmtDateWeekday(del)} ${new Date(o.delivered_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })}` : <span className="text-amber">In progress</span>}</td>
                          <td className="px-4 py-2.5 font-mono">{tat === null ? "—" : tat < 24 ? `${tat.toFixed(1)} h` : `${(tat / 24).toFixed(1)} d`}</td>
                          <td className="px-4 py-2.5">{late === null ? "—" : late <= 0 ? <span className="text-green">Yes</span> : <span className="text-amber">{late}d late</span>}</td>
                          <td className="px-2 py-2.5 text-right">
                            <form action={deleteOccurrence}>
                              <input type="hidden" name="occurrenceId" value={o.id} />
                              <input type="hidden" name="taskId" value={task.id} />
                              <button type="submit" title="Delete this occurrence (logged by mistake)" className="text-ink3 hover:text-ink">
                                ×
                              </button>
                            </form>
                          </td>
                        </tr>
                      );
                    })}
                    {(!occurrences || occurrences.length === 0) && (
                      <tr>
                        <td colSpan={6} className="px-4 py-4 text-ink3">
                          No occurrences yet. Start one from the sidebar, tick it when it’s done, or log past deliveries above.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="flex flex-col gap-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-ink3">Links</h2>
            {links && links.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5">
                {links.map((l) => (
                  <a
                    key={l.id}
                    href={l.url}
                    target="_blank"
                    rel="noreferrer"
                    className="card flex items-center gap-2.5 p-3 hover:border-line2"
                  >
                    <span className="flex h-[34px] w-[34px] flex-none items-center justify-center rounded-[9px] bg-sunk text-xs font-semibold text-ink2">
                      {l.type?.slice(0, 2) || "Lk"}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-medium">{l.title}</span>
                      <span className="block truncate text-xs text-ink3">{l.type}</span>
                    </span>
                  </a>
                ))}
              </div>
            )}
            <form action={addLink} className="card flex items-center gap-2 p-2.5">
              <input type="hidden" name="taskId" value={task.id} />
              <input name="url" placeholder="https://..." className="field field-sm h-8 flex-[2] text-[13.5px]" />
              <input name="title" placeholder="Title (optional)" className="field field-sm h-8 flex-1 text-[13.5px]" />
              <input name="type" placeholder="Type" className="field field-sm h-8 w-[90px] text-[13.5px]" />
              <button className="btn btn-sm">Add link</button>
            </form>
          </section>

          <section className="flex flex-col gap-3.5">
            <div className="flex items-baseline gap-2.5">
              <h2 className="font-serif text-[22px] font-medium tracking-tight">Journey</h2>
              <span className="text-xs text-ink3">{entries?.length || 0} entries, newest first</span>
            </div>

            <JourneyComposer taskId={task.id} />

            <div className="ml-1.5 flex flex-col gap-5 border-l border-line2 pl-5">
              {(entries || []).map((e) => (
                <div key={e.id} className="relative flex flex-col gap-1">
                  <span className="absolute -left-[26px] top-[5px] h-[11px] w-[11px] rounded-full border-2 border-bg bg-line2" />
                  <div className="flex items-center gap-2">
                    <span className="text-[13.5px] font-semibold">{fmtDateWeekday(e.occurred_at.slice(0, 10))}</span>
                    <span className="chip">
                      {e.kind === "status"
                        ? "Status"
                        : e.kind === "system"
                        ? "Created"
                        : e.kind.charAt(0).toUpperCase() + e.kind.slice(1)}
                    </span>
                  </div>
                  <p className="max-w-[680px] leading-relaxed">
                    {e.kind === "status" ? `Status changed from ${e.status_from} to ${e.status_to}` : e.body}
                  </p>
                  {e.reason && (
                    <p className="max-w-[680px] rounded-[9px] bg-sunk px-3 py-2 text-[13.5px] text-ink2">
                      Why: {e.reason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="flex flex-col gap-5">
          <div className="card flex flex-col gap-1.5 px-4 py-3.5">
            <span className="text-[13px] text-ink3">Assigned to</span>
            <TaskAssignees taskId={task.id} selected={assigneeIds} options={assigneeOptions} />
          </div>

          <div className="card px-4 py-1">
            <FieldRow label="Project">
              <ProjectPicker taskId={task.id} projectId={task.project_id} projects={projects || []} />
            </FieldRow>
            <FieldRow label="Category">
              <TaskFieldSelect taskId={task.id} field="category_id" value={task.category_id} none="None" options={categoryOptions} />
            </FieldRow>
            <FieldRow label="Priority">
              <TaskFieldSelect taskId={task.id} field="priority" value={task.priority} options={priorityOptions} />
            </FieldRow>
            <FieldRow label="Due">
              <TaskFieldDate taskId={task.id} field="due_date" value={task.due_date} />
            </FieldRow>
            <FieldRow label="Created" last={!(task.status === "done" || task.status === "review")}>
              <TaskFieldDate taskId={task.id} field="created_at" value={task.created_at?.slice(0, 10) || null} />
            </FieldRow>
            {/* Real completion dates, for work finished before it was ticked here */}
            {task.status === "done" && (
              <FieldRow label="Done on" last={!((task as any).delivered_at && istDate((task as any).delivered_at) !== istDate(task.completed_at))}>
                <TaskFieldDate taskId={task.id} field="done_on" value={istDate(task.completed_at)} />
              </FieldRow>
            )}
            {(task.status === "review" || ((task as any).delivered_at && task.status === "done" && istDate((task as any).delivered_at) !== istDate(task.completed_at))) && (
              <FieldRow label="Delivered" last>
                <TaskFieldDate taskId={task.id} field="delivered_on" value={istDate((task as any).delivered_at)} />
              </FieldRow>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink3">Change status</span>
            <StatusPicker taskId={task.id} status={task.status} meta={STATUS_META} title={task.title} due={task.due_date} />
          </div>

          <div className="card px-4 py-3.5">
            <RecurrencePanel taskId={task.id} every={task.recur_every || null} status={task.status} due={task.due_date} />
          </div>

          <div className="card px-4 py-3.5">
            <ReportingFields
              taskId={task.id}
              spocs={spocs}
              derivedType={effectiveWorkType({ ...task, work_type: null }, (projects || []).find((p: any) => p.id === task.project_id)?.origin)}
              initial={{ work_type: task.work_type || null, spoc_id: task.spoc_id || null, spoc_ids: taskSpocs.get(task.id) || [], effort_mode: task.effort_mode || null, hours_saved: task.hours_saved ?? null }}
            />
          </div>

          <div className="card px-4 py-3.5">
            <TaskFlagPanel taskId={task.id} flagType={task.flag_type} flagDate={task.flag_date} flagNote={task.flag_note} />
          </div>

          <DeleteTaskButton taskId={task.id} taskTitle={task.title} />
        </aside>
      </div>
    </div>
  );
}

function FieldRow({ label, last, children }: { label: string; last?: boolean; children: React.ReactNode }) {
  return (
    <div className={`flex items-center justify-between py-2.5 ${last ? "" : "border-b border-line"}`}>
      <span className="text-[13px] text-ink3">{label}</span>
      {children}
    </div>
  );
}
