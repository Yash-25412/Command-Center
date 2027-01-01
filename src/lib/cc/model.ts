// The Command Center model: turns the raw tables into what the screens show,
// and describes every change as a small list of table writes. Pure functions
// only, shared by the server loader, the save action and the client, so a
// change can be applied on screen at once and saved with the same writes.

import { addDaysISO, diffDaysISO, istDate, stepRecurrence } from "@/lib/format";

export type Row = Record<string, any>;

export const TABLES = {
  task: "tasks",
  person: "people",
  project: "projects",
  category: "categories",
  milestone: "milestones",
  task_assignee: "assignees",
  task_spoc: "taskSpocs",
  person_spoc: "personSpocs",
  spoc: "spocs",
  entry: "entries",
  link: "links",
  capture: "captures",
  reminder: "reminders",
  task_occurrence: "runs",
  impact_story: "stories",
  impact_story_person: "storyPeople"
} as const;
export type Table = keyof typeof TABLES;
export type Snapshot = { at: string; today: string; email: string } & Record<(typeof TABLES)[Table], Row[]>;

export type Write = { table: Table; op: "insert" | "update" | "delete"; match?: Row; row?: Row };

const hits = (r: Row, m?: Row) => !!m && Object.keys(m).every((k) => r[k] === m[k]);

export function applyWrites(s: Snapshot, writes: Write[]): Snapshot {
  const n: any = { ...s };
  writes.forEach((w) => {
    const k = TABLES[w.table];
    if (w.op === "insert") n[k] = [...n[k], { ...w.row }];
    else if (w.op === "update") n[k] = n[k].map((r: Row) => (hits(r, w.match) ? { ...r, ...w.row } : r));
    else {
      n[k] = n[k].filter((r: Row) => !hits(r, w.match));
      // The database cascades these; mirror it on screen.
      const id = w.match?.id;
      if (id && w.table === "task") {
        (["assignees", "taskSpocs", "entries", "links", "runs"] as const).forEach((x) => (n[x] = n[x].filter((r: Row) => r.task_id !== id)));
        n.stories = n.stories.map((r: Row) => (r.task_id === id ? { ...r, task_id: null } : r));
      }
    }
  });
  return n;
}

/* ---------- stages ----------
   On hold has no status of its own in the database: it's a waiting task whose
   waiting_on is HOLD. The reason for blocked / on hold / dropped is flag_note. */
export type Stage = "new" | "active" | "review" | "done" | "waiting" | "blocked" | "hold" | "dropped";
export const HOLD = "(on hold)";
export const STAGE_LABEL: Record<Stage, string> = {
  new: "Not started",
  active: "In progress",
  review: "In review",
  done: "Done",
  waiting: "Waiting",
  blocked: "Blocked",
  hold: "On hold",
  dropped: "Dropped"
};
export function stageOf(r: Row): Stage {
  const s = r.status;
  if (s === "waiting") return r.waiting_on === HOLD ? "hold" : "waiting";
  if (s === "cancelled") return "dropped";
  if (s === "active" || s === "review" || s === "done" || s === "blocked") return s;
  return "new"; // planned, and a repeating task between runs
}

export const EVERY: { v: string; l: string; row: string }[] = [
  { v: "", l: "Once", row: "" },
  { v: "daily", l: "Daily", row: "Every day" },
  { v: "weekdays", l: "Weekdays", row: "Every weekday" },
  { v: "weekly", l: "Weekly", row: "Every week" },
  { v: "fortnightly", l: "Fortnightly", row: "Every 2 weeks" },
  { v: "monthly", l: "Monthly", row: "Every month" },
  { v: "quarterly", l: "Quarterly", row: "Every quarter" },
  { v: "halfyearly", l: "Half-yearly", row: "Every 6 months" },
  { v: "annual", l: "Yearly", row: "Every year" },
  { v: "asneeded", l: "When asked", row: "When asked" }
];
export const everyRow = (v: string | null) => EVERY.find((e) => e.v === (v || ""))?.row || "";
export const isDaily = (v: string | null) => v === "daily" || v === "weekdays";
const SHORT = ["daily", "weekdays", "weekly", "fortnightly"];

