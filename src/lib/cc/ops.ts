// Every change Yash can make, written once as table writes. Rules live here:
// what a stage change clears, how a repeating task rolls on, what gets logged.

import { addDaysISO, istDate, nextRecurrence } from "@/lib/format";
import { EVERY, HOLD, STAGE_LABEL, dropDate, isHeld, isMe, lab, readDate, readUpdate, stamp, workdays, type Row, type Snapshot, type Stage, type Task, type Write } from "./model";

const uid = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (+c ^ (Math.random() * 16 >> (+c / 4))).toString(16));
const now = () => new Date().toISOString();
const dot = (s: string) => (s ? s.replace(/[.!?]*$/, ".") : "");

export const setTask = (t: Task, row: Row): Write => ({ table: "task", op: "update", match: { id: t.id }, row: { ...row, last_activity_at: now() } });
export function entry(taskId: string, body: string, x: { kind?: string; from?: string; to?: string; at?: string; reason?: string } = {}): Write {
  const at = x.at || now();
  return { table: "entry", op: "insert", row: { id: uid(), task_id: taskId, project_id: null, kind: x.kind || (x.to ? "status" : "update"), body, reason: x.reason || null, occurred_at: at, status_from: x.from || null, status_to: x.to || null, person_id: null, created_at: at } };
}
const move = (t: Task, to: string, body: string) => entry(t.id, body, { from: t.st === "hold" ? "hold" : t.row.status, to });
const CLEAR = { waiting_on: null, waiting_since: null, expected_by: null, follow_up_on: null, review_with: null, flag_type: null, flag_date: null, flag_note: null };
const openRun = (t: Task, occ: Row[]) => occ.filter((o) => o.task_id === t.id && !o.delivered_at);

/* back to Not started or In progress, from anywhere */
export function carryOn(t: Task, to: "new" | "active", occ: Row[], today: string): Write[] {
  const w: Write[] = [];
  const set: Row = { ...CLEAR, status: to === "active" ? "active" : t.every ? "recurring" : "planned" };
  if (t.st === "done" || t.st === "dropped") Object.assign(set, { completed_at: null, delivered_at: null, focus_on: null });
  if (t.every && to === "active" && !openRun(t, occ).length) {
    const due = t.due || today;
    set.due_date = due;
    w.push({ table: "task_occurrence", op: "insert", row: { id: uid(), task_id: t.id, due_on: due, activated_at: now(), delivered_at: null, created_at: now() } });
  }
  if (t.every && to === "new") openRun(t, occ).forEach((o) => w.push({ table: "task_occurrence", op: "delete", match: { id: o.id } }));
  const said = t.st === "done" ? "Reopened." : t.st === "dropped" ? "Brought back." : t.st === "blocked" ? "No longer blocked." : t.st === "waiting" ? `Got it from ${t.wait}.` : t.st === "hold" ? "Picked up again." : to === "new" ? "Set back to not started." : t.st === "new" ? "Started." : "Back in progress.";
  return [...w, setTask(t, set), move(t, set.status, said)];
}

