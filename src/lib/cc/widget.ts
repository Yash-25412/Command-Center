import { addDaysISO, diffDaysISO, istDate } from "@/lib/format";
import * as M from "./model";
import * as Op from "./ops";
import { MEALS, FOODS, SESS, addFood, fTarget, fTotals, foodIndex, mission, servingWeight, stepsFor, type Food, type QuestState } from "@/components/athlete/questData";

// What the phone widget (android/) shows and can do. The phone draws exactly
// what comes back from here, so wording and order change without a new install.

type Act = { do: string; label: string; text: "no" | "maybe" | "need" };
export type WRow = { h: string; red?: boolean } | { id: string; kind: "task" | "run" | "rem"; title: string; sub: string; tone: "" | "red" | "amber" | "teal"; on: boolean; tick: boolean; due: string; more?: string; acts?: Act[] };
// One thing done on the phone. `key` is made there once, so a resend after a bad connection never counts twice.
export type WOp = { key: string; do: string; id?: string; on?: boolean; due?: string; text?: string; problem?: string; day?: string; sid?: string; i?: number; d?: number; items?: Record<string, number> };

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const first = (x: string) => x.split(" ")[0];
const r2 = (n: number) => Math.round(n * 100) / 100;

/* ---------- cockpit ---------- */
export function cockpit(s: M.Snapshot) {
  const { today } = s;
  const all = M.buildTasks(s, today);
  const name = (id: string | null) => s.people.find((p) => p.id === id);
  const due = all.filter(M.dueNow);
  const rank = (t: M.Task) => (t.row.priority === "high" ? 0 : t.row.priority === "low" ? 2 : 1);
  const order = (X: M.Task[]) => X.sort((a, b) => +!!a.every - +!!b.every || (a.when || "9").localeCompare(b.when || "9") || rank(a) - rank(b));

  const row = (t: M.Task): WRow => {
    const o = name(t.owner);
    const who = o && !o.is_me ? first(o.name) : "";
    const again = t.when === today;
    const state: [string, "" | "red" | "amber" | "teal"] = t.check
      ? ["Did it work?", "teal"]
      : t.mine ? ["Waiting for your review", "teal"]
      : t.st === "review" ? [`${again ? "Chase" : "In review with"} ${t.rv}`, "amber"]
      : t.st === "waiting" ? [`${again ? "Chase" : "With"} ${t.wait}`, "amber"]
      : t.st === "blocked" ? [`Blocked${t.why ? `: ${t.why}` : ""}`, "red"]
      : t.st === "hold" ? ["On hold", "amber"]
      : t.slot === "vault" ? [`${plural(t.late, "day")} late`, "red"]
      : t.flagged ? [t.flagged, "amber"]
      : t.every ? [M.everyRow(t.every), ""]
      : [t.st === "active" ? "In progress" : "Not started", ""];
    const acts: Act[] = t.check
      ? [{ do: "worked", label: "It worked", text: "need" }, { do: "later", label: "Too early", text: "no" }, { do: "reopen", label: "Reopen", text: "no" }]
      : t.mine ? [{ do: t.every ? "run" : "done", label: "Approve", text: "maybe" }, { do: "changes", label: "Ask for changes", text: "need" }]
      : M.isHeld(t) ? [{ do: "log", label: "Log update", text: "need" }, ...(t.st === "hold" ? [] : [{ do: "chase", label: t.st === "blocked" ? "Still blocked" : "Chased", text: "no" } as Act]), { do: "active", label: "Back in progress", text: "no" }, { do: t.every ? "run" : "done", label: "Done", text: "maybe" }]
      : [{ do: "log", label: "Log update", text: "need" }, ...(t.st === "new" ? [{ do: "active", label: "Start", text: "no" } as Act] : []), { do: t.every ? "run" : "done", label: "Done", text: "maybe" }];
    return { id: t.id, kind: t.every ? "run" : "task", title: t.title, sub: [who, state[0]].filter(Boolean).join(" · "), tone: state[1], on: false, tick: !M.isHeld(t) && !t.check && !t.ended, due: t.due || "", more: t.problem || t.last || "", acts };
  };
  const rem = (r: M.Row): WRow => {
    const off = diffDaysISO(today, r.remind_on);
    return { id: r.id, kind: "rem", title: r.title, sub: off > 0 && !r.done_at ? `${plural(off, "day")} late` : "Reminder", tone: off > 0 && !r.done_at ? "red" : "", on: !!r.done_at, tick: true, due: r.remind_on };
  };
  const rems = s.reminders.filter((r) => !r.done_at && r.remind_on <= today);
  const remDone = s.reminders.filter((r) => r.done_at && istDate(r.done_at) === today && r.remind_on <= today);
  const cleared = all.filter((t) => t.cleared);
  const runs = s.runs.filter((o) => istDate(o.delivered_at) === today && (!o.due_on || o.due_on <= today)).length;
  const late = order(due.filter((t) => t.slot === "vault"));
  const now = order(due.filter((t) => t.slot !== "vault"));
  const done: WRow[] = [
    ...cleared.map((t): WRow => ({ id: t.id, kind: t.every ? "run" : "task", title: t.title, sub: t.every ? "Run logged" : t.impact || "Done", tone: "", on: true, tick: true, due: t.due || "" })),
    ...remDone.map(rem)
  ];
  const group = (h: string, X: WRow[], red = false): WRow[] => (X.length ? [red ? { h, red } : { h }, ...X] : []);
  const left = due.length + rems.length;
  const nDone = cleared.filter((t) => !t.every).length + runs + remDone.length;
  const bits = [late.length && `${late.length} carried over`, now.length && plural(now.length, "task"), rems.length && plural(rems.length, "reminder")].filter(Boolean);
  return {
    left,
    done: nDone,
    total: nDone + left,
    line: bits.join(" · ") || "All clear",
    rows: [...group("Carried over", late.map(row), true), ...group("Today", now.map(row)), ...group("Reminders", rems.map(rem)), ...group("Done today", done)],
    open: all.filter(M.isOpen).sort((a, b) => (a.when || "9").localeCompare(b.when || "9")).map((t) => ({ id: t.id, title: t.title, who: first(name(t.owner)?.name || "") }))
  };
}

