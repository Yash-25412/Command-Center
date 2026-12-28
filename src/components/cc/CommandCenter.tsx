"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { getReport, getSnapshot, save, type ReportData } from "@/app/actions/cc";
import { addDaysISO, diffDaysISO, istDate, istToday } from "@/lib/format";
import { EFFORT_MODES, WORK_TYPES, effectiveWorkType, fyStartOf, workTypeLabel } from "@/lib/reporting-shared";
import * as M from "@/lib/cc/model";
import * as Op from "@/lib/cc/ops";
import type { Row, Snapshot, Stage, Task, Write } from "@/lib/cc/model";
import { Cockpit } from "./views/Cockpit";
import { Tasks } from "./views/Tasks";
import { Notes, Reminders } from "./views/Panels";
import { Projects } from "./views/Projects";
import { Team } from "./views/Team";
import { Report } from "./views/Report";
import { Setup } from "./views/Setup";
import { AddSheet } from "./views/AddSheet";
import { PhoneTabs, PhoneTopBar, TaskModal, TopBar } from "./views/Shell";

// The work side of Command Center: Cockpit, Tasks, Inbox, Projects, Team,
// Report and Setup. One component holds the data and everything you can do;
// the files in ./views only draw what vals() hands them.
//
// Data: the server sends a full snapshot once. Each change is worked out as
// table writes (src/lib/cc/ops.ts), shown at once, then saved in order.

const PATHS: Record<string, string> = { Cockpit: "/today", Tasks: "/tasks", Inbox: "/inbox", Projects: "/projects", Team: "/team", Report: "/report", Setup: "/setup" };
const tabOf = (path: string) => Object.keys(PATHS).find((t) => path.startsWith(PATHS[t])) || "Cockpit";

const C = { red: "#ff8c8f", amb: "#e9c38a", teal: "#9dd3c8", ink: "#e9ecef", sub: "#aeb5bc", pearl: "#dce8ef" };
const ON = "background: rgba(220,232,239,0.08); box-shadow: inset 0 0 0 1px rgba(220,232,239,0.4); color: #dce8ef";
const FULL = "background: linear-gradient(135deg, #f4f7f9, #bfd3df); border-color: transparent; box-shadow: 0 0 18px rgba(220,232,239,0.45)";
const SL = M.STAGE_LABEL;
const PRIO = [{ v: "med", l: "Normal" }, { v: "high", l: "High" }, { v: "low", l: "Low" }];
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const dot = (x: string) => x.replace(/[.!?]*$/, ".");
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

let latest: Snapshot | null = null; // survives a visit to Life or Athlete

export default function CommandCenter(props: { data: Snapshot; phone: boolean }) {
  const path = usePathname() || "/today";
  return <App {...props} tab={tabOf(path)} />;
}

// Just the add form, for the Life and Athlete pages. Closes once everything is saved.
export function CaptureOnly({ data, phone, onClose }: { data: Snapshot; phone: boolean; onClose: () => void }) {
  return <App data={data} phone={phone} tab="Capture" onClose={onClose} />;
}

class App extends React.Component<{ data: Snapshot; phone: boolean; tab: string; onClose?: () => void }, any> {
  el: any = null;
  eng: any = {};
  deck: any = null;
  cards: any[] = [];
  e: any; g: any; w = 0; W = 0; raf = 0; free: any = null; dead = false; dragged = 0; last = 0; mv: any; rm: any; ro: any; up: any; backTo: any; bound = new WeakSet();
  snapT: any; flashT: any; tick: any; pending = 0; ver = 0; repAt = ""; queue: Promise<any> = Promise.resolve();
  memo: { data?: Snapshot; today?: string; tasks: Task[]; byId: Map<string, Task>; hist?: any; fin?: M.Finished[] } = { tasks: [], byId: new Map() };

  constructor(props: any) {
    super(props);
    const data = latest && latest.at > props.data.at ? latest : props.data;
    const today = data.today;
    this.state = {
      data, today, day: 1, proj: 0, person: 0, open: "", sel: "", closing: "", details: false, draft: "", link: "", stepText: "", ask: null, past: null, runSel: "", allRuns: false,
      iText: "", iFrom: "", iTo: "", iDone: "", rText: "", nText: "", span: "Today", stat: "active", find: "", showTask: false, more: "", flash: "",
      adding: !!props.onClose, kind: "Task", aTitle: "", aProblem: "", aMore: false, a: {}, fromNote: "",
      rep: "Month", sec: "impact", logWho: "Everyone", logFind: "", logN: 120, fy: M.ISO.test(today) ? fyStartOf(today) : 0, month: today.slice(0, 7), len: "Brief", report: null as ReportData | null, repBusy: false,
      toast: "", narrow: props.phone
    };
  }

  /* ---------- data ---------- */
  get tasks() { return this.build().tasks; }
  build() {
    const { data, today } = this.state;
    if (this.memo.data !== data || this.memo.today !== today) {
      const tasks = M.buildTasks(data, today);
      this.memo = { data, today, tasks, byId: new Map(tasks.map((t) => [t.id, t])) };
    }
    return this.memo;
  }
  history() { return (this.memo.hist = this.build().hist || M.dayHistory(this.state.data, this.tasks, this.state.today, 120)); }
  finished() { return (this.memo.fin = this.build().fin || M.finishedWork(this.tasks)); }
  get me(): Row | null { return this.state.data.people.find((p: Row) => p.is_me) || null; }
  who(id: string | null | undefined) { return this.state.data.people.find((p: Row) => p.id === id)?.name || "Unassigned"; }
  spoc(id: string | null | undefined) { return this.state.data.spocs.find((p: Row) => p.id === id)?.name || ""; }
  project(id: string | null | undefined) { return this.state.data.projects.find((p: Row) => p.id === id)?.name || "Ad hoc"; }
  L = (d: string | null | undefined) => M.lab(d, this.state.today);
  text = (e: Row) => M.entryText(e, this.state.today);

  do = (writes: Write[], mark = "") => {
    if (!writes.length) return;
    this.ver++;
    this.setState((s: any) => ({ data: { ...M.applyWrites(s.data, writes), at: new Date().toISOString() } }));
    if (mark) this.mark(mark);
    this.pending++;
    this.queue = this.queue
      .then(() => save(writes))
      .catch(() => ({ ok: false, error: "No connection." }))
      .then((r: any) => {
        this.pending--;
        if (r.ok) return;
        this.say("That change could not be saved. " + (r.error || ""));
        return this.reload();
      });
  };
  reload = async () => {
    const v = this.ver;
    try {
      const data = await getSnapshot();
      // Skip it if something changed on screen meanwhile; the next refresh picks it up.
      if (!this.dead && v === this.ver) this.setState({ data, today: data.today });
    } catch { /* offline: keep what's on screen */ }
  };
  say(toast: string) { this.setState({ toast }); }
  mark(id: string) { clearTimeout(this.flashT); this.setState({ flash: id }); this.flashT = setTimeout(() => this.setState({ flash: "" }), 1800); }
  loadRep = async () => {
    const { fy, month } = this.state;
    const key = `${fy}|${month}|${this.ver}`;
    if (this.repAt === key) return;
    this.repAt = key;
    this.setState({ repBusy: true });
    try {
      await this.queue;
      const report = await getReport(fy, month);
      if (this.repAt === key && !this.dead) this.setState({ report, repBusy: false });
    } catch {
      this.repAt = "";
      if (!this.dead) this.setState({ repBusy: false, toast: "The report could not be loaded. Try again in a moment." });
    }
  };