export type Ask = { id: string; to: Stage | "changes"; text: string; given: string; d: string; approved?: boolean };
export function answer(t: Task, a: Ask, today: string, me: Row | null): Write[] {
  const x = a.text.trim();
  const L = (d: string) => lab(d, today);
  if (a.to === "review") {
    const who = x.replace(/^with\s+/i, "");
    const mine = !who || isMe(who, me);
    const given = a.approved && t.given ? t.given : a.given || today;
    return [
      setTask(t, { ...CLEAR, status: "review", delivered_at: a.approved && t.row.delivered_at ? t.row.delivered_at : stamp(given, today), review_with: mine ? "You" : who, follow_up_on: mine ? null : a.d || workdays(today, 2) }),
      move(t, "review", `${a.approved ? "Approved. " : ""}Sent to ${mine ? "you" : who} for review${given === today ? "." : `, delivered ${L(given)}.`}${mine ? "" : ` Chase ${L(a.d || workdays(today, 2))}.`}`)
    ];
  }
  if (a.to === "waiting") return [setTask(t, { ...CLEAR, status: "waiting", waiting_on: x || "someone", waiting_since: today, follow_up_on: a.d || null }), move(t, "waiting", `Waiting on ${x || "someone"}.${a.d ? ` Chase ${L(a.d)}.` : ""}`)];
  if (a.to === "blocked") return [setTask(t, { ...CLEAR, status: "blocked", waiting_since: today, follow_up_on: a.d || null, flag_note: x || null }), move(t, "blocked", `${dot(x) || "Blocked."}${a.d ? ` Look again ${L(a.d)}.` : ""}`)];
  if (a.to === "hold") return [setTask(t, { ...CLEAR, status: "waiting", waiting_on: HOLD, waiting_since: today, follow_up_on: a.d || null, flag_note: x || null }), move(t, "hold", `${dot(x) || "Put on hold."}${a.d ? ` Look again ${L(a.d)}.` : ""}`)];
  if (a.to === "dropped") return [setTask(t, { ...CLEAR, status: "cancelled", completed_at: now(), flag_note: x || null, focus_on: null }), move(t, "cancelled", dot(x) || "No longer needed.")];
  if (a.to === "changes")
    return [
      setTask(t, { ...CLEAR, status: "active", ...(a.d ? { due_date: a.d } : {}) }),
      move(t, "active", `Changes requested by ${t.mine ? "you" : t.rv}. ${dot(x)}${a.d ? ` New due date ${L(a.d)}${t.due && t.due !== a.d ? `, was ${L(t.due)}` : ""}.` : ""}`.replace(/\s+/g, " "))
    ];
  return [];
}

export function setDue(t: Task, d: string, today: string, say = ""): Write[] {
  return [
    setTask(t, { due_date: d || null, ...(t.row.flag_date ? { flag_type: null, flag_date: null, flag_note: null } : {}) }),
    entry(t.id, say || (d ? `Due date ${t.due ? `moved from ${lab(t.due, today)} to` : "set to"} ${lab(d, today)}.` : "Due date removed."))
  ];
}

/* one typed line on a task. "Done" is the caller's: it asks for the impact, or logs the run. */
export function logUpdate(t: Task, text: string, occ: Row[], today: string, me: Row | null): Write[] {
  const p = readUpdate(text, today);
  const say = (w: Write[]) => {
    w[w.length - 1].row!.body = text;
    return w;
  };
  if (p.kind === "dec") return [entry(t.id, text, { kind: "decision" }), setTask(t, {})];
  if (p.kind === "review") return say(answer(t, { id: t.id, to: "review", text: p.who!, given: today, d: p.d || "" }, today, me));
  if (p.kind === "with") return say(answer(t, { id: t.id, to: "waiting", text: p.who!, given: "", d: p.d || "" }, today, me));
  if (p.kind === "stuck") return say(answer(t, { id: t.id, to: "blocked", text, given: "", d: p.d || "" }, today, me));
  if (p.kind === "due") return setDue(t, p.d!, today, text);
  const w = t.st === "new" && !t.every ? say(carryOn(t, "active", occ, today)) : [entry(t.id, text), setTask(t, {})];
  if (p.kind === "date") {
    if (isHeld(t)) w.push(setTask(t, { follow_up_on: p.d }));
    else if (!t.due || p.d! < t.due) w.push(setTask(t, { flag_type: "follow_up", flag_date: p.d, flag_note: null }));
  }
  return w;
}

/* a reminder reads its date from the text, and links to a person or project named in it */
export function addReminder(raw: string, data: Snapshot, today: string): Write[] {
  const text = dropDate(raw.trim()).replace(/\s+(today|tomorrow)$/i, "").trim();
  if (!text) return [];
  const title = text.charAt(0).toUpperCase() + text.slice(1);
  const low = ` ${title.toLowerCase()} `;
  const person = data.people.find((p) => !p.is_me && p.active && low.includes(` ${p.name.split(" ")[0].toLowerCase()} `));
  const proj = data.projects.find((p) => !p.archived_at && low.includes(p.name.toLowerCase()));
  return [insert("reminder", { title, remind_on: readDate(raw, today) || today, project_id: proj?.id || null, person_id: person?.id || null, done_at: null })];
}