/* ---------- athlete ---------- */
const local = (iso: string) => new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
export const quest = (raw: any): QuestState & { seen: string[] } => {
  const o = (v: any) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const r = o(raw);
  return { ...r, log: o(r.log), tests: o(r.tests), food: o(r.food), custom: Array.isArray(r.custom) ? r.custom : [], seen: Array.isArray(r.seen) ? r.seen : [] };
};
export function athlete(S: QuestState, today: string) {
  const ctx = mission(local(today));
  const sess = SESS[ctx.sid];
  const steps = stepsFor(ctx, S.tests);
  const L = S.log[today];
  const on = new Set<number>(L && L.sid === ctx.sid ? L.done || [] : []);
  const t = fTotals(S, today);
  const T = fTarget(local(today));
  const idx = foodIndex(S.custom);
  const food = (f: Food, group: string) => {
    const w = servingWeight(f); // so an amount can be typed in grams or ml
    return { id: f[0], group, name: f[1], serving: f[2], kcal: f[3], p: f[4], g: w?.g || 0, unit: w?.unit || "" };
  };
  return {
    day: today,
    sid: ctx.sid,
    name: sess.name,
    label: ctx.label,
    done: steps.filter((_, i) => on.has(i)).length,
    total: steps.length,
    steps: steps.map((e, i) => ({ i, name: e.n, rx: e.rx, on: on.has(i) })),
    kcal: Math.round(t.kcal), kcalT: T.kcal, p: Math.round(t.p), pT: T.p, c: Math.round(t.c), cT: T.c, f: Math.round(t.f), fT: T.f,
    eaten: Object.entries(S.food?.[today] || {}).filter(([id]) => idx[id]).map(([id, q]) => ({ id, q: r2(q) })),
    foods: [...FOODS.flatMap(([g, X]) => X.map((f) => food(f, g))), ...(S.custom || []).map((f) => food(f, "Yours"))],
    meals: MEALS.map(([name, items]) => ({ name, items }))
  };
}
// Applies a workout tick or food to the store. Returns null when there is nothing to change.
export function questOp(S: ReturnType<typeof quest>, op: WOp): ReturnType<typeof quest> | null {
  const k = op.day || "";
  if (!M.ISO.test(k)) throw new Error("That day could not be read.");
  if (S.seen.includes(op.key)) return null;
  const seen = [...S.seen, op.key].slice(-60);
  if (op.do === "step") {
    const ctx = mission(local(k));
    const n = stepsFor(ctx, S.tests).length;
    if (ctx.sid !== op.sid || !(Number(op.i) >= 0 && Number(op.i) < n)) throw new Error("That session has changed.");
    const was = S.log[k];
    const done = new Set<number>(was && was.sid === ctx.sid ? was.done : []);
    if (op.on) done.add(op.i!);
    else done.delete(op.i!);
    return { ...S, seen, log: { ...S.log, [k]: { ...(was || {}), sid: ctx.sid, total: n, done: Array.from(done).sort((a, b) => a - b) } } };
  }
  const idx = foodIndex(S.custom);
  const items = op.items || { [op.id || ""]: Number(op.d) };
  let next: QuestState = S;
  for (const [id, d] of Object.entries(items)) {
    if (!idx[id] || !Number.isFinite(d)) throw new Error("That food is not on the list.");
    next = addFood(next, k, id, d);
  }
  return { ...S, ...next, seen };
}