/* ---------- dates ---------- */
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const dow = (d: string) => new Date(d + "T00:00:00Z").getUTCDay();
export const dayName = (d: string) => DAY[dow(d)];
export const longDate = (d: string) => `${+d.slice(8)} ${MONTH[+d.slice(5, 7) - 1]}`;
export const monthName = (ym: string) => `${MONTH[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
// "5 Jan", with the year only when it's far enough away to be unclear.
export function lab(d: string | null | undefined, today: string): string {
  if (!d || !ISO.test(d)) return "";
  const short = `${+d.slice(8)} ${MON[+d.slice(5, 7) - 1]}`;
  return Math.abs(diffDaysISO(d, today)) > 300 ? `${short} ${d.slice(0, 4)}` : short;
}
// n working days on from d.
export function workdays(d: string, n: number): string {
  let x = d;
  for (let i = 0; i < n; ) {
    x = addDaysISO(x, 1);
    if (dow(x) % 6) i++;
  }
  return x;
}
// Noon IST on a past day, or now for today.
export const stamp = (d: string, today: string) => (d >= today ? new Date().toISOString() : new Date(`${d}T12:00:00+05:30`).toISOString());
export function stepBack(d: string, every: string): string {
  if (every === "daily") return addDaysISO(d, -1);
  if (every === "weekly") return addDaysISO(d, -7);
  if (every === "fortnightly") return addDaysISO(d, -14);
  let x = addDaysISO(d, -1);
  while (dow(x) % 6 === 0) x = addDaysISO(x, -1);
  return x;
}
// Same day n steps after `from`, keeping the original day of the month (31st stays month-end).
function series(from: string, every: string, until: (d: string, i: number) => boolean): string[] {
  const out: string[] = [];
  const dom = +from.slice(8);
  let d = from;
  for (let i = 0; i < 420 && until(d, i); i++) {
    out.push(d);
    d = stepRecurrence(d, every);
    if (!SHORT.includes(every)) {
      const last = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0)).getUTCDate();
      d = d.slice(0, 8) + String(Math.min(dom, last)).padStart(2, "0");
    }
  }
  return out;
}

/* ---------- reading a typed line ---------- */
export function readDate(s: string, today: string): string {
  const m = s.match(/\b(today|tomorrow|next week|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/i);
  const num = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i);
  if (num) {
    const mo = MON.findIndex((x) => x.toLowerCase() === num[2].toLowerCase()) + 1;
    const y = +today.slice(0, 4);
    const at = (yy: number) => `${yy}-${String(mo).padStart(2, "0")}-${num[1].padStart(2, "0")}`;
    // The nearest one: "5 Jan" typed in December is next year.
    return diffDaysISO(today, at(y)) > 180 ? at(y + 1) : at(y);
  }
  if (!m) return "";
  const w = m[1].toLowerCase();
  if (w === "today") return today;
  if (w === "tomorrow") return addDaysISO(today, 1);
  if (w === "next week") return addDaysISO(today, ((8 - dow(today)) % 7) || 7);
  const i = DAY.findIndex((x) => x.toLowerCase().startsWith(w.slice(0, 3)));
  return addDaysISO(today, ((i - dow(today) + 7) % 7) || 7);
}
const DATE_WORDS = "(?:today|tomorrow|next week|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)";
export const dropDate = (s: string) => s.replace(new RegExp(`\\s+(?:on|by|due)\\s+${DATE_WORDS}\\s*$`, "i"), "").trim();

// "Jyoti: fix GRN report by Tue #reporting !high"
export function readTask(raw: string, data: Snapshot, today: string) {
  const pre = raw.match(/^\s*([A-Za-z]+)(?: [A-Za-z]+)?\s*:\s*/);
  const full = pre ? pre[0].replace(/\s*:\s*$/, "").trim().toLowerCase() : "";
  const typed = pre ? data.people.find((p) => p.active && (p.name.toLowerCase() === full || p.name.split(" ")[0].toLowerCase() === pre[1].toLowerCase() || (p.is_me && /^me$/i.test(pre[1])))) : null;
  const tag = raw.match(/#(\w+)/);
  const category: string = (tag && data.categories.find((x) => x.name.toLowerCase().startsWith(tag[1].toLowerCase()))?.id) || "";
  const pr = raw.match(/!(high|med|low)\b/i);
  const title = dropDate((typed ? raw.slice(pre![0].length) : raw).replace(/#(\w+)/, category ? "" : "$&").replace(/!(high|med|low)\b/i, "")).replace(/\s+/g, " ").trim();
  return { owner: (typed?.id || data.people.find((p) => p.is_me)?.id || "") as string, due: readDate(raw, today), category, prio: pr ? pr[1].toLowerCase() : "med", title };
}
export const usualSpoc = (data: Snapshot, owner: string): string => data.personSpocs.find((x) => x.person_id === owner)?.spoc_id || "";

export type Read = { kind: "review" | "done" | "dec" | "with" | "stuck" | "due" | "date" | "note"; who?: string; d?: string; text: string };
export function readUpdate(s: string, today: string): Read {
  const d = readDate(s, today);
  const L = (x: string) => lab(x, today);
  const who = (s.match(/\b(?:[Ww]ith|[Tt]o|[Oo]n|[Ff]or|[Ff]rom)\s+(?!(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b)([A-Z][a-z]+)/) || [])[1];
  if (/\breview\b/i.test(s)) {
    const r = /\b(to|with|by) (me|you)\b/i.test(s) ? "You" : who;
    if (r) return { kind: "review", who: r, d: d || workdays(today, 2), text: r === "You" ? "In review with you, on your list today" : `In review with ${r}, back in your list on ${L(d || workdays(today, 2))}` };
  }
  if (/\b(done|finished|shipped|delivered)\b/i.test(s) && !/\bnot (yet )?(done|finished|shipped|delivered)\b/i.test(s)) return { kind: "done", text: "Marks it done, then asks what changed" };
  if (/^decided\b/i.test(s)) return { kind: "dec", text: "Saved as a decision" };
  // Only a hand-over moves the task to Waiting: "Sent to Nitin", "Waiting on Nitin", or a name with a chase date.
  if (who && (d || /\b(sent|waiting|asked|shared|handed|passed)\b/i.test(s))) return { kind: "with", who, d, text: `Waiting on ${who}${d ? `, back in your list on ${L(d)}` : ""}` };
  if (/\b(stuck|blocked)\b/i.test(s)) return { kind: "stuck", d, text: `Marks it blocked${d ? `, back in your list on ${L(d)}` : ""}` };
  if (d && /\bdue\b/i.test(s)) return { kind: "due", d, text: `Moves the due date to ${L(d)}` };
  if (d) return { kind: "date", d, text: `Back in your list on ${L(d)}` };
  return { kind: "note", text: "" };
}

/* ---------- a task, ready for the screen ---------- */
export type Run = { id: string; d: string; state: "on" | "late" | "missed" | "due"; done: string; began: string };
export type Task = {
  id: string;
  row: Row;
  title: string;
  st: Stage;
  every: string | null;
  ended: boolean;
  owner: string | null;
  helpers: string[];
  people: string[];
  projectId: string | null;
  due: string | null;
  when: string | null; // the day it needs you
  slot: "vault" | "today" | "ahead" | "none";
  late: number;
  mine: boolean; // in review with Yash himself
  rv: string;
  wait: string;
  why: string;
  since: string | null;
  given: string | null;
  check: boolean; // done, and it's time to ask whether it worked
  askOn: string | null;
  flagged: string; // an older follow-up / update flag
  cleared: boolean; // finished today
  problem: string;
  story: Row | null;
  impact: string;
  from: string;
  to: string;
  log: Row[]; // oldest first
  runs: Run[];
  links: Row[];
  steps: { text: string; done: boolean }[];
  spocs: string[];
  last: string; // last update, one line
  quiet: number; // days without any update, when it's worth saying
};

export const isMe = (x: string | null | undefined, me?: Row | null) => {
  const s = (x || "").trim().toLowerCase();
  return s === "you" || s === "me" || s === "myself" || (!!me && !!s && s === String(me.name).toLowerCase());
};
const by = (rows: Row[], k: string) => {
  const m = new Map<string, Row[]>();
  rows.forEach((r) => {
    const l = m.get(r[k]);
    if (l) l.push(r);
    else m.set(r[k], [r]);
  });
  return m;
};
export const storyImpact = (s: Row | null | undefined) => (s ? s.delta || s.post_analysis || s.business_action || "" : "");

// What an entry says, in plain words. Older entries carry ISO dates and bare status changes.
export function entryText(e: Row, today: string): string {
  const body = String(e.body || "").replace(/\b\d{4}-\d{2}-\d{2}\b/g, (d) => lab(d, today));
  if (body) return body;
  if (e.kind !== "status") return "";
  const to = String(e.status_to || "").toLowerCase();
  const from = String(e.status_from || "").toLowerCase();
  return (
    ({
      active: from === "done" ? "Reopened." : from === "planned" || from === "recurring" ? "Started." : "Back in progress.",
      waiting: "Set to waiting.",
      blocked: "Blocked.",
      review: "Sent for review.",
      done: "Done.",
      planned: "Set back to not started.",
      recurring: "Parked until the next run.",
      cancelled: "Dropped."
    } as Record<string, string>)[to] || ""
  );
}

export function buildRuns(t: { every: string | null; ended: boolean; due: string | null; st: Stage }, occ: Row[]): Run[] {
  if (!t.every) return [];
  const runs: Run[] = occ
    .filter((o) => o.delivered_at)
    .map((o) => {
      const done = istDate(o.delivered_at)!;
      const d = o.due_on || done;
      return { id: o.id, d, state: done > d ? ("late" as const) : ("on" as const), done, began: istDate(o.activated_at) || "" };
    })
    .sort((a, b) => (a.d < b.d ? -1 : 1));
  const big = !SHORT.includes(t.every);
  const key = (d: string) => (big ? d.slice(0, 7) : d);
  // Gaps between logged runs, looking back over the last 21 periods only.
  if (t.every !== "asneeded" && runs.length > 1) {
    const have = new Set(runs.map((r) => key(r.d)));
    const first = runs.length > 21 ? runs[runs.length - 21].d : runs[0].d;
    const end = runs[runs.length - 1].d;
    const miss = series(first, t.every, (d) => d < end).filter((d) => !have.has(key(d)));
    if (miss.length <= 21) miss.forEach((d) => runs.push({ id: "miss-" + d, d, state: "missed", done: "", began: "" }));
    runs.sort((a, b) => (a.d < b.d ? -1 : 1));
  }
  if (!t.ended && t.due && t.st !== "dropped") runs.push({ id: "due", d: t.due, state: "due", done: "", began: "" });
  return runs;
}

export function buildTasks(s: Snapshot, today: string): Task[] {
  const me = s.people.find((p) => p.is_me) || null;
  const asg = by(s.assignees, "task_id");
  const spo = by(s.taskSpocs, "task_id");
  const ent = by(s.entries, "task_id");
  const lnk = by(s.links, "task_id");
  const occ = by(s.runs, "task_id");
  const sto = by(s.stories.filter((x) => x.task_id), "task_id");
  return s.tasks.map((r) => {
    const st = stageOf(r);
    const every = r.recur_every || null;
    const ended = !!every && st === "done";
    const ids = (asg.get(r.id) || []).map((a) => a.person_id);
    const owner = r.doer_id && (ids.includes(r.doer_id) || !ids.length) ? r.doer_id : ids[0] || null;
    const people = Array.from(new Set([owner, ...ids].filter(Boolean))) as string[];
    const due = r.due_date || null;
    const rv = r.review_with || "";
    const mine = st === "review" && isMe(rv, me);
    const story = (sto.get(r.id) || []).slice().sort((a, b) => (String(a.story_date) < String(b.story_date) ? 1 : -1))[0] || null;
    const impact = storyImpact(story);
    const os = occ.get(r.id) || [];
    const doneOn = istDate(r.completed_at);
    const ranToday = !!every && !ended && os.some((o) => istDate(o.delivered_at) === today) && (r.status === "recurring") && !(due && due <= today);
    const askOn = st === "done" && !impact ? r.focus_on || null : null;
    const check = !!askOn && askOn <= today;
    const cleared = ranToday || (st === "done" && !ended && !check && (doneOn === today || (!!story && istDate(story.created_at) === today)));
    const held = ["review", "waiting", "blocked", "hold"].includes(st);
    let when: string | null = null;
    let flagged = "";
    if (st === "dropped") when = null;
    else if (st === "done") when = check ? today : null;
    else if (mine) when = today;
    else if (held) {
      when = r.follow_up_on || (st === "waiting" || st === "blocked" ? due : null);
      if (r.follow_up_on && r.follow_up_on < today) when = today; // time to chase, not late
    } else {
      when = due;
      if (r.flag_type && r.flag_date && (!due || r.flag_date < due)) {
        flagged = r.flag_type === "update" ? "Update due" : "Follow up";
        when = due && due < today ? due : r.flag_date < today ? today : r.flag_date;
      }
      if (r.focus_on === today && (!when || when > today)) when = today;
    }
    const slot: Task["slot"] = !when ? "none" : when < today ? "vault" : when === today ? "today" : "ahead";
    const log = (ent.get(r.id) || []).filter((e) => e.kind !== "system" || e.body).sort((a, b) => (a.occurred_at < b.occurred_at ? -1 : 1));
    const texts = log.filter((e) => e.kind !== "system").map((e) => entryText(e, today)).filter(Boolean);
    const quietDays = Math.max(0, diffDaysISO(today, istDate(r.last_activity_at) || today));
    const steps = (Array.isArray(r.checklist) ? r.checklist : []).map((c: any) => ({ text: String(c?.text ?? c ?? ""), done: !!c?.done }));
    return {
      id: r.id,
      row: r,
      title: r.title,
      st,
      every,
      ended,
      owner,
      helpers: people.filter((p) => p !== owner),
      people,
      projectId: r.project_id || null,
      due,
      when,
      slot,
      late: slot === "vault" ? diffDaysISO(today, when!) : 0,
      mine,
      rv: mine ? "You" : rv || "the reviewer",
      wait: r.waiting_on && r.waiting_on !== HOLD ? r.waiting_on : "someone",
      why: ["blocked", "hold", "dropped"].includes(st) ? r.flag_note || "" : "",
      since: st === "review" ? istDate(r.delivered_at) : st === "dropped" ? doneOn : r.waiting_since || lastChange(log, st) || null,
      given: istDate(r.delivered_at),
      check,
      askOn,
      flagged,
      cleared,
      problem: r.description || "",
      story,
      impact,
      from: story?.before_value || "",
      to: story?.after_value || "",
      log,
      runs: buildRuns({ every, ended, due, st }, os),
      links: lnk.get(r.id) || [],
      steps,
      spocs: Array.from(new Set([r.spoc_id, ...(spo.get(r.id) || []).map((x) => x.spoc_id)].filter(Boolean))) as string[],
      last: texts[texts.length - 1] || r.next_action || "",
      quiet: (st === "active" || st === "blocked" || st === "waiting") && quietDays >= (r.priority === "high" ? 3 : 7) ? quietDays : 0
    };
  });
}
const lastChange = (log: Row[], st: Stage) => {
  const e = [...log].reverse().find((x) => x.kind === "status" && String(x.status_to || "").toLowerCase() === (st === "hold" ? "hold" : st));
  return e ? istDate(e.occurred_at) : null;
};
export const isOpen = (t: Task) => t.st !== "done" && t.st !== "dropped";
export const isHeld = (t: Task) => ["review", "waiting", "blocked", "hold"].includes(t.st);
export const dueNow = (t: Task) => !t.cleared && (t.slot === "vault" || t.slot === "today");

/* ---------- days cleared ----------
   A day is cleared when nothing dated on or before it was still open at its end. */
export type DayState = { d: string; ok: boolean };
export function dayHistory(s: Snapshot, tasks: Task[], today: string, days: number): DayState[] {
  const rows = tasks
    .filter((t) => t.st !== "dropped" && t.due)
    .map((t) => {
      const born = istDate(t.row.created_at) || "";
      const handed = istDate(t.row.delivered_at);
      const end = t.st === "review" ? handed || born : t.st === "done" ? handed || istDate(t.row.completed_at) || born : null;
      const held = isHeld(t) && t.st !== "review" ? t.since || today : null;
      return { born, due: t.due!, end, held };
    });
  const rems = s.reminders.map((r) => ({ born: istDate(r.created_at) || "", due: r.remind_on, end: istDate(r.done_at), held: null as string | null }));
  const all = [...rows, ...rems];
  const out: DayState[] = [];
  for (let i = days - 1; i >= 1; i--) {
    const d = addDaysISO(today, -i);
    out.push({ d, ok: !all.some((x) => x.due <= d && x.born <= d && !(x.end && x.end <= d) && !(x.held && x.held <= d)) });
  }
  return out;
}
export function streaks(h: DayState[], todayOk: boolean) {
  let now = todayOk ? 1 : 0;
  for (let i = h.length - 1; i >= 0 && h[i].ok; i--) now++;
  let best = 0;
  let run = 0;
  h.forEach((x) => {
    run = x.ok ? run + 1 : 0;
    best = Math.max(best, run);
  });
  return { now, best: Math.max(best, now) };
}

/* ---------- people: finished work, and where the days go ---------- */
export type Finished = { id: string; title: string; on: string; due: string | null; tat: number | null; review: number | null; late: number; split: [number, number, number] | null; people: string[] };
const span = (a: string, b: string) => Math.max(0, (new Date(b).getTime() - new Date(a).getTime()) / 86400000);

export function finishedWork(tasks: Task[]): Finished[] {
  const out: Finished[] = [];
  tasks.forEach((t) => {
    const r = t.row;
    if (t.st === "done" && r.completed_at && !t.ended) {
      const handed = r.delivered_at && r.delivered_at < r.completed_at ? r.delivered_at : r.completed_at;
      const on = istDate(handed)!;
      const moves = t.log.filter((e) => e.kind === "status" && e.status_to);
      let split: Finished["split"] = null;
      // Only tasks whose stages were logged as they happened can be split.
      if (moves.some((e) => ["active", "waiting", "blocked", "hold", "review"].includes(String(e.status_to).toLowerCase()))) {
        const p: [number, number, number] = [0, 0, 0];
        let at = r.created_at as string;
        let k = String(moves[0].status_from || "").toLowerCase() === "active" ? 1 : 0;
        const upto = (to: string) => {
          const end = to < handed ? to : handed;
          if (end > at) {
            p[k] += span(at, end);
            at = end;
          }
        };
        moves.forEach((e) => {
          upto(e.occurred_at);
          const to = String(e.status_to).toLowerCase();
          k = to === "active" || to === "review" || to === "done" ? 1 : to === "waiting" || to === "blocked" || to === "hold" ? 2 : 0;
        });
        upto(handed);
        split = p;
      }
      out.push({ id: t.id, title: t.title, on, due: t.due, tat: r.created_at ? span(r.created_at, handed) : null, review: handed !== r.completed_at ? span(handed, r.completed_at) : null, late: t.due ? Math.max(0, diffDaysISO(on, t.due)) : 0, split, people: t.people });
    }
    if (t.every)
      t.runs.forEach((x) => {
        if (x.state !== "on" && x.state !== "late") return;
        out.push({ id: t.id, title: t.title, on: x.done, due: x.d, tat: x.began ? Math.max(0, diffDaysISO(x.done, x.began)) : null, review: null, late: Math.max(0, diffDaysISO(x.done, x.d)), split: null, people: t.people });
      });
  });
  return out.sort((a, b) => (a.on < b.on ? 1 : -1));
}
export const avg = (x: number[]) => (x.length ? x.reduce((a, b) => a + b, 0) / x.length : null);

export function personStats(fin: Finished[], id: string | null, from: string) {
  const L = fin.filter((f) => f.on >= from && (!id || f.people.includes(id)));
  const dated = L.filter((f) => f.due);
  const lates = dated.filter((f) => f.late > 0);
  const splits = L.map((f) => f.split).filter((x): x is [number, number, number] => !!x);
  const part = (i: number) => avg(splits.map((x) => x[i])) || 0;
  return {
    n: L.length,
    dated: dated.length,
    nodue: L.length - dated.length,
    lates,
    ot: dated.length ? Math.round(((dated.length - lates.length) / dated.length) * 100) : null,
    tat: avg(L.map((f) => f.tat).filter((x): x is number => x !== null)),
    review: avg(L.map((f) => f.review).filter((x): x is number => x !== null)),
    split: splits.length ? ([part(0), part(1), part(2)] as [number, number, number]) : null,
    splitN: splits.length
  };
}

/* ---------- past deliveries of a repeating task ---------- */
export type PastForm = { id: string; from: string; to: string; end: boolean; rows: Record<string, Row>; add: { due: string; done: string; began: string }[] };
export function pastForm(t: Task, today: string, from?: string): PastForm {
  const logged = t.runs.filter((r) => r.state === "on" || r.state === "late").map((r) => r.d);
  const first = logged[0] || (t.due && t.due < today ? t.due : today);
  let d = first;
  const e = t.every || "daily";
  if (isDaily(e)) for (let i = 0; i < 10; i++) d = stepBack(d, e);
  else if (e === "weekly" || e === "fortnightly") for (let i = 0; i < 8; i++) d = stepBack(d, e);
  else {
    // From the start of this financial year, on the day it's usually due.
    const y = +today.slice(5, 7) >= 4 ? +today.slice(0, 4) : +today.slice(0, 4) - 1;
    d = `${y}-04-${String(Math.min(30, +(t.due || first).slice(8))).padStart(2, "0")}`;
  }
  return { id: t.id, from: from || d, to: "", end: false, rows: {}, add: [{ due: "", done: "", began: "" }] };
}
export function periods(t: Task, p: PastForm, today: string) {
  if (!ISO.test(p.from) || !t.every || t.every === "asneeded") return [];
  const big = !SHORT.includes(t.every);
  const key = (d: string) => (big ? d.slice(0, 7) : d);
  const have = new Set(t.runs.filter((r) => r.state === "on" || r.state === "late").map((r) => key(r.d)));
  const stop = t.due && t.due <= today && !t.ended ? t.due : addDaysISO(today, 1);
  return series(p.from, t.every, (d, i) => d < stop && (!p.to || d <= p.to) && i < 160)
    .filter((d) => !have.has(key(d)))
    .map((d) => ({ d, on: true, done: d, began: "", ...(p.rows[d] || {}) })) as { d: string; on: boolean; done: string; began: string }[];
}