/* chased, or still blocked: look again in two working days */
export function chase(t: Task, today: string): Write[] {
  const d = workdays(today, 2);
  return [setTask(t, { follow_up_on: d }), entry(t.id, t.st === "blocked" ? `Still blocked. Look again ${lab(d, today)}.` : `Chased ${t.st === "review" ? t.rv : t.wait}. Chase again ${lab(d, today)}.`)];
}

/* one run of a repeating task is done: record it and move to the next date */
export function runDone(t: Task, occ: Row[], today: string): Write[] {
  const at = now();
  const given = t.st === "review" && t.row.delivered_at ? t.row.delivered_at : at;
  const open = openRun(t, occ);
  const due = t.due || today;
  const next = t.every === "asneeded" ? null : nextRecurrence(t.due, t.every!, today);
  const w: Write[] = open.length
    ? [{ table: "task_occurrence", op: "update", match: { id: open[open.length - 1].id }, row: { delivered_at: given } }]
    : [{ table: "task_occurrence", op: "insert", row: { id: uid(), task_id: t.id, due_on: due, activated_at: null, delivered_at: given, created_at: at } }];
  return [...w, setTask(t, { ...CLEAR, status: "recurring", due_date: next, completed_at: at, delivered_at: null }), move(t, "recurring", `${t.st === "review" ? "Approved. " : ""}Run done${t.due ? `, due ${lab(t.due, today)}` : ""}. ${next ? `Next ${lab(next, today)}.` : "Next one when it is asked for."}`)];
}
export function runUndo(t: Task, occ: Row[], today: string, to: "new" | "active" = "new"): Write[] {
  const o = occ.filter((x) => x.task_id === t.id && istDate(x.delivered_at) === today).pop();
  if (!o) return carryOn(t, to, occ, today);
  const w: Write[] = to === "active" ? [{ table: "task_occurrence", op: "update", match: { id: o.id }, row: { delivered_at: null, activated_at: o.activated_at || now() } }] : [{ table: "task_occurrence", op: "delete", match: { id: o.id } }];
  return [...w, setTask(t, { status: to === "active" ? "active" : "recurring", due_date: o.due_on, completed_at: null }), move(t, to === "active" ? "active" : "recurring", "Run reopened.")];
}
export function removeRun(t: Task, runId: string, text: string): Write[] {
  return [{ table: "task_occurrence", op: "delete", match: { id: runId } }, entry(t.id, `Removed the ${text} run, logged by mistake.`)];
}

/* the impact line, kept as the task's impact story so the report has it too */
export function impact(t: Task, x: { text: string; from: string; to: string; on: string }): Write[] {
  const vals = { delta: x.text, before_value: x.from, after_value: x.to };
  if (t.story) return [{ table: "impact_story", op: "update", match: { id: t.story.id }, row: vals }];
  const id = uid();
  return [
    { table: "impact_story", op: "insert", row: { id, title: t.title, story_date: x.on, project_id: t.projectId, task_id: t.id, spoc_id: t.spocs[0] || null, insight: t.problem, suggested_action: "", business_action: "", metric: "", post_analysis: "", created_at: now(), ...vals } },
    ...t.people.map((p): Write => ({ table: "impact_story_person", op: "insert", row: { story_id: id, person_id: p } }))
  ];
}
export function finish(t: Task, x: { on: string; text: string; from: string; to: string; askOn: string | null }, today: string): Write[] {
  const L = (d: string) => lab(d, today);
  const at = stamp(x.on, today);
  const w = x.text ? impact(t, { text: x.text, from: x.from, to: x.to, on: x.on }) : [];
  if (t.st === "done") return [...w, setTask(t, { focus_on: x.askOn }), entry(t.id, x.askOn ? `Too early to judge. Check on ${L(x.askOn)}.` : t.check ? "It worked." : "Impact written.")];
  const review = t.st === "review" && t.row.delivered_at;
  return [
    ...w,
    setTask(t, { ...CLEAR, status: "done", completed_at: at, delivered_at: review && t.row.delivered_at < at ? t.row.delivered_at : at, focus_on: x.askOn }),
    move(t, "done", `${t.st === "review" ? "Approved. " : ""}Done.${x.on < today ? ` Finished on ${L(x.on)}.` : ""}${x.askOn ? ` Impact check on ${L(x.askOn)}.` : ""}`)
  ];
}