/* ---------- changes to tasks, reminders and notes ---------- */
export function workOp(s: M.Snapshot, op: WOp): M.Write[] {
  const { today } = s;
  const text = (op.text || "").trim().slice(0, 2000);
  const has = (X: M.Row[]) => X.some((r) => r.id === op.key);
  if (has(s.entries) || has(s.tasks) || has(s.reminders) || has(s.captures)) return [];
  const me = s.people.find((p) => p.is_me) || null;

  if (op.do === "rem") {
    const r = s.reminders.find((x) => x.id === op.id);
    return r && !!r.done_at !== !!op.on ? [Op.update("reminder", r.id, { done_at: op.on ? new Date().toISOString() : null })] : [];
  }
  const named = (w: M.Write[]) => {
    if (w[0]) w[0].row!.id = op.key;
    return w;
  };
  if (op.do === "addRem") return named(Op.addReminder(text, s, today));
  if (op.do === "addNote") return text ? named([Op.insert("capture", { text })]) : [];
  if (op.do === "addTask") {
    const r = M.readTask(text, s, today);
    if (!r.title) return [];
    const n = Op.addTask({ title: r.title, problem: (op.problem || "").trim().slice(0, 2000), people: r.owner ? [r.owner] : [], projectId: "", spoc: M.usualSpoc(s, r.owner), due: r.due, every: "", prio: r.prio, category: r.category, stage: "new", asked: "", gave: today, reviewer: "You", fromNote: "" }, today, me);
    return JSON.parse(JSON.stringify(n.writes).replaceAll(n.id, op.key));
  }

  const t = M.buildTasks(s, today).find((x) => x.id === op.id);
  if (!t) throw new Error("That task is no longer there.");
  // The last log line carries the key, which is how a resend is recognised.
  const sign = (w: M.Write[]) => {
    const e = [...w].reverse().find((x) => x.table === "entry" && x.op === "insert");
    if (e) e.row!.id = op.key;
    return w;
  };
  const finish = (askOn: string | null) => Op.finish(t, { on: today, text, from: "", to: "", askOn }, today);
  const nextWorkday = M.workdays(today, 1);
  switch (op.do) {
    case "run":
      if (!t.every || t.ended || (op.due !== undefined && (t.due || "") !== op.due)) return [];
      return sign([...Op.runDone(t, s.runs, today), ...(text ? [Op.entry(t.id, text)] : [])]);
    case "done": // no result written: the app asks for it on the next working day
      return t.st === "done" ? [] : sign(finish(text ? null : nextWorkday));
    case "undo": {
      if (t.every && !t.ended) return t.cleared ? sign(Op.runUndo(t, s.runs, today)) : [];
      if (t.st !== "done") return [];
      const from = [...t.log].reverse().find((e) => e.status_to === "done")?.status_from;
      return sign(Op.carryOn(t, from === "planned" ? "new" : "active", s.runs, today));
    }
    case "worked":
      return text && t.check ? sign(finish(null)) : [];
    case "later":
      return t.check ? sign(Op.finish(t, { on: today, text: "", from: "", to: "", askOn: addDaysISO(today, 14) }, today)) : [];
    case "reopen":
      return t.st === "done" ? sign(Op.carryOn(t, "active", s.runs, today)) : [];
    case "active":
      return t.st === "active" ? [] : sign(Op.carryOn(t, "active", s.runs, today));
    case "chase":
      return M.isHeld(t) ? sign(Op.chase(t, today)) : [];
    case "changes":
      return text && t.st === "review" ? sign(Op.answer(t, { id: t.id, to: "changes", text, given: "", d: "" }, today, me)) : [];
    case "log": {
      if (!text) return [];
      // "Done" typed as an update finishes the task, as it does in the app.
      if (M.readUpdate(text, today).kind === "done") return sign(t.every ? Op.runDone(t, s.runs, today) : Op.finish(t, { on: today, text: "", from: "", to: "", askOn: nextWorkday }, today));
      return sign(Op.logUpdate(t, text, s.runs, today, me));
    }
  }
  throw new Error("This needs a newer version of the widget app.");
}