  /* ---------- life of the page ---------- */
  root = (el: any) => { this.el = el; };
  componentDidMount() {
    this.dead = false;
    this.rm = matchMedia("(prefers-reduced-motion: reduce)");
    this.ro = new ResizeObserver(() => { if (!this.el) return; const n = this.el.clientWidth < 760; if (n !== this.state.narrow) this.setState({ narrow: n }); this.fit(); });
    this.ro.observe(this.el);
    window.addEventListener("keydown", this.hot);
    document.addEventListener("visibilitychange", this.fresh);
    window.addEventListener("focus", this.fresh);
    window.addEventListener("beforeunload", this.leaving);
    this.tick = setInterval(() => { const t = istToday(); if (t !== this.state.today) { this.setState({ today: t }); this.fresh(); } }, 30000);
    const q = new URLSearchParams(window.location.search);
    if (q.get("task")) this.setState({ sel: q.get("task"), showTask: true });
    if (q.get("p")) { const i = this.projects().findIndex((p) => p.id === q.get("p")); if (i >= 0) { this.eng.proj = { pos: i, vel: 0 }; this.setState({ proj: i }); } }
    this.fit();
    this.fresh();
    this.arrive();
  }
  arrive() { if (this.props.tab === "Report" && this.state.rep === "Month") this.loadRep(); }
  fresh = () => { if (document.visibilityState === "visible" && !this.pending && Date.now() - Date.parse(this.state.data.at) > 15000) this.reload(); };
  leaving = (e: BeforeUnloadEvent) => { if (this.pending) e.preventDefault(); };
  hot = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); this.startAdd(""); }
    if (e.key === "Escape" && !(this.el && this.el.contains(e.target))) this.shut();
  };
  shut = () => this.setState({ open: "", adding: false, fromNote: "", ask: null, closing: "", past: null, details: false });
  componentDidUpdate(prev: any) {
    if (prev.tab !== this.props.tab) { window.scrollTo(0, 0); this.shut(); this.setState({ showTask: false }); }
    if (this.props.onClose && !this.state.adding && !this.state.toast) this.queue.then(() => !this.state.toast && this.props.onClose!());
    this.arrive();
    this.fit();
    const up = this.state.adding ? "add" : this.state.open ? "task" : "";
    if (up === this.up) return;
    if (up) {
      if (!this.up) this.backTo = document.activeElement;
      const d = this.el.querySelector("[role=dialog]"), f = d && (up === "add" ? d.querySelector("input") : d);
      if (f) f.focus({ preventScroll: true });
    } else if (this.backTo && this.backTo.isConnected) this.backTo.focus({ preventScroll: true });
    this.up = up;
  }
  componentWillUnmount() {
    this.dead = true;
    latest = this.state.data;
    window.removeEventListener("keydown", this.hot);
    document.removeEventListener("visibilitychange", this.fresh);
    window.removeEventListener("focus", this.fresh);
    window.removeEventListener("beforeunload", this.leaving);
    clearInterval(this.tick); cancelAnimationFrame(this.raf); this.raf = 0; this.ro?.disconnect(); clearTimeout(this.snapT); clearTimeout(this.flashT);
  }

  /* ---------- the deck: one small engine for days, projects and people ---------- */
  key(): string { return ({ Cockpit: "day", Projects: "proj", Team: "person" } as any)[this.props.tab]; }
  fit() {
    const d = this.el && this.el.querySelector("[data-deck]");
    if (!d) { this.deck = null; return; }
    const k = this.key();
    if (!k) return;
    if (d !== this.deck) { this.deck = d; if (!this.bound.has(d)) { this.bound.add(d); this.bind(d); } this.eng[k] = this.eng[k] || { pos: this.state[k], vel: 0 }; }
    this.e = this.eng[k];
    this.cards = [...d.children].filter((c: any) => c.hasAttribute("data-card"));
    this.W = d.clientWidth;
    this.w = Math.min(+d.getAttribute("data-w"), this.W - 44);
    this.cards.forEach((c) => { if (c._w !== this.w) { c._w = this.w; c.style.width = this.w + "px"; c.style.marginLeft = -this.w / 2 + "px"; } });
    this.place(); this.wake(); d.setAttribute("data-ready", "");
  }
  bind(d: any) {
    d.addEventListener("wheel", (e: any) => { const h = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0; if (!h) return; e.preventDefault(); this.free = Math.max(-0.3, Math.min(this.cards.length - 0.7, (this.free ?? this.e.pos) + h * 0.0032)); clearTimeout(this.snapT); this.snapT = setTimeout(() => this.settle(this.free), 110); this.wake(); }, { passive: false });
    d.addEventListener("pointerdown", (e: any) => { if (e.button || e.target.closest("input, textarea, a")) return; this.g = { x: e.clientX, y: e.clientY, from: this.e.pos, id: e.pointerId, on: false, last: e.clientX, t: e.timeStamp, v: 0 }; });
    d.addEventListener("pointermove", (e: any) => {
      const g = this.g; if (!g) return; const dx = e.clientX - g.x;
      if (!g.on) { if (Math.abs(e.clientY - g.y) > 10 && Math.abs(e.clientY - g.y) > Math.abs(dx)) { this.g = null; return; } if (Math.abs(dx) < 8) return; g.on = true; try { d.setPointerCapture(g.id); } catch {} }
      g.v = (e.clientX - g.last) / Math.max(6, e.timeStamp - g.t); g.last = e.clientX; g.t = e.timeStamp;
      this.free = Math.max(-0.35, Math.min(this.cards.length - 0.65, g.from - dx / (this.w * 0.96))); this.wake();
    });
    const up = () => { const g = this.g; this.g = null; if (g && g.on) { this.dragged = performance.now(); this.settle(this.free - Math.max(-0.45, Math.min(0.45, g.v * 0.45))); } };
    d.addEventListener("pointerup", up); d.addEventListener("pointercancel", up);
  }
  settle(v: number) { this.free = null; this.go(Math.round(v)); }
  go(i: number) { const k = this.key(), n = this.cards.length || 8; i = Math.max(0, Math.min(n - 1, i)); if (this.state[k] !== i) this.setState({ [k]: i }); else this.wake(); }
  justDragged() { return this.dragged && performance.now() - this.dragged < 200; }
  wake() { if (!this.raf && !this.dead && this.deck) this.raf = requestAnimationFrame((t) => this.frame(t)); }
  frame(now: number) {
    this.raf = 0; if (this.dead || !this.deck) return;
    const e = this.e, to = Math.min(this.free ?? this.state[this.key()], this.cards.length), dt = Math.min(0.032, (now - (this.last || now - 16)) / 1000); this.last = now;
    if (this.rm && this.rm.matches) { e.pos = to; e.vel = 0; } else { const k = this.free != null ? 420 : 130, c = 2 * Math.sqrt(k); for (let i = 0; i < 2; i++) { e.vel += ((k * (to - e.pos) - c * e.vel) * dt) / 2; e.pos += (e.vel * dt) / 2; } }
    const still = Math.abs(to - e.pos) < 0.0006 && Math.abs(e.vel) < 0.004;
    if (still) { e.pos = to; e.vel = 0; this.last = 0; }
    if (this.mv !== !still) { this.mv = !still; this.cards.forEach((c) => { c.style.willChange = still ? "" : "transform"; }); }
    this.place(); if (!still) this.wake();
  }
  place() {
    const P = 1500, small = this.state.narrow, gap = small ? 12 : 22, z1 = small ? 60 : 130, w = this.w, half = (k: number) => (w / 2) * (P / (P + z1 * k)) * 0.975;
    const at = (k: number) => { const n = Math.floor(k), f = k - n, X = (m: number) => { let x = 0; for (let i = 0; i < m; i++) x += half(i) + gap + half(i + 1); return x; }; return X(n) + (X(n + 1) - X(n)) * f; };
    const N = this.cards.length, edge = this.deck.hasAttribute("data-edge") && N > 1 ? Math.max(0, this.W / 2 - w / 2 - (small ? 22 : Math.max(16, Math.min(40, this.W * 0.03)))) * ((2 * Math.max(0, Math.min(N - 1, this.e.pos))) / (N - 1) - 1) : 0;
    this.cards.forEach((c, i) => {
      const u = i - this.e.pos, k = Math.abs(u), z = -z1 * k, s = (P - z) / P, X = edge + Math.sign(u) * at(k), near = Math.max(0, 1 - k), hide = Math.abs(X) - half(k) > this.W / 2 + 40;
      c.style.transform = `translate3d(${(X * s).toFixed(2)}px,0,${z.toFixed(2)}px) rotateY(${(-Math.sign(u) * 13 * Math.min(1, k)).toFixed(2)}deg)`; c.style.zIndex = String(50 - Math.min(49, Math.round(k * 5))); c.style.visibility = hide ? "hidden" : "";
      const v = c._veil || (c._veil = c.querySelector("[data-veil]")); if (v) v.style.opacity = (0.3 * Math.min(1, k)).toFixed(3);
      const l = c._lit || (c._lit = c.querySelector("[data-lit]")); if (l) l.style.opacity = near.toFixed(3);
    });
    const c = this.el.querySelector("[data-cursor]");
    if (c) { const W = c.parentElement.clientWidth; c.style.width = W / N + "px"; c.style.transform = `translateX(${((Math.max(0, Math.min(N - 1, this.e.pos)) * W) / N).toFixed(1)}px)`; }
  }

  /* ---------- things you can do ---------- */
  tab = (t: string, q = "") => { if (this.props.tab !== t || q) window.history.pushState(null, "", PATHS[t] + q); };
  show = (id: string) => this.setState({ open: id, sel: id, closing: "", details: false, draft: "", ask: null, past: null, runSel: "", allRuns: false, iDone: "" });
  startAdd = (kind: string, a: any = {}) => this.setState({ adding: true, open: "", fromNote: "", kind: kind || (this.props.tab === "Inbox" ? "Reminder" : "Task"), aTitle: "", aProblem: "", aMore: false, a });
  run(t: Task) { this.do(Op.runDone(t, this.state.data.runs, this.state.today), t.id); this.setState({ ask: null, closing: "" }); }
  write(t: Task) { this.setState({ closing: t.id, ask: null, iText: t.impact, iFrom: t.from, iTo: t.to, iDone: "" }); }
  stage(t: Task, to: Stage, approved = false) {
    const { today, data } = this.state;
    if (to === t.st && !approved) return this.setState({ ask: null, closing: "" });
    if (to === "done") return t.every ? this.run(t) : this.write(t);
    if (t.ended) { this.do(Op.resume(t, today), t.id); return; }
    if (to === "active" || to === "new") { this.setState({ ask: null, closing: "" }); return this.do(t.cleared && t.every ? Op.runUndo(t, data.runs, today, to) : Op.carryOn(t, to, data.runs, today), t.id); }
    this.setState({ closing: "", ask: { id: t.id, to, text: to === "review" ? (approved || t.owner === this.me?.id ? this.spoc(t.spocs[0]) : "You") : "", given: today, d: to === "hold" ? M.workdays(today, 5) : M.workdays(today, 2), approved } });
  }
  setDue(t: Task, d: string, say = "") {
    const { today } = this.state;
    if (!d && !t.due) return;
    this.do([Op.setTask(t, { due_date: d || null, ...(t.row.flag_date ? { flag_type: null, flag_date: null, flag_note: null } : {}) }), Op.entry(t.id, say || (d ? `Due date ${t.due ? `moved from ${this.L(t.due)} to` : "set to"} ${M.lab(d, today)}.` : "Due date removed."))], t.id);
  }
  log(t: Task, text: string) {
    const { today, data } = this.state, p = M.readUpdate(text, today);
    this.setState({ draft: "" });
    if (p.kind === "done") return t.every ? this.run(t) : this.write(t);
    const say = (w: Write[]) => { w[w.length - 1].row!.body = text; return w; };
    let w: Write[];
    if (p.kind === "dec") w = [Op.entry(t.id, text, { kind: "decision" }), Op.setTask(t, {})];
    else if (p.kind === "review") w = say(Op.answer(t, { id: t.id, to: "review", text: p.who!, given: today, d: p.d || "" }, today, this.me));
    else if (p.kind === "with") w = say(Op.answer(t, { id: t.id, to: "waiting", text: p.who!, given: "", d: p.d || "" }, today, this.me));
    else if (p.kind === "stuck") w = say(Op.answer(t, { id: t.id, to: "blocked", text, given: "", d: p.d || "" }, today, this.me));
    else if (p.kind === "due") return this.setDue(t, p.d!, text);
    else {
      const look = p.kind === "date" ? (M.isHeld(t) ? { follow_up_on: p.d } : !t.due || p.d! < t.due ? { flag_type: "follow_up", flag_date: p.d, flag_note: null } : {}) : {};
      w = t.st === "new" && !t.every ? say(Op.carryOn(t, "active", data.runs, today)) : [Op.entry(t.id, text), Op.setTask(t, {})];
      if (Object.keys(look).length) w.push(Op.setTask(t, look));
    }
    this.do(w, t.id);
    // On the Cockpit, a task that moved to a later day takes the deck there.
    if (this.state.open && this.props.tab === "Cockpit" && p.d && p.d > today && t.slot !== "ahead") { const i = this.dayList().findIndex((d) => d.has(p.d!)); this.setState({ open: "", ...(i > 1 ? { day: i } : {}) }); }
  }
  addRem(raw: string) {
    const { today, data } = this.state, d = M.readDate(raw, today) || today, title = cap(M.dropDate(raw.trim()).replace(/\s+(today|tomorrow)$/i, "").trim());
    if (!title) return;
    const low = " " + title.toLowerCase() + " ", person = data.people.find((p: Row) => !p.is_me && p.active && low.includes(" " + p.name.split(" ")[0].toLowerCase() + " ")), proj = data.projects.find((p: Row) => !p.archived_at && low.includes(p.name.toLowerCase()));
    this.do([Op.insert("reminder", { title, remind_on: d, project_id: proj?.id || null, person_id: person?.id || null, done_at: null })]);
  }
  addNote(raw: string) { const text = raw.trim(); if (text) this.do([Op.insert("capture", { text })]); }

  projects(): Row[] {
    const n = (id: string) => this.tasks.filter((t) => t.projectId === id && M.isOpen(t)).length;
    return [...this.state.data.projects.filter((p: Row) => !p.archived_at && p.status !== "cancelled").map((p: Row) => ({ ...p, n: n(p.id) })).sort((a: Row, b: Row) => +b.pinned - +a.pinned || b.n - a.n), { id: "", name: "Ad hoc", objective: "Anything that does not belong to a project yet." }];
  }
  /* Vault, Today, the next five working days (and a weekend day that has work), then everything later */
  dayList() {
    const { today } = this.state, out: { title: string; sub: string; short: string; d: string; has: (x: string) => boolean }[] = [
      { title: "Vault", sub: "Carried over from earlier days", short: "Vault", d: "", has: (x) => x < today },
      { title: "Today", sub: `${M.dayName(today)} ${M.longDate(today)}`, short: "Today", d: today, has: (x) => x === today }
    ];
    let d = today, n = 0;
    while (n < 5) {
      d = addDaysISO(d, 1);
      const day = d, weekend = M.dow(day) % 6 === 0;
      if (weekend && !this.tasks.some((t) => t.when === day && !M.isDaily(t.every))) continue;
      if (!weekend) n++;
      out.push({ title: M.dayName(day), sub: M.longDate(day), short: `${M.dayName(day).slice(0, 3)} ${+day.slice(8)}`, d: day, has: (x) => x === day });
    }
    const end = d;
    out.push({ title: "Later", sub: `After ${M.longDate(end)}, or no date`, short: "Later", d: "later", has: (x) => x > end });
    return out;
  }

  /* ---------- the stage bar, and what each stage asks or offers ---------- */
  sheetStage(c: Task) {
    const s = this.state, { today } = s, L = this.L, a = s.ask && s.ask.id === c.id ? s.ask : null, closing = s.closing === c.id;
    const now = a && a.to !== "changes" ? a.to : closing && !c.every ? "done" : c.st, T: any = { review: ["157,211,200", C.teal], waiting: ["233,195,138", C.amb], blocked: ["255,140,143", C.red], done: ["157,211,200", C.teal] };
    const nm = (x: string) => (x === "You" ? "you" : x), main = this.spoc(c.spocs[0]), mine = c.owner === this.me?.id;
    const btn = (k: Stage) => { const on = k === now, [rgb, col] = T[k] || ["220,232,239", "#dce8ef"]; return { id: k, label: SL[k], on, look: on ? `background: rgba(${rgb},0.12); box-shadow: inset 0 0 0 1px rgba(${rgb},0.5); color: ${col}` : "color: #aeb5bc", pick: () => this.stage(c, k) }; };
    const gap = c.given && c.due ? diffDaysISO(c.due, c.given) : null, when = gap === null ? "" : gap === 0 ? ", on time" : `, ${plural(Math.abs(gap), "day")} ${gap > 0 ? "early" : "late"}`;
    const nxt = c.row.follow_up_on, again = !nxt ? "" : nxt <= today ? "today" : L(nxt), chase = again ? ` Chase ${again}.` : "", look = again ? `, look again ${again}` : "", since = c.since ? ` since ${L(c.since)}` : "";
    const act = (label: string, go: () => void, pri?: any) => ({ id: label, label, go, pri: !!pri, sec: !pri });
    const back = act("Changes needed", () => this.setState({ ask: { id: c.id, to: "changes", text: "", d: M.workdays(today, 3), given: "" } })), yes = () => this.stage(c, "done"), why = c.why ? dot(c.why) : "No reason given.";
    const round = c.log.filter((e) => /^changes requested/i.test(e.body || "")).length + 1;
    const P: any = {
      review: [`Sent to ${nm(c.rv)}${c.given ? ` on ${L(c.given)}` : ""}${when}. ${round > 1 ? `Round ${round}. ` : ""}${c.mine ? "It is waiting for your yes." : `The clock has stopped.${chase}`}`, c.mine ? [act("Approve and finish", yes, 1), act(main ? `Approve, send to ${main}` : "Approve, send on", () => this.stage(c, "review", true)), back] : [act("Approved", yes, 1), back, act("Chased", () => this.do(Op.chase(c, today), c.id))]],
      waiting: [`Waiting on ${c.wait}${since}.${chase}`, [act("Got it, carry on", () => this.stage(c, "active"), 1), act("Chased", () => this.do(Op.chase(c, today), c.id))]],
      blocked: [`${why} Blocked${since}${look}.`, [act("Unblocked", () => this.stage(c, "active"), 1), act("Still blocked", () => this.do(Op.chase(c, today), c.id))]],
      hold: [`${why} On hold${since}${look}.`, [act("Pick it up", () => this.stage(c, "active"), 1)]],
      dropped: [`${why}${c.since ? ` Dropped on ${L(c.since)}.` : ""}`, [act("Bring it back", () => this.stage(c, "active"))]],
      done: c.check ? [`Delivered${c.given ? ` ${L(c.given)}` : ""}. Did it work?`, [act("It worked", () => this.write(c), 1), act("No, reopen it", () => this.stage(c, "active")), act("Too early", () => this.later(c))]] : [`${c.ended ? "Stopped repeating. Last delivery" : "Delivered"} ${L(c.given || istDate(c.row.completed_at))}.${c.impact || c.ended ? "" : c.askOn ? ` Impact check on ${L(c.askOn)}.` : " No impact written yet."}`, [...(c.impact || c.ended ? [] : [act("Write the impact", () => this.write(c), 1)]), act(c.ended ? "Repeat it again" : "Reopen", () => this.stage(c, "active"))]]
    };
    const panel = c.cleared && c.every ? [`Today's run is done.${c.due ? ` The next one is on ${L(c.due)}.` : ""}`, [act("Undo", () => this.do(Op.runUndo(c, this.state.data.runs, today), c.id))]] : c.flagged && !M.isHeld(c) ? [`${c.flagged} ${c.row.flag_date <= today ? "today" : L(c.row.flag_date)}.${c.row.flag_note ? " " + dot(c.row.flag_note) : ""}`, [act("Done, clear it", () => this.do([Op.setTask(c, { flag_type: null, flag_date: null, flag_note: null }), Op.entry(c.id, `${c.flagged === "Follow up" ? "Followed up" : "Update given"}.`)], c.id))]] : P[c.st];
    const tn = (T[c.st] || ["220,232,239"])[0];
    const A: any = a && { review: ["Who reviews it?", mine ? main || "A name" : main ? "You, or " + main : "You, or a name", "The deadline clock stops once it is sent.", "Send for review", "Chase on"], waiting: ["Waiting on whom?", "Nitin", "It comes back to your list on the chase date.", "Set as waiting", "Chase on"], blocked: ["What is in the way?", "No access to the live table", "It comes back to your list on that day.", "Mark blocked", "Look again on"], hold: ["Why is it on hold?", "Something else comes first", "It leaves your daily count until then. No date is fine.", "Put on hold", "Look again on"], dropped: ["Why drop it?", "The daily mail already covers it", "It stays in Tasks, under Dropped, with its history.", "Drop task", ""], changes: ["What needs to change?", "Add the split by channel", "The first delivery date stays on record.", "Send back", "New due date"] }[a.to as string];
    const setA = (k: string) => (x: string) => this.setState({ ask: { ...a, [k]: x } }), self = a && a.to === "review" && (!a.text.trim() || M.isMe(a.text, this.me));
    const picks = a?.to === "review" ? ["You", ...c.spocs.map((x) => this.spoc(x))].filter((x, i, l) => x && l.indexOf(x) === i && !(x === "You" && (mine || a.approved))) : [];
    return {
      path: (["new", "active", "review", "done"] as Stage[]).map(btn), side: (["waiting", "blocked", "hold", "dropped"] as Stage[]).map(btn), hasPanel: !!panel && !a && !closing, pText: panel ? panel[0] : "", pActs: panel ? panel[1] : [], pLook: `background: rgba(${tn},0.07); box-shadow: inset 0 0 0 1px rgba(${tn},0.22)`,
      hasAsk: !!a, aq: A ? { title: A[0], ph: A[1], note: A[2], btn: A[3], text: a.text, set: (e: any) => setA("text")(e.target.value), hasPicks: picks.length > 0, picks: picks.map((x) => ({ id: x, x, on: a.text === x, look: a.text === x ? "color: #dce8ef; box-shadow: inset 0 0 0 1px rgba(220,232,239,0.4)" : "color: #aeb5bc", go: () => setA("text")(x) })), sels: [a.to === "review" && !a.approved && { label: "Delivered on", type: "date", max: today, value: a.given, set: setA("given") }, A[4] && !self && { label: A[4], type: "date", min: a.to === "changes" ? "" : today, value: a.d, set: setA("d") }].filter(Boolean), send: (e: any) => { e.preventDefault(); this.do(Op.answer(c, a, today, this.me), c.id); this.setState({ ask: null, draft: "" }); }, stop: () => this.setState({ ask: null }) } : { picks: [], sels: [] },
      hasSteps: c.steps.length > 0, stepNote: `${c.steps.filter((x) => x.done).length} of ${c.steps.length}`, steps: c.steps.map((x, i) => ({ text: x.text, done: x.done, label: (x.done ? "Untick " : "Tick off ") + x.text, ring: x.done ? FULL : "", color: x.done ? C.sub : C.ink, tick: () => this.do([Op.setTask(c, { checklist: c.steps.map((y, k) => (k === i ? { ...y, done: !y.done } : y)) })]) }))
    };
  }
  later(t: Task) { const { today } = this.state; this.do(Op.finish(t, { on: today, text: "", from: "", to: "", askOn: addDaysISO(today, 14), ...(this.state.iDone ? { on: this.state.iDone } : {}) }, today), t.id); this.setState({ closing: "", ask: null, open: "", iDone: "" }); }

  vals(): any {
    const s = this.state, { data, today } = s as { data: Snapshot; today: string }, L = this.L, tab = this.props.tab, all = this.tasks, set = (k: string) => (e: any) => this.setState({ [k]: e.target.value });
    const who = (id: string | null) => this.who(id), ini = (x: string) => (x === "Unassigned" ? "–" : x.slice(0, 2)), first = (x: string) => x.split(" ")[0];
    /* chip on the right of a row: what the task needs, in two words */
    const again = (t: Task) => (t.when === today ? "today" : L(t.when));
    const tone = (t: Task): [string, string] => t.st === "dropped" ? ["Dropped", C.sub] : t.st === "review" ? (t.mine ? ["Review it", C.teal] : t.when === today ? ["Chase " + first(t.rv).replace("the", "reviewer"), C.amb] : ["In review", C.teal]) : t.st === "waiting" ? [(t.when === today ? "Chase " : "With ") + first(t.wait), t.slot === "vault" ? C.red : C.amb] : t.st === "blocked" ? ["Blocked", C.red] : t.st === "hold" ? ["On hold", C.sub] : t.slot === "vault" ? [plural(t.late, "day") + " late", C.red] : t.check ? ["Did it work?", C.teal] : t.st === "done" ? [L(t.given || istDate(t.row.completed_at)), C.sub] : t.flagged && t.slot === "today" ? [t.flagged, C.amb] : t.when === today ? (t.every ? ["", C.sub] : ["Due today", C.ink]) : [t.when ? L(t.when) : "No date", C.sub];
    const row = (t: Task, asCleared: boolean, on = false) => {
      const [chip, chipColor] = tone(t), ticks = !!t.every && !M.isHeld(t) && !t.ended && !asCleared;
      return { id: t.id, title: t.title, ini: ini(who(t.owner)), chip: asCleared ? "" : chip, chipColor, ticks, plain: !ticks && !asCleared, isDone: asCleared, line: asCleared ? (t.askOn ? "Impact asked on " + L(t.askOn) : t.st === "done" ? t.impact || "Done" : "Run logged") : ticks ? `${who(t.owner)}, ${M.everyRow(t.every).toLowerCase()}` : t.problem || t.last || "No problem written yet", lineColor: asCleared && t.impact ? C.teal : C.sub, tick: () => this.run(t), tickLabel: "Log this run of " + t.title, look: (on ? "background: rgba(220,232,239,0.08); box-shadow: inset 0 0 0 1px rgba(220,232,239,0.35); " : "") + (s.flash === t.id ? "background: rgba(157,211,200,0.16); " : ""), open: () => { if (!this.justDragged()) this.show(t.id); } };
    };
    const rankP = (t: Task) => (t.row.priority === "high" ? 0 : t.row.priority === "low" ? 2 : 1);

    /* cockpit */
    const D = this.dayList(), rems = data.reminders, open = all.filter(M.dueNow), cleared = all.filter((t) => t.cleared), runsToday = data.runs.filter((o) => istDate(o.delivered_at) === today && (!o.due_on || o.due_on <= today)).length;
    const remDue = rems.filter((r) => !r.done_at && r.remind_on <= today), remDone = rems.filter((r) => istDate(r.done_at) === today && r.remind_on <= today);
    const done = cleared.filter((t) => !t.every).length + runsToday + remDone.length, left = open.length + remDue.length, total = done + left, clear = left === 0;
    const hist = this.history(), streak = M.streaks(hist, clear);
    const days = D.map((x, i) => {
      const last = i === D.length - 1, live = all.filter((t) => (last ? M.isOpen(t) && (t.when ? x.has(t.when) : !t.when && !(t.st === "review") && !(t.every === "asneeded" && t.st === "new")) : !!t.when && x.has(t.when)) && !(t.cleared && i === 1 && t.when === today) && !(i > 1 && M.isDaily(t.every)));
      const L0 = live.sort((a, b) => +!!a.every - +!!b.every || (a.when || "9") .localeCompare(b.when || "9") || rankP(a) - rankP(b)).map((t) => row(t, false)), items = i === 1 ? [...L0, ...cleared.map((t) => ({ ...row(t, true), id: t.id + "-done" }))] : L0, n = L0.length, on = s.day === i;
      const daily = i > 1 && !last ? all.filter((t) => M.isDaily(t.every) && !t.ended && M.isOpen(t) && (t.every === "daily" || M.dow(x.d) % 6)).length : 0, late = i === 0 && n;
      return { id: x.short, tint: late ? "background: linear-gradient(160deg, rgba(255,90,95,0.13), rgba(255,90,95,0.03)); box-shadow: inset 0 0 0 1px rgba(255,90,95,0.42)" : "", title: x.title, sub: x.sub, short: x.short, items, count: n || "", countColor: late ? C.red : C.sub, none: !items.length, noneText: i === 0 ? "Nothing carried over" : last ? "Nothing further out" : "Nothing due", noneSub: i === 0 ? "Every earlier day is closed." : daily ? `Only ${plural(daily, "daily task")}.` : "", foot: i === 0 ? (n ? "Clear these first" : "All clear") : i === 1 ? `${done} of ${total} cleared` : daily ? "Plus " + plural(daily, "daily task") : "", many: items.length > 5, all: () => { this.setState({ span: i < 2 ? "Today" : last ? "By status" : "Week", find: "", showTask: false }); this.tab("Tasks"); }, allLabel: "See all " + items.length, away: !on, go: () => { if (!this.justDragged()) this.go(i); }, goLabel: "Go to " + x.title, cur: on ? "step" : "false", tabColor: on ? C.ink : late ? C.red : C.sub, n: n ? String(n) : "", add: () => this.startAdd("Task", i > 1 && !last ? { due: x.d } : i === 1 ? { due: today } : {}), addLabel: "Add a task to " + x.title };
    });
    const nLate = open.filter((t) => t.slot === "vault").length, nRev = open.filter((t) => t.mine).length, nT = open.length - nLate - nRev, rds = remDue.length;
    const bits = [nLate && nLate + " carried over", nT && plural(nT, "task"), nRev && nRev + " to review", rds && plural(rds, "reminder")].filter(Boolean);

    /* reminders and inbox */
    const remRow = (r: Row) => { const dn = !!r.done_at, who1 = r.person_id ? who(r.person_id) : r.project_id ? this.project(r.project_id) : "", off = diffDaysISO(today, r.remind_on); return { id: r.id, text: r.title, link: who1, done: dn, tick: () => this.do([Op.update("reminder", r.id, { done_at: dn ? null : new Date().toISOString() })]), label: (dn ? "Untick " : "Tick off ") + r.title, ring: dn ? FULL : "", color: dn ? C.sub : C.ink, deco: dn ? "line-through" : "none", date: off === 0 ? "Today" : off > 0 && !dn ? plural(off, "day") + " late" : L(r.remind_on), canPush: !dn, push: () => this.do([Op.update("reminder", r.id, { remind_on: addDaysISO(r.remind_on > today ? r.remind_on : today, 1) })]), drop: () => this.do([Op.remove("reminder", r.id)]), dropLabel: "Remove reminder: " + r.title }; };
    const RO = rems.filter((r) => !r.done_at || istDate(r.done_at) === today).sort((a, b) => +!!a.done_at - +!!b.done_at || (a.remind_on < b.remind_on ? -1 : 1));
    const remGroups = [["Carried over", RO.filter((r) => r.remind_on < today), C.red], ["Today", RO.filter((r) => r.remind_on === today), C.sub], ["Coming up", RO.filter((r) => r.remind_on > today), C.sub]].filter((g: any) => g[1].length).map(([label, X, color]: any) => ({ id: label, label, color, items: X.map(remRow) }));
    const noteRows = data.captures.map((n) => { const drop = [Op.remove("capture", n.id)], on = istDate(n.created_at) || today; return { id: n.id, text: n.text, when: on === today ? "Noted today" : "Noted " + L(on), task: () => this.setState({ adding: true, kind: "Task", aTitle: n.text, aProblem: "", a: {}, aMore: false, fromNote: n.id }), remind: () => { this.addRem(n.text); this.do(drop); }, drop: () => this.do(drop) }; });
    const waiting = all.filter((t) => !t.cleared && (t.st === "waiting" || t.st === "blocked" || (t.st === "review" && !t.mine))).sort((a, b) => (a.when || "9").localeCompare(b.when || "9")).map((t) => { const verb = t.st === "blocked" ? "Look" : "Chase", since = t.since ? " since " + L(t.since) : ""; return { id: t.id, title: t.title, sub: t.st === "review" ? `In review with ${t.rv}${since}` : t.st === "blocked" ? "Blocked. " + (t.why || "No reason given") : `With ${t.wait}${since}`, date: !t.when ? "" : t.when <= today ? verb + " today" : `${verb} ${L(t.when)}`, color: t.when && t.when <= today ? C.amb : C.sub, open: () => this.show(t.id) }; });
    const nInbox = rds + data.captures.length;

    /* tasks list */
    const c = all.find((t) => t.id === (s.open || s.sel)) || open[0] || all.filter(M.isOpen)[0] || all[0];
    const q = s.find.trim().toLowerCase(), F = q ? all.filter((t) => [t.title, ...t.people.map(who), this.project(t.projectId), ...t.spocs.map((x) => this.spoc(x))].join(" ").toLowerCase().includes(q)) : all;
    const stands = (t: Task) => { const on = t.since ? " since " + L(t.since) : "", ch = (v: string) => (t.when ? ` ${v} ${again(t)}.` : ""); return ({ review: t.mine ? `With you${on}. Waiting for your yes.` : `With ${t.rv}${on}.${ch("Chase")}`, waiting: `With ${t.wait}${on}.${ch("Chase")}`, blocked: dot(t.why || "No reason given") + ch("Look again"), hold: dot(t.why || "No reason given") + ch("Look again"), dropped: dot(t.why || "No reason given"), done: t.check ? "Did it work?" : t.impact || (t.askOn ? `Impact asked on ${L(t.askOn)}.` : "No impact written yet.") } as any)[t.st] || (t.quiet ? `No update for ${plural(t.quiet, "day")}` : t.last || "No updates yet"); };
    const pick = (t: Task) => ({ ...row(t, false, !!c && t.id === c.id && !s.narrow), line: `${who(t.owner)}. ${stands(t)}`, ticks: false, plain: true, isDone: false, chip: t.cleared ? "Cleared" : tone(t)[0], chipColor: t.cleared ? C.sub : tone(t)[1], lineColor: t.quiet && !M.isHeld(t) ? C.amb : C.sub, open: () => { this.show(t.id); this.setState({ open: "", showTask: true }); window.history.replaceState(null, "", PATHS.Tasks + "?task=" + t.id); if (s.narrow) window.scrollTo(0, 0); } });
    const G = (label: string, X: Task[], color = C.sub, max = 30) => { const full = s.more === label, n = X.length - max; return { id: label, label, color, items: (full ? X : X.slice(0, max)).map(pick), more: !full && n > 0 ? `Show ${n} more` : "", showMore: () => this.setState({ more: label }) }; };
    const stIn = (k: Stage) => F.filter((t) => t.st === k).sort((a, b) => (k === "done" || k === "dropped" ? +b.check - +a.check || String(b.row.completed_at || "").localeCompare(String(a.row.completed_at || "")) : (a.when || "9").localeCompare(b.when || "9") || rankP(a) - rankP(b)));
    const isStat = s.span === "By status", ST: [Stage, string][] = [["new", C.ink], ["active", C.ink], ["review", C.teal], ["waiting", C.amb], ["blocked", C.red], ["hold", C.ink], ["done", C.teal], ["dropped", C.sub]];
    const groups = tab !== "Tasks" ? [] : (isStat ? [G(SL[s.stat as Stage], stIn(s.stat), ST.find((x) => x[0] === s.stat)![1])] : s.span === "Today" && !q ? [G("Vault", F.filter((t) => t.slot === "vault"), C.red), G("Today", F.filter((t) => t.slot === "today" && !t.cleared && !t.every)), G("Repeating today", F.filter((t) => t.slot === "today" && !t.cleared && !!t.every)), G("In review, waiting or blocked", F.filter((t) => t.slot !== "vault" && t.slot !== "today" && ["review", "waiting", "blocked"].includes(t.st))), G("Cleared today", F.filter((t) => t.cleared))] : s.span === "Week" && !q ? D.slice(1, -1).map((x) => G(x.short, F.filter((t) => !t.cleared && t.when && x.has(t.when)))) : [G("Open", F.filter(M.isOpen).sort((a, b) => (a.when || "9").localeCompare(b.when || "9"))), G("Done", F.filter((t) => t.st === "done")), G("Dropped", F.filter((t) => t.st === "dropped"))]).filter((g) => g.items.length);
    const stats = !isStat ? [] : ST.map(([k, col]) => { const X = stIn(k), on = s.stat === k; return { id: k, label: SL[k], n: String(X.length), on, aria: `${SL[k]}, ${X.length}`, nc: X.length ? col : C.sub, look: on ? ON : "color: #aeb5bc", pick: () => this.setState({ stat: k, more: "", closing: "", ask: null, past: null, ...(X.length && !s.narrow ? { sel: X[0].id } : {}) }) }; });

    /* people and projects, boxes and cards */
    const mini = (X: Task[]) => X.sort((a, b) => (a.when || "9").localeCompare(b.when || "9")).map((t) => ({ ...row(t, false), ticks: false, plain: true, isDone: false, chip: t.cleared ? "Cleared" : tone(t)[0], line: t.last || t.problem || "No updates yet", lineColor: C.sub }));
    const won = (S: Row[]) => S.filter((x) => M.storyImpact(x)).sort((a, b) => (a.story_date < b.story_date ? 1 : -1)).map((x) => ({ id: x.id, before: x.insight || "Not written", after: M.storyImpact(x), delta: x.before_value && x.after_value ? `${x.before_value}  →  ${x.after_value}` : x.after_value || "" }));
    const TAG: any = { review: ["In review", C.teal], waiting: ["Waiting", C.amb], blocked: ["Blocked", C.red], hold: ["On hold", C.amb], done: ["Done", C.teal], cancelled: ["Dropped", C.amb] };

    const seg = (list: string[], k: string, more: any = {}) => list.map((v) => ({ id: v, label: v, on: s[k] === v, look: s[k] === v ? ON : "color: #aeb5bc", pick: () => this.setState({ [k]: v, ...more }) }));
    const phone = s.narrow, tabs = ["Cockpit", "Tasks", "Inbox", "Projects", "Team", "Report"], goTab = (t: string) => () => this.tab(t);
    const out: any = {
      today, tab, wide: !phone, narrow: phone, tabs: tabs.map((t) => ({ id: t, label: t, n: t === "Inbox" && nInbox ? String(nInbox) : "", cur: tab === t ? "page" : "false", nl: tab === t ? "background: #07080a; color: #dce8ef" : "background: #dce8ef; color: #07080a", look: tab === t ? "background: linear-gradient(135deg, #f4f7f9, #c9dae4); color: #07080a" : "color: #aeb5bc", look2: tab === t ? "color: #ffffff" : "color: #aeb5bc", go: goTab(t) })), goSetup: goTab("Setup"), goHome: goTab("Cockpit"), setupColor: tab === "Setup" ? "#ffffff" : "#aeb5bc",
      heading: clear ? "Day cleared" : `${left} left today`, sub: clear ? `${plural(streak.now, "day")} in a row. Your best is ${streak.best}.` : bits.join(", "), prog: `${done} of ${total} cleared`, best: streak.best, warm: clear ? "1" : total ? ((0.5 * done) / total).toFixed(2) : "0", days, nDays: D.length, dayName: D[Math.min(s.day, D.length - 1)].title, prev: () => this.go(s.day - 1), next: () => this.go(s.day + 1), noPrev: s.day === 0, noNext: s.day >= D.length - 1,
      remGroups, remCount: rds ? rds + " due today" : "All clear today", rText: s.rText, setR: set("rText"), addR: (e: any) => { e.preventDefault(); this.addRem(s.rText); this.setState({ rText: "" }); }, noteRows, noNotes: !noteRows.length, noteCount: noteRows.length ? noteRows.length + " to sort" : "Empty", nText: s.nText, setN: set("nText"), addN: (e: any) => { e.preventDefault(); this.addNote(s.nText); this.setState({ nText: "" }); }, waiting, noWait: !waiting.length, waitCount: waiting.length ? String(waiting.length) : "",
      isStat, stats, noHitText: q ? "Nothing matches that." : "No tasks here.", spans: seg(["Today", "Week", "By status"], "span", { more: "" }), find: s.find, setFind: set("find"), groups, noHits: !groups.length, showList: !phone || !s.showTask, showSheet: !!c && (!phone || s.showTask), backToList: () => this.setState({ showTask: false }),
      modal: !!s.open && !!c, close: this.shut,
      adding: s.adding, startAdd: () => this.startAdd(""), addRemK: () => this.startAdd("Reminder"), addTaskK: () => this.startAdd("Task"), addNoteK: () => this.startAdd("Note"), dash: (total ? (done / total) * 100 : 100).toFixed(1) + " 100", frac: `${done}/${total}`, flame: streak.now + "d", stopAdd: () => this.setState({ adding: false, fromNote: "" }),
      deckH: phone ? "446px" : "544px", boxH: phone ? "max-height: 440px" : "height: 440px", panelS: phone ? "max-height: 400px" : "height: 400px", sgB: phone ? "flex: 1 1 auto; min-width: 0; padding: 0 2px; font-size: 13px" : "padding: 0 14px", sgW: phone ? "width: 100%; box-sizing: border-box" : "", dockB: phone ? "86px" : "18px", dockG: phone ? "10px" : "16px", dockP: phone ? "11px" : "16px", paneH: phone ? "auto" : "max(600px, calc(100vh - 136px))", behind: !!(s.open || s.adding),
      TAG, seg, mini, won, row, who, ini, L
    };
    if (c && (s.open || tab === "Tasks")) Object.assign(out, this.sheetVals(c, out));
    if (tab === "Projects") Object.assign(out, this.projectVals(out));
    if (tab === "Team") Object.assign(out, this.teamVals(out));
    if (s.adding) Object.assign(out, this.addVals(out));
    return out;
  }

  /* ---------- one task ---------- */
  sheetVals(c: Task, o: any) {
    const s = this.state, { data, today } = s as { data: Snapshot; today: string }, L = this.L, closing = s.closing === c.id, rep = !!c.every && !c.ended, asked = c.every === "asneeded", set = (k: string) => (e: any) => this.setState({ [k]: e.target.value });
    const p = s.draft ? M.readUpdate(s.draft, today) : null, reads = !p ? "" : p.kind === "done" && rep ? "Logs this run" : p.kind === "date" && !M.isHeld(c) && c.due && p.d! >= c.due ? `Saved as a note. It is still due ${L(c.due)}. Type "due" to move it.` : p.text;
    const act = data.people.filter((x) => x.active || c.people.includes(x.id)).map((x) => ({ v: x.id, l: x.name })), derived = workTypeLabel(effectiveWorkType({ ...c.row, work_type: null }, data.projects.find((x) => x.id === c.projectId)?.origin)), patch = (f: string) => (v: string) => this.do([Op.setTask(c, { [f]: v || null })]);
    const kind = c.row.work_type || effectiveWorkType(c.row, data.projects.find((x) => x.id === c.projectId)?.origin);
    const fields = !s.details ? [] : [
      { label: "Owner", type: "select", value: c.owner || "", options: [{ v: "", l: "Unassigned" }, ...act], set: (v: string) => this.do(Op.setPeople(c, [v, ...c.helpers.filter((x) => x !== v)].filter(Boolean), v ? `Handed to ${this.who(v)}.` : "Owner removed."), c.id) },
      { label: "Helping", type: "many", values: c.helpers, options: act.filter((x) => x.v !== c.owner), none: "Nobody", set: (v: string[]) => this.do(Op.setPeople(c, [c.owner, ...v].filter(Boolean) as string[])) },
      { label: rep ? "Next due" : "Due", type: "date", value: c.due || "", set: (v: string) => this.setDue(c, v) },
      { label: "Project", type: "select", value: c.projectId || "", options: this.projects().map((x) => ({ v: x.id, l: x.name })), set: patch("project_id") },
      { label: "For", type: "many", values: c.spocs, options: data.spocs.filter((x) => x.active || c.spocs.includes(x.id)).map((x) => ({ v: x.id, l: x.name })), none: "Nobody yet", set: (v: string[]) => this.do(Op.setSpocs(c, v)) },
      { label: "Repeats", type: "select", value: c.every || "", options: M.EVERY, set: (v: string) => this.do(Op.setEvery(c, v, today)) },
      { label: "Priority", type: "select", value: c.row.priority || "med", options: PRIO, set: patch("priority") },
      { label: "Kind of work", type: "select", value: c.row.work_type || "", options: [{ v: "", l: `Worked out: ${derived}` }, ...WORK_TYPES.map((x) => ({ v: x.value, l: x.label }))], set: patch("work_type") },
      { label: "Effort", type: "select", value: c.row.effort_mode || "", options: [{ v: "", l: "Not set" }, ...EFFORT_MODES.map((x) => ({ v: x.value, l: x.label }))], set: patch("effort_mode") },
      kind === "automation" && { label: "Hours saved a month", type: "text", num: true, value: c.row.hours_saved ?? "", set: (v: string) => this.do([Op.setTask(c, { hours_saved: v === "" || isNaN(+v) ? null : +v })]) },
      data.categories.length > 0 && { label: "Category", type: "select", value: c.row.category_id || "", options: [{ v: "", l: "None" }, ...data.categories.map((x) => ({ v: x.id, l: x.name }))], set: patch("category_id") },
      { label: "Asked for on", type: "date", max: today, value: istDate(c.row.created_at) || "", set: (v: string) => v && this.do([Op.setTask(c, { created_at: M.stamp(v, today) }), Op.entry(c.id, `Asked-for date set to ${L(v)}.`)]) },
      (c.st === "review" || c.st === "done") && !rep && { label: "Delivered on", type: "date", max: today, value: c.given || "", set: (v: string) => v && this.do([Op.setTask(c, { delivered_at: M.stamp(v, today), ...(c.st === "done" && (istDate(c.row.completed_at) === c.given || v > (istDate(c.row.completed_at) || "")) ? { completed_at: M.stamp(v, today) } : {}) }), Op.entry(c.id, `Delivered date set to ${L(v)}.`)]) }
    ].filter(Boolean);
    /* past deliveries */
    const pa = s.past && s.past.id === c.id ? (s.past as M.PastForm) : null, setP = (x: any) => this.setState({ past: { ...pa, ...x } }), PR = pa && !asked ? M.periods(c, pa, today) : [], res = (d: string, dn: string): [string, string] => (!dn ? ["", C.sub] : dn > d ? ["Late", C.amb] : ["On time", C.teal]);
    const pRows = !pa ? [] : asked
      ? pa.add.map((r, i) => { const up = (k: string) => (e: any) => setP({ add: pa.add.map((x, n) => (n === i ? { ...x, [k]: e.target.value } : x)) }), [rs, rc] = res(r.due || r.done, r.done); return { id: i, cls: "pn", tickable: false, asked: true, due: r.due, setDue: up("due"), done: r.done, setDone: up("done"), began: r.began, setBegan: up("began"), res: rs, rc, off: false, fade: "", label: "run " + (i + 1) }; })
      : PR.map((r) => { const up = (x: any) => setP({ rows: { ...pa.rows, [r.d]: { on: r.on, done: r.done, began: r.began, ...x } } }), [rs, rc] = r.on ? res(r.d, r.done) : ["Skipped", C.sub]; return { id: r.d, cls: "pk", tickable: true, asked: false, on: r.on, tick: () => up({ on: !r.on }), ring: r.on ? FULL : "", when: L(r.d), done: r.done, setDone: (e: any) => up({ done: e.target.value }), began: r.began, setBegan: (e: any) => up({ began: e.target.value }), off: !r.on, fade: r.on ? "" : "opacity: 0.5", res: rs, rc, label: L(r.d) }; });
    const picked = !pa ? [] : asked ? pa.add.filter((r) => r.done && r.done <= today).map((r) => ({ d: r.due || r.done, done: r.done, began: r.began })) : PR.filter((r) => r.on && r.done && r.done <= today), pn = picked.length, one = asked ? "run" : "delivery", many = asked ? "runs" : "deliveries";
    const real = c.runs.filter((r) => r.state === "on" || r.state === "late"), rs = real.find((r) => r.id === s.runSel), nShow = s.allRuns ? c.runs.length : 21;
    const log = [...c.log].reverse().map((e) => ({ e, text: M.entryText(e, today) })).filter((x) => x.text), ups = log.filter((x) => x.e.kind !== "system").length;
    const doneOn = s.iDone || today, impactForm = closing;
    const cur = {
      id: c.id, title: c.title, meta: [this.who(c.owner) + (c.helpers.length ? " with " + c.helpers.map((x) => this.who(x)).join(", ") : ""), this.project(c.projectId), c.ended ? "Stopped repeating" : c.st === "done" ? "Delivered " + L(c.given || istDate(c.row.completed_at)) : c.st === "dropped" ? "Dropped" : c.every ? M.everyRow(c.every) + (c.due ? `, next ${c.due === today ? "today" : L(c.due)}` : "") : c.due ? `Due ${c.due === today ? "today" : L(c.due)}` : "No due date", c.spocs.length ? "For " + c.spocs.map((x) => this.spoc(x)).join(", ") : "", c.row.priority === "high" ? "High priority" : ""].filter(Boolean).join("  ·  "),
      saveTitle: (v: string) => { if (v.trim() && v.trim() !== c.title) this.do([Op.setTask(c, { title: v.trim() })]); }, problem: c.problem, saveProblem: (v: string) => { if (v !== c.problem) this.do([Op.setTask(c, { description: v }), ...(c.story && !c.story.insight ? [Op.update("impact_story", c.story.id, { insight: v })] : [])]); },
      links: c.links.map((k) => ({ id: k.id, l: k.title || k.url, url: /^https?:/.test(k.url) ? k.url : "https://" + k.url, drop: () => this.do([Op.remove("link", k.id)]) })),
      log: log.map(({ e, text }) => { const tg = e.kind === "decision" ? ["Decision", C.teal] : e.kind === "status" ? o.TAG[String(e.status_to || "").toLowerCase()] : null; return { id: e.id, when: L(istDate(e.occurred_at)), text, who: e.reason ? "Because: " + e.reason : e.person_id ? this.who(e.person_id) : "", tag: tg ? tg[0] : "", tagColor: tg ? tg[1] : C.sub }; }),
      started: L(istDate(c.row.created_at)), latest: ups ? plural(ups, "update") : "No updates yet", hasRuns: !!c.every,
      runs: c.runs.slice(-nShow).map((r) => ({ id: r.id, d: M.isDaily(c.every) ? String(+r.d.slice(8)) : L(r.d), label: `${L(r.d)}, ${{ on: "on time", late: "late", missed: "not logged, click to log it", due: "due, click to log it" }[r.state]}`, look: { on: "background: rgba(220,232,239,0.13); color: #dce8ef", late: "background: rgba(233,195,138,0.24); color: #e9c38a", missed: "box-shadow: inset 0 0 0 1px rgba(255,140,143,0.6); background: transparent; color: #ff8c8f", due: "box-shadow: inset 0 0 0 1.5px #dce8ef; background: transparent; color: #e9ecef" }[r.state], pick: () => (r.state === "due" ? this.run(c) : r.state === "missed" ? this.setState({ past: { ...M.pastForm(c, today, r.d), to: r.d }, ask: null, closing: "" }) : this.setState({ runSel: s.runSel === r.id ? "" : r.id })) })),
      runNote: real.length ? `${real.filter((r) => r.state === "on").length} of ${real.length} on time` : "No runs logged yet", ...this.sheetStage(c),
      impact: closing ? "" : c.impact, noImpact: !closing && !c.impact, wait: c.check ? "Written if it worked." : c.askOn ? `You asked to be reminded on ${L(c.askOn)}.` : rep ? "Write it once the runs have changed something." : c.st === "dropped" ? "Nothing to write, it was dropped." : c.st === "review" ? `Written once ${c.mine ? "you approve" : c.rv + " approves"}.` : c.st === "done" ? "Not written yet." : "Written when the task is done.", canWrite: !closing && (!!c.impact || !!c.every), write: () => this.write(c), writeLabel: c.impact ? "Edit" : "Write the impact",
      hasDelta: !closing && !!c.from && !!c.to, dFrom: c.from, dTo: c.to, deltaOne: !closing && !c.from !== !c.to ? c.from || c.to : "", afterDot: c.impact ? "background: #9dd3c8" : "box-shadow: inset 0 0 0 2px #7f8992", afterLine: c.impact ? "#9dd3c8" : "rgba(255,255,255,0.12)", canDone: !closing && !(s.ask && s.ask.id === c.id) && ["new", "active"].includes(c.st) && !(c.cleared && c.every), doneLabel: rep ? (M.isDaily(c.every) ? "Log today’s run" : "Log this run") : "Mark done"
    };
    return {
      cur, reads, fields, closing: impactForm, details: s.details, detLabel: s.details ? "Hide details" : "Details", toggleDet: () => this.setState({ details: !s.details }), draft: s.draft, setDraft: set("draft"), send: (e: any) => { e.preventDefault(); if (s.draft.trim()) this.log(c, s.draft.trim()); }, markDone: () => this.stage(c, "done"),
      iText: s.iText, setI: set("iText"), iFrom: s.iFrom, setF: set("iFrom"), iTo: s.iTo, setT: set("iTo"), iDone: doneOn, setID: set("iDone"), askDone: c.st !== "done" && !c.every,
      save: (e: any) => { e.preventDefault(); const text = s.iText.trim(); if (!text) return; const x = { text, from: s.iFrom.trim(), to: s.iTo.trim(), on: doneOn }; this.do(c.every ? [...Op.impact(c, x), Op.entry(c.id, "Impact written.")] : c.st === "done" && !c.check && c.story ? Op.impact(c, x) : Op.finish(c, { ...x, askOn: null }, today), c.id); this.setState({ closing: "", ask: null, iText: "", iFrom: "", iTo: "", iDone: "", ...(c.every || c.st === "done" ? {} : { open: "" }) }); },
      canLater: !c.every && !c.impact, later: () => this.later(c), laterText: `Too early, ask me on ${L(addDaysISO(today, 14))}`, notYet: () => this.setState({ closing: "" }),
      link: s.link, setLink: set("link"), addLink: (e: any) => { e.preventDefault(); const url = s.link.trim(); if (!url) return; this.do([Op.insert("link", { task_id: c.id, project_id: null, url: /^https?:/.test(url) ? url : "https://" + url, title: url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 32), type: "Link", description: "" })]); this.setState({ link: "" }); },
      stepText: s.stepText, setStep: set("stepText"), addStep: (e: any) => { e.preventDefault(); const text = s.stepText.trim(); if (text) { this.do([Op.setTask(c, { checklist: [...c.steps, { text, done: false }] })]); this.setState({ stepText: "" }); } },
      remove: () => { if (!window.confirm(`Delete "${c.title}" and its history? This cannot be undone. To keep the history, use Dropped instead.`)) return; this.setState({ open: "", sel: "", details: false, showTask: false }); this.do([Op.remove("task", c.id)]); },
      hasPast: !!pa, canPast: !!c.every && !pa && c.st !== "dropped", pastLabel: asked ? "Log past runs" : "Log past deliveries", pastOpen: () => this.setState({ past: M.pastForm(c, today), details: false, ask: null, closing: "", runSel: "" }), pRows,
      past: pa ? { title: asked ? "Log past runs" : "Log past deliveries", sub: asked ? "Add each time it was asked for and done." : PR.length ? `${plural(PR.length, "period")} not logged yet. Untick any that did not happen.` : "Nothing left to log between these dates.", dates: !asked, asked, from: pa.from, to: pa.to, setFrom: (e: any) => setP({ from: e.target.value }), setTo: (e: any) => setP({ to: e.target.value }), any: pRows.length > 0, dueHead: asked ? "Asked for, or due" : "Due", addRow: () => setP({ add: [...pa.add, { due: "", done: "", began: "" }] }), end: pa.end, endRing: pa.end ? FULL : "", setEnd: () => setP({ end: !pa.end }), btn: pn ? `Log ${pn} ${pn === 1 ? one : many}${pa.end ? " and stop repeating" : ""}` : pa.end ? "Stop repeating" : "Log " + many, none: !pn && !pa.end, save: (e: any) => { e.preventDefault(); this.do(Op.logRuns(c, picked, pa.end, today), c.id); this.setState({ past: null }); }, stop: () => this.setState({ past: null }) } : {},
      runPicked: !!rs, runText: rs ? `${L(rs.d)}, ${rs.state === "late" ? "late" : "on time"}${rs.done !== rs.d ? ", delivered " + L(rs.done) : ""}${rs.began ? ", started " + L(rs.began) : ""}` : "", runDrop: () => { this.setState({ runSel: "" }); this.do(Op.removeRun(c, rs!.id, L(rs!.d))); }, runShut: () => this.setState({ runSel: "" }), moreRuns: c.runs.length > 21 && !s.allRuns, moreRunsText: `Show ${c.runs.length - 21} earlier`, showRuns: () => this.setState({ allRuns: true })
    };
  }

  /* ---------- finished work of a person or a project ----------
     Newest first; a repeating task is one row with its runs. */
  doneVals(o: any, tasks: Task[], nOpen: number, key: string) {
    const L = this.L;
    const past = tasks
      .map((t) => {
        const runs = t.runs.filter((r) => r.done).sort((a, b) => (a.done < b.done ? -1 : 1));
        const on = runs.length ? runs[runs.length - 1].done : t.st === "done" ? t.given || istDate(t.row.completed_at) || "" : "";
        return { t, runs, on };
      })
      .filter((x) => x.on)
      .sort((a, b) => b.on.localeCompare(a.on));
    const shown = this.state.more === "done-" + key ? past : past.slice(0, 30);
    const done = shown.map(({ t, runs, on }) => {
      const late = t.due ? diffDaysISO(on, t.due) : 0;
      const nLate = runs.filter((r) => r.state === "late").length;
      const line = runs.length ? `${plural(runs.length, "run")}, ${nLate ? nLate + " late" : "all on time"}` : [!t.due ? "" : late > 0 ? plural(late, "day") + " late" : "On time", t.impact || "No impact written yet"].filter(Boolean).join(". ");
      return { ...o.row(t, false), ticks: false, plain: true, isDone: false, chip: t.check ? "Did it work?" : L(on), chipColor: t.check ? C.teal : C.sub, line, lineColor: C.sub };
    });
    // Whichever list is short takes only what it needs; two long ones share the box.
    const few = nOpen <= 3;
    return {
      done, hasDone: done.length > 0, nDone: String(past.length), moreDone: past.length > done.length ? `Show ${past.length - done.length} more` : "", showDone: () => this.setState({ more: "done-" + key }),
      openFlex: !done.length ? "1 1 auto" : few ? "0 0 auto" : "1 1 180px", doneFlex: few ? "1 1 180px" : past.length <= 2 ? "0 0 auto" : "1 1 180px"
    };
  }

  /* ---------- projects ---------- */
  projectVals(o: any) {
    const s = this.state, { data, today } = s as { data: Snapshot; today: string }, L = this.L, all = this.tasks, PS = this.projects(), idx = Math.min(s.proj, PS.length - 1), X = PS[idx];
    const ms = (id: string) => data.milestones.filter((m) => m.project_id === id).sort((a, b) => (a.date || "9").localeCompare(b.date || "9") || a.sort_order - b.sort_order), of = (id: string) => all.filter((t) => (t.projectId || "") === id);
    const col: any = { "Needs you": C.ink, Late: C.red, Waiting: C.amb, "On track": C.teal, Quiet: C.sub };
    const state = (T: Task[], m: Row[]) => (T.some((t) => t.slot === "vault") || m.some((x) => !x.done_at && x.date && x.date < today) ? "Late" : T.some((t) => t.slot === "today" && !t.cleared) ? "Needs you" : T.some((t) => ["waiting", "blocked"].includes(t.st) || (t.st === "review" && !t.mine)) ? "Waiting" : T.some(M.isOpen) ? "On track" : "Quiet");
    const projs = PS.map((x, i) => { const m = ms(x.id), n = m.filter((y) => y.done_at).length, nx = m.find((y) => !y.done_at), T = of(x.id), st = state(T, m); return { id: x.id || "adhoc", name: x.name, goal: x.objective || "No objective written yet.", state: st, sc: col[st], pct: m.length ? (n / m.length) * 100 + "%" : "0%", ms: m.length ? `${n} of ${m.length} milestones` : "No milestones", next: nx ? nx.name : m.length ? "Every milestone reached" : "", nextDate: nx ? L(nx.date) : "", open: T.filter(M.isOpen).length + " open", away: idx !== i, go: () => { if (!this.justDragged()) this.go(i); }, goLabel: "Open " + x.name }; });
    const T = of(X.id), names = new Map(all.map((t) => [t.id, t])), ids = new Set(T.map((t) => t.id)), E = data.entries.filter((e) => (e.task_id && ids.has(e.task_id)) || (X.id && e.project_id === X.id)).slice().reverse(), W = o.won(data.stories.filter((x) => (x.task_id ? ids.has(x.task_id) : (x.project_id || "") === X.id && X.id))), live = T.filter(M.isOpen), M0 = ms(X.id);
    const spoc = this.spoc(X.spoc_id);
    return {
      projs, P: { name: X.name, meta: [X.origin === "proactive" ? "Started by us" : X.origin === "requested" ? "Requested by the business" : "", spoc && "For " + spoc, X.target_date && "Target " + L(X.target_date)].filter(Boolean).join("  ·  ") || (X.id ? X.objective : "The default home for tasks without a project"), hasMs: M0.length > 0, ms: M0.map((m) => ({ id: m.id, name: m.name, date: m.date ? L(m.date) : "No date", label: (m.done_at ? "Reopen " : "Mark reached: ") + m.name, dot: m.done_at ? "background: #dce8ef" : "box-shadow: inset 0 0 0 2px #7f8992", line: m.done_at ? "#dce8ef" : "rgba(255,255,255,0.12)", color: m.done_at ? C.sub : !m.done_at && m.date && m.date < today ? C.red : C.ink, tick: () => this.do([Op.update("milestone", m.id, { done_at: m.done_at ? null : new Date().toISOString() })]) })),
        ...this.doneVals(o, T, live.length, X.id || "adhoc"), open: o.mini(live), noOpen: !live.length, nOpen: String(live.length || ""), won: W, noWon: !W.length, nWon: String(W.length || ""), nLog: "", log: E.filter((e) => e.kind !== "system" && M.entryText(e, today)).slice(0, 14).map((e) => { const t = names.get(e.task_id); return { id: e.id, when: L(istDate(e.occurred_at)), text: M.entryText(e, today), sub: t ? `${this.who(t.owner)}, ${t.title}` : "" }; }), dec: E.filter((e) => e.kind === "decision").slice(0, 12).map((e) => ({ id: e.id, date: L(istDate(e.occurred_at)), what: e.body, why: e.reason || "" })), hasDec: E.some((e) => e.kind === "decision") }
    };
  }

  /* ---------- team ---------- */
  team(): Row[] { return this.state.data.people.filter((p: Row) => p.active).sort((a: Row, b: Row) => +a.is_me - +b.is_me || a.name.localeCompare(b.name)); }
  teamVals(o: any) {
    const s = this.state, { data, today } = s as { data: Snapshot; today: string }, L = this.L, all = this.tasks, PP = this.team(), idx = Math.min(s.person, PP.length - 1), X = PP[idx], from = addDaysISO(today, -83), fin = this.finished(), f1 = (n: number | null) => (n === null ? "–" : n.toFixed(1));
    const st = PP.map((p) => M.personStats(fin, p.id, from)), of = (id: string) => all.filter((t) => t.people.includes(id));
    const pct = (z: any) => { const t = z.split ? z.split[0] + z.split[1] + z.split[2] : 0; return t > 0 ? Math.round((z.split[2] / t) * 100) + "%" : "–"; };
    const people = PP.map((p, i) => { const T = of(p.id), late = T.filter((t) => t.slot === "vault").length, z = st[i]; return { id: p.id, name: p.name, ini: o.ini(p.name), scope: p.scope || p.role || "", open: String(T.filter(M.isOpen).length), ot: z.ot === null ? "–" : z.ot + "%", tat: f1(z.tat), late: late ? late + " late" : "", stuck: pct(z), away: idx !== i, go: () => { if (!this.justDragged()) this.go(i); }, goLabel: "Open " + p.name }; });
    if (!X) return { people, M: { nums: [], flow: [], lates: [], open: [], won: [] } };
    const z = st[idx], T = of(X.id), live = T.filter(M.isOpen), ids = new Set(T.map((t) => t.id)), mine = new Set(data.storyPeople.filter((x) => x.person_id === X.id).map((x) => x.story_id)), W = o.won(data.stories.filter((x) => mine.has(x.id) || (x.task_id && ids.has(x.task_id))));
    const usual = data.personSpocs.filter((x) => x.person_id === X.id).map((x) => this.spoc(x.spoc_id)).filter(Boolean), sp = z.split, sum = sp ? sp[0] + sp[1] + sp[2] : 0, dd = (n: number) => (n > 0 && n < 0.1 ? "under 0.1" : n.toFixed(1)) + " days";
    return {
      people, M: { name: X.name, spocs: usual.length ? "Works for " + usual.join(", ") : X.role || "", nums: [[String(z.n), "finished in 12 weeks"], [z.ot === null ? "–" : z.ot + "%", z.dated ? `on time, ${z.dated - z.lates.length} of ${z.dated} with a due date` : "on time, nothing had a due date"], [f1(z.tat), "days from asked to delivered"]].map(([v, l]) => ({ id: l, v, l })), ...this.doneVals(o, T, live.length, X.id), open: o.mini(live), noOpen: !live.length, nOpen: String(live.length || ""), won: W, noWon: !W.length, nWon: String(W.length || ""),
        tatText: z.splitN ? "From " + plural(z.splitN, "task") : "", hasFlow: sum > 0, flow: sp ? [["Before it is started", sp[0], "#7f8992"], ["Being worked on", sp[1], "#c9dae4"], ["Waiting or blocked", sp[2], "#e9c38a"]].map(([l, n, col]: any) => ({ id: l, l, n: String(Math.max(n, 0.001)), c: col, d: dd(n) })) : [], flowLabel: sp ? `${dd(sp[0])} before it is started, ${dd(sp[1])} being worked on, ${dd(sp[2])} waiting or blocked` : "", rev: z.review ? dd(z.review) : "",
        flowText: !sum ? "This fills in as tasks move between stages. Nothing finished here has its stages logged yet." : sp![2] >= sp![1] && sp![2] >= sp![0] ? "Most of the time goes in waiting on others." : sp![0] > sp![1] ? "Most of the time passes before work starts." : sp![2] / sum > 0.25 ? `${pct(z)} of the time goes in waiting on others.` : "Most of the time is real work.",
        noDue: z.nodue ? `${z.nodue} more had no due date, so on time does not count ${z.nodue === 1 ? "it" : "them"}.` : z.dated ? "Everything finished had a due date." : "", lateHead: z.lates.length ? `Late: ${z.lates.length} of ${z.dated}` : "Nothing late in 12 weeks", lates: z.lates.map((f, i) => ({ id: f.id + i, t: f.title, why: [f.split && f.split[2] >= 1 ? `Waited ${plural(Math.round(f.split[2]), "day")} on others` : "", L(f.on)].filter(Boolean).join(", "), d: plural(f.late, "day") })) }
    };
  }

  /* ---------- the add form ---------- */
  addVals(o: any) {
    const s = this.state, { data, today } = s as { data: Snapshot; today: string }, L = this.L, a = s.a as any, setA = (k: string) => (v: any) => this.setState({ a: { ...a, [k]: v } }), raw = s.aTitle as string;
    const pre = raw.match(/^\s*([A-Za-z]+)(?: [A-Za-z]+)?\s*:\s*/), typed = pre ? data.people.find((p) => p.active && (p.name.toLowerCase() === pre[0].replace(/\s*:\s*$/, "").trim().toLowerCase() || p.name.split(" ")[0].toLowerCase() === pre[1].toLowerCase() || (p.is_me && /^me$/i.test(pre[1])))) : null;
    const owner = a.owner ?? typed?.id ?? this.me?.id ?? "", usual = data.personSpocs.find((x) => x.person_id === owner)?.spoc_id || "", spoc = a.spoc ?? usual, tag = raw.match(/#(\w+)/), cat = tag ? data.categories.find((x) => x.name.toLowerCase().startsWith(tag[1].toLowerCase()))?.id : "", pr = raw.match(/!(high|med|low)\b/i), prio = a.prio ?? (pr ? pr[1].toLowerCase() : "med");
    const due = a.due ?? M.readDate(raw, today), stage = a.stage || "new", title = M.dropDate((typed ? raw.slice(pre![0].length) : raw).replace(/#(\w+)/, cat ? "" : "$&").replace(/!(high|med|low)\b/i, "")).replace(/\s+/g, " ").trim(), kind = s.kind;
    const F = [
      { label: "Who does it", type: "select", value: owner, options: data.people.filter((p) => p.active).map((p) => ({ v: p.id, l: p.name })), set: setA("owner") }, { label: "Due", type: "date", value: due, set: setA("due") },
      { label: "For", type: "select", value: spoc, options: [{ v: "", l: "Nobody yet" }, ...data.spocs.filter((x) => x.active).map((x) => ({ v: x.id, l: x.name }))], set: setA("spoc") }, { label: "Project", type: "select", value: a.project || "", options: this.projects().map((x) => ({ v: x.id, l: x.name })), set: setA("project") },
      { label: "Repeats", type: "select", value: a.every || "", options: M.EVERY, set: setA("every") }, { label: "Priority", type: "select", value: prio, options: PRIO, set: setA("prio") },
      { label: "Where is it now?", type: "select", value: stage, options: (["new", "active", "review", "done"] as Stage[]).map((k) => ({ v: k, l: SL[k] })), set: setA("stage") }, { label: "Asked for on, if earlier", type: "date", max: today, value: a.asked || "", set: setA("asked") },
      stage === "review" && { label: "Who has it for review?", type: "text", value: a.rv ?? "You", set: setA("rv") }, (stage === "review" || stage === "done") && { label: stage === "done" ? "Done on" : "Delivered on", type: "date", max: today, value: a.gave || today, set: setA("gave") }
    ].filter(Boolean);
    const close = { adding: false, fromNote: "", aTitle: "", aProblem: "", a: {} };
    return {
      kinds: ["Task", "Reminder", "Note"].map((v) => ({ id: v, label: v, on: kind === v, look: kind === v ? ON : "color: #aeb5bc", pick: () => this.setState({ kind: v }) })), aTask: kind === "Task", aFields: F, today,
      aAsk: ({ Task: "What needs doing?", Reminder: "What should I remind you about, and when?", Note: "What is on your mind?" } as any)[kind], aHint: ({ Task: "Jyoti: fix GRN report by Tue", Reminder: "Ask Vinay for the metrics format on Mon", Note: "One page for all daily mails" } as any)[kind], aBtn: ({ Task: "Add task", Reminder: "Set reminder", Note: "Keep in inbox" } as any)[kind], aTitle: raw, setA: (e: any) => this.setState({ aTitle: e.target.value }), aProblem: s.aProblem, setAP: (e: any) => this.setState({ aProblem: e.target.value }), aMore: s.aMore, aMoreLabel: s.aMore ? "Fewer options" : "Project, repeat, stage, past dates", toggleMore: () => this.setState({ aMore: !s.aMore }),
      aRead: kind === "Task" ? [this.who(owner), due ? "due " + L(due) : a.every ? "" : "no due date, so on time is not counted", spoc ? "for " + this.spoc(spoc) : "", prio === "high" ? "high priority" : ""].filter(Boolean).join(", ") : kind === "Reminder" ? "Shows on " + (M.readDate(raw, today) ? L(M.readDate(raw, today)) : "your list today") : "Goes to your inbox, sort it later",
      create: (e: any) => {
        e.preventDefault();
        if (!raw.trim()) return;
        const drop = s.fromNote ? [Op.remove("capture", s.fromNote)] : [];
        if (kind !== "Task") { if (kind === "Note") { if (!s.fromNote) this.addNote(raw); } else { this.addRem(raw); this.do(drop); } return this.setState(close); }
        if (!title) return;
        const n = Op.addTask({ title, problem: s.aProblem.trim(), people: owner ? [owner] : [], projectId: a.project || "", spoc, due, every: a.every || "", prio, category: cat || "", stage, asked: a.asked || "", gave: a.gave || today, reviewer: a.rv ?? "You", fromNote: s.fromNote }, today, this.me);
        this.do(n.writes, n.id);
        const D = this.dayList(), i = stage === "done" ? 1 : D.findIndex((d) => due && d.has(due));
        this.setState({ ...close, sel: n.id, day: stage === "review" || stage === "done" ? 1 : i >= 0 ? i : D.length - 1 });
      }
    };
  }

  keys = (e: any) => {
    const s = this.state;
    if (e.key === "Escape" && (s.open || s.adding)) { e.preventDefault(); return this.shut(); }
    if (s.open || s.adding || !this.key() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); this.go(s[this.key()] + (e.key === "ArrowRight" ? 1 : -1)); }
  };

  toast() {
    if (!this.state.toast) return null;
    return (
      <div role="alert" className="cc-toast">
        <span>{this.state.toast}</span>
        <button type="button" className="c-gho" onClick={() => this.setState({ toast: "" })}>
          Close
        </button>
      </div>
    );
  }

  render() {
    const v = this.vals(), { tab } = this.props, s = this.state;
    if (this.props.onClose)
      return (
        <div ref={this.root} onKeyDown={this.keys} className="cc" style={{ minHeight: 0, padding: 0 }}>
          {s.adding && <AddSheet v={v} />}
          {this.toast()}
        </div>
      );
    return (
      <div ref={this.root} onKeyDown={this.keys} className="cc ap" style={{ paddingBottom: s.narrow ? 100 : 34 }}>
        {s.narrow ? <PhoneTopBar v={v} /> : <TopBar v={v} />}
        <main inert={v.behind}>
          {tab === "Cockpit" && <Cockpit v={v} />}
          {tab === "Tasks" && <Tasks v={v} />}
          {tab === "Inbox" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 24, width: "100%", maxWidth: 1240, margin: "0 auto" }}>
              <h1 className="c-h1">Reminders and inbox</h1>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 20 }}>
                <Reminders v={{ ...v, panelS: "" }} />
                <Notes v={{ ...v, panelS: "" }} />
              </div>
            </div>
          )}
          {tab === "Projects" && <Projects v={v} />}
          {tab === "Team" && <Team v={v} />}
          {tab === "Report" && <Report v={v} app={this} />}
          {tab === "Setup" && <Setup app={this} />}
        </main>
        {s.narrow && <PhoneTabs v={v} />}
        {v.modal && <TaskModal v={v} />}
        {s.adding && <AddSheet v={v} />}
        {this.toast()}
      </div>
    );
  }
}
export type AppApi = App;