export function logRuns(t: Task, L: { d: string; done: string; began: string }[], end: boolean, today: string): Write[] {
  const l = (d: string) => lab(d, today);
  const w: Write[] = L.map((r): Write => ({
    table: "task_occurrence",
    op: "insert",
    row: { id: uid(), task_id: t.id, due_on: r.d, activated_at: r.began ? new Date(`${r.began > r.done ? r.done : r.began}T10:00:00+05:30`).toISOString() : null, delivered_at: stamp(r.done, today), created_at: now() }
  }));
  const late = L.filter((r) => r.done > r.d).length;
  if (L.length) w.push(entry(t.id, `Logged ${L.length} past ${L.length === 1 ? "delivery" : "deliveries"}, ${l(L[0].d)}${L.length > 1 ? ` to ${l(L[L.length - 1].d)}` : ""}. ${late ? `${late} late.` : "All on time."}`));
  if (end) {
    const done = [...t.runs.filter((r) => r.done).map((r) => ({ d: r.d, done: r.done })), ...L].sort((a, b) => (a.d < b.d ? -1 : 1)).pop();
    const on = done?.done || today;
    w.push(setTask(t, { ...CLEAR, status: "done", completed_at: stamp(on, today), delivered_at: stamp(on, today), due_date: done?.d || t.due }), move(t, "done", `Stopped repeating. Last delivery ${l(on)}.`));
  }
  return w;
}
export function resume(t: Task, today: string): Write[] {
  const next = t.every === "asneeded" ? null : nextRecurrence(t.due, t.every!, today);
  return [setTask(t, { ...CLEAR, status: "recurring", due_date: next, completed_at: null, delivered_at: null }), move(t, "recurring", next ? `Repeats again, next on ${lab(next, today)}.` : "Repeats again, when asked.")];
}
export function setEvery(t: Task, every: string, today: string): Write[] {
  const name = EVERY.find((e) => e.v === every)?.l || "";
  if (!every) return [setTask(t, { recur_every: null, ...(t.row.status === "recurring" ? { status: "planned" } : {}) }), entry(t.id, "No longer repeats.")];
  const park = ["planned", "recurring", "done"].includes(t.row.status);
  return [setTask(t, { recur_every: every, ...(park ? { status: "recurring", completed_at: null } : {}), ...(every === "asneeded" ? (park ? { due_date: null } : {}) : t.due ? {} : { due_date: today }) }), entry(t.id, every === "asneeded" ? "Repeats when asked." : `Repeats ${name.toLowerCase()}.`)];
}

/* who does it, and who it's for: the first one is the main one */
export function setPeople(t: Task, ids: string[], say?: string): Write[] {
  const at = Date.now();
  return [
    { table: "task_assignee", op: "delete", match: { task_id: t.id } },
    ...ids.map((p, i): Write => ({ table: "task_assignee", op: "insert", row: { task_id: t.id, person_id: p, created_at: new Date(at + i).toISOString() } })),
    setTask(t, { doer_id: ids[0] || null }),
    ...(say ? [entry(t.id, say)] : [])
  ];
}
export function setSpocs(t: Task, ids: string[]): Write[] {
  return [setTask(t, { spoc_id: ids[0] || null }), { table: "task_spoc", op: "delete", match: { task_id: t.id } }, ...ids.map((s): Write => ({ table: "task_spoc", op: "insert", row: { task_id: t.id, spoc_id: s } }))];
}

export type NewTask = { title: string; problem: string; people: string[]; projectId: string; spoc: string; due: string; every: string; prio: string; category: string; stage: string; asked: string; gave: string; reviewer: string; fromNote: string };
export function addTask(n: NewTask, today: string, me: Row | null): { id: string; writes: Write[] } {
  const id = uid();
  const L = (d: string) => lab(d, today);
  const cap = (d: string) => (d && d > today ? today : d);
  const asked = cap(n.asked) || (cap(n.gave) && n.gave < today ? n.gave : today);
  const gave = cap(n.gave) && n.gave >= asked ? cap(n.gave) : today;
  const born = stamp(asked, today);
  const st = n.stage;
  const row: Row = {
    id,
    title: n.title.charAt(0).toUpperCase() + n.title.slice(1),
    description: n.problem,
    project_id: n.projectId || null,
    doer_id: n.people[0] || null,
    category_id: n.category || null,
    status: st === "active" ? "active" : st === "review" ? "review" : st === "done" ? "done" : n.every ? "recurring" : "planned",
    priority: n.prio || "med",
    due_date: n.due || (n.every && n.every !== "asneeded" ? today : null),
    recur_every: n.every || null,
    spoc_id: n.spoc || null,
    next_action: "",
    checklist: [],
    created_at: born,
    last_activity_at: now()
  };
  const log: Write[] = [entry(id, asked === today ? "Added." : `Asked for on ${L(asked)}, added later.`, { kind: "system", at: born })];
  if (st === "active") log.push(entry(id, "Started.", { from: "planned", to: "active", at: asked < today ? born : undefined }));
  if (st === "review") {
    const mine = !n.reviewer.trim() || isMe(n.reviewer, me);
    const d = workdays(today, 2);
    Object.assign(row, { delivered_at: stamp(gave, today), review_with: mine ? "You" : n.reviewer.trim(), follow_up_on: mine ? null : d });
    log.push(entry(id, `Sent to ${mine ? "you" : n.reviewer.trim()} for review.${mine ? "" : ` Chase ${L(d)}.`}`, { from: "planned", to: "review", at: stamp(gave, today) }));
  }
  if (st === "done" && n.every) {
    // One run done; the task itself goes on repeating.
    const due = n.due || gave;
    Object.assign(row, { status: "recurring", due_date: n.every === "asneeded" ? null : nextRecurrence(due, n.every, today), completed_at: stamp(gave, today) });
    log.push({ table: "task_occurrence", op: "insert", row: { id: uid(), task_id: id, due_on: due, activated_at: null, delivered_at: stamp(gave, today), created_at: now() } }, entry(id, "Run done.", { at: stamp(gave, today) }));
  } else if (st === "done") {
    Object.assign(row, { completed_at: stamp(gave, today), delivered_at: stamp(gave, today) });
    log.push(entry(id, "Done.", { from: "planned", to: "done", at: stamp(gave, today) }));
  }
  const at = Date.now();
  return {
    id,
    writes: [
      { table: "task", op: "insert", row },
      ...n.people.map((p, i): Write => ({ table: "task_assignee", op: "insert", row: { task_id: id, person_id: p, created_at: new Date(at + i).toISOString() } })),
      ...(n.spoc ? [{ table: "task_spoc", op: "insert", row: { task_id: id, spoc_id: n.spoc } } as Write] : []),
      ...log,
      ...(n.fromNote ? [{ table: "capture", op: "delete", match: { id: n.fromNote } } as Write] : [])
    ]
  };
}

export const insert = (table: Write["table"], row: Row): Write => ({ table, op: "insert", row: { id: uid(), created_at: now(), ...row } });
export const update = (table: Write["table"], id: string, row: Row): Write => ({ table, op: "update", match: { id }, row });
export const remove = (table: Write["table"], id: string): Write => ({ table, op: "delete", match: { id } });
export { STAGE_LABEL };
