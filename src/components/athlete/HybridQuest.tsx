"use client";

// Athlete mode: the Hybrid Athlete Quest season (race block to 24 Jan 2027,
// then the post-race blocks). Seven tabs: Today, Protocols, Season map, Why
// it works, Guardrails, Fuel (food log against a daily target), Boss tests. Progress is one JSON row in `athlete_state`
// with an on-device copy in localStorage as a fallback (e.g. before
// supabase/migration-athlete.sql has been run). Kept separate from Life
// Mastery on purpose: Yash is trying both before deciding which to keep.

import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { loadAthleteState, saveAthleteState } from "@/app/actions/athlete";
import {
  DOW, EMPTY, FOODS, LEVELS, MEALS, MUST, addFood, fTarget, fTotals, fmtQ, servingWeight, setFood, verdict, POSTBLOCKS, POSTWEEK, RACE, RACEWEEK, SESS, START, TESTS, WEEKS,
  addD, badgesOf, bestOf, dayComplete, daysBetween, fmt, key, levelOf, mission, RW, runRule, stepsFor, strip, xpOf,
  type DayLog, type Food, type Mod, type QuestState, type Step, type Tag
} from "./questData";

const LS = "cc-athlete-quest-v1";
type TabId = "today" | "protocols" | "map" | "why" | "guardrails" | "fuel" | "bosses";
const TABS: [TabId, string][] = [
  ["today", "Today"], ["protocols", "Protocols"], ["map", "Season map"],
  ["why", "Why it works"], ["guardrails", "Guardrails"], ["fuel", "Fuel"], ["bosses", "Boss tests"]
];
const TAG_CHIP: Record<Tag, string> = {
  skill: "chip-accent", iso: "chip-teal", plyo: "chip-amber", lift: "chip-gray",
  run: "chip-accent", warm: "chip-gray", rec: "chip-teal"
};
const MOD_CLS: Record<Mod["tone"], string> = {
  ok: "border-[rgba(157,211,200,0.25)] bg-tealbg text-teal",
  amber: "border-[rgba(233,195,138,0.3)] bg-amberbg text-amber",
  red: "border-[rgba(255,140,143,0.35)] bg-redbg text-red"
};

function TagChip({ t }: { t: Tag }) {
  return <span className={`chip ${TAG_CHIP[t]} font-mono uppercase`}>{t}</span>;
}

function normalise(raw: any): QuestState {
  if (!raw || typeof raw !== "object") return { log: {}, tests: {}, food: {}, custom: [] };
  const obj = (v: any) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  return { log: obj(raw.log), tests: obj(raw.tests), food: obj(raw.food), custom: Array.isArray(raw.custom) ? raw.custom : [] };
}

function StepRow({ e, checkable, done, open, onToggle, onTick }: { e: Step; checkable: boolean; done?: boolean; open: boolean; onToggle: () => void; onTick?: () => void }) {
  return (
    <div className={`rounded-[16px] border transition ${done ? "border-[rgba(157,211,200,0.3)] bg-[rgba(157,211,200,0.06)]" : "border-[var(--glass-line)] bg-[rgba(255,255,255,0.02)]"}`}>
      <div className="flex items-center gap-3 px-3.5 py-3">
        {checkable ? (
          <button type="button" onClick={onTick} aria-pressed={!!done} aria-label={`Mark ${e.n} done`} className={`chk flex-none ${done ? "chk-on" : ""}`}>
            {done && (
              <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L20 7" /></svg>
            )}
          </button>
        ) : (
          <TagChip t={e.t} />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className={`text-[14.5px] font-medium ${done ? "text-ink2 line-through decoration-[rgba(255,255,255,0.25)]" : "text-ink"}`}>{e.n}</span>
          <span className="font-mono text-[11.5px] leading-snug text-ink3">{e.rx}</span>
        </div>
        <button type="button" onClick={onToggle} aria-expanded={open} className="pill flex-none">
          {open ? "Less" : "How"}
        </button>
      </div>
      {open && (
        <div className="grid gap-2 px-3.5 pb-3.5 text-[13.5px] leading-relaxed sm:pl-[52px]">
          {checkable && (
            <div className="grid gap-1 sm:grid-cols-[90px_1fr] sm:gap-3"><span className="eyebrow">Type</span><span><TagChip t={e.t} /></span></div>
          )}
          <div className="grid gap-1 sm:grid-cols-[90px_1fr] sm:gap-3"><span className="eyebrow text-teal">Feels like</span><span className="text-ink2">{e.feel}</span></div>
          <div className="grid gap-1 sm:grid-cols-[90px_1fr] sm:gap-3"><span className="eyebrow">Cues</span><span className="text-ink2">{e.cue}</span></div>
          <div className="grid gap-1 sm:grid-cols-[90px_1fr] sm:gap-3"><span className="eyebrow">Why</span><span className="text-ink2">{e.why}</span></div>
        </div>
      )}
    </div>
  );
}

function Lead({ children }: { children: React.ReactNode }) {
  return <p className="max-w-[70ch] text-[14px] leading-relaxed text-ink2">{children}</p>;
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`glass flex flex-col gap-3 rounded-[24px] p-5 ${className}`}>{children}</section>;
}

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[13.5px]">
        <thead>
          <tr>{head.map((h) => <th key={h} className="eyebrow border-b border-[var(--glass-line)] px-2.5 py-2 text-left">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => <td key={j} className={`border-b border-[var(--glass-line)] px-2.5 py-2 align-top ${j === 0 ? "whitespace-nowrap font-mono text-[12.5px] text-ink" : "text-ink2"}`}>{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function HybridQuest({ initialState }: { initialState: any | null }) {
  const [S, setS] = useState<QuestState>(() => normalise(initialState ?? EMPTY));
  const [mounted, setMounted] = useState(false);
  const [tab, setTab] = useState<TabId>("today");
  const [viewDate, setViewDate] = useState<Date>(() => strip(new Date()));
  const [openStep, setOpenStep] = useState<Record<string, boolean>>({});
  const [proto, setProto] = useState("UA");
  const [saveMsg, setSaveMsg] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  // Amount editor on the Fuel tab: which food, entered by weight ("w") or servings ("s").
  const [amt, setAmt] = useState<{ id: string; mode: "w" | "s"; v: string } | null>(null);
  const toastT = useRef<any>(null);
  const saveT = useRef<any>(null);
  const dirty = useRef(false);
  const unsaved = useRef(false); // a change here that the server doesn't have yet

  // First client render: today's date in local time, and fall back to the
  // on-device copy if the server had nothing (table missing or row empty).
  useEffect(() => {
    setViewDate(strip(new Date()));
    if (!initialState) {
      try {
        const raw = localStorage.getItem(LS);
        if (raw) setS(normalise(JSON.parse(raw)));
      } catch {}
    }
    setMounted(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!dirty.current) return;
    try { localStorage.setItem(LS, JSON.stringify(S)); } catch {}
    clearTimeout(saveT.current);
    saveT.current = setTimeout(() => {
      saveAthleteState(S)
        .then((ok) => { if (ok && latest.current === S) unsaved.current = false; return ok; })
        .then((ok) => setSaveMsg(ok ? "Saved" : "Couldn't reach the database, so progress is kept on this device for now"))
        .catch(() => setSaveMsg("Couldn't reach the database, so progress is kept on this device for now"));
    }, 700);
    return () => clearTimeout(saveT.current);
  }, [S]);

  // The phone widget writes to the same store, so pick up its changes when this tab is looked at again.
  const latest = useRef(S);
  latest.current = S;
  useEffect(() => {
    const fresh = () => {
      if (document.visibilityState !== "visible" || unsaved.current) return;
      const was = latest.current;
      loadAthleteState().then((d) => {
        if (d && !unsaved.current && latest.current === was) { dirty.current = false; setS(normalise(d)); }
      }).catch(() => {});
    };
    document.addEventListener("visibilitychange", fresh);
    window.addEventListener("focus", fresh);
    return () => { document.removeEventListener("visibilitychange", fresh); window.removeEventListener("focus", fresh); };
  }, []);

  const update = (fn: (s: QuestState) => QuestState) => {
    dirty.current = true;
    unsaved.current = true;
    setS((prev) => fn(prev));
  };
  const flash = (t: string, delay = 0) => {
    setTimeout(() => {
      setToast(t);
      clearTimeout(toastT.current);
      toastT.current = setTimeout(() => setToast(null), 1800);
    }, delay);
  };

  const today = strip(new Date());
  const xp = useMemo(() => xpOf(S), [S]);
  const li = levelOf(xp);
  const cur = LEVELS[li][0];
  const nxt = LEVELS[li + 1];
  const daysToRace = daysBetween(today, RACE);
  const todayCtx = mission(today);

  if (!mounted) {
    return <div className="mx-auto max-w-[1100px] px-1 py-10 text-ink3">Loading the season…</div>;
  }

  /* ---------- Today ---------- */
  const viewToday = () => {
    const k = key(viewDate);
    const ctx = mission(viewDate);
    const sess = SESS[ctx.sid];
    const steps = stepsFor(ctx, S.tests);
    const L: Partial<DayLog> = S.log[k] || {};
    const done = new Set<number>(L.sid === ctx.sid ? L.done || [] : []);
    const shin = L.shin || "";
    const mustDone = new Set<string>(L.must || []);
    const mods: Mod[] = ctx.mods.slice();
    if (runRule(ctx) && ctx.sid !== "RACE") mods.push({ tone: "ok", bold: "Run rule.", text: "Run-walk " + RW(viewDate) + " from minute 1. Shin stiffness up to 3/10: keep going. Above 3/10: walk 2 min, then run again. Note the minute it started." });
    if (shin === "a") mods.unshift({ tone: "amber", bold: "Amber shin.", text: "No plyos today. Cut the long run by 20–30%, or swap today's run for a 20 min bike or walk. Keep the soleus and tibialis work." });
    if (shin === "r") mods.unshift({ tone: "red", bold: "Red shin. Stop running and jumping and see a sports doctor or physio.", text: "Upper-body sessions are fine if they're pain-free." });
    const ws = addD(viewDate, -((viewDate.getDay() + 6) % 7));
    const pct = Math.round((done.size / steps.length) * 100);
    const isToday = k === key(today);

    const tick = (i: number) => {
      const n = steps.length;
      const before = levelOf(xpOf(S));
      let L2: DayLog = S.log[k] && S.log[k].sid === ctx.sid ? { ...S.log[k] } : { sid: ctx.sid, done: [], shin: S.log[k]?.shin || "", must: S.log[k]?.must || [] };
      const set = new Set(L2.done);
      const adding = !set.has(i);
      if (adding) set.add(i); else set.delete(i);
      L2 = { ...L2, total: n, done: Array.from(set).sort((a, b) => a - b) };
      const next: QuestState = { ...S, log: { ...S.log, [k]: L2 } };
      update(() => next);
      if (!adding) flash("Unticked");
      else if (L2.done.length === n) flash("Session complete · +60 XP");
      else flash("+10 XP");
      const after = levelOf(xpOf(next));
      if (after > before) flash("Level up · " + LEVELS[after][1], 1900);
    };
    const toggleMust = (id: string) => {
      const before = levelOf(xpOf(S));
      const prev: DayLog = S.log[k] || { sid: ctx.sid, done: [] };
      const m = new Set(prev.must || []);
      const adding = !m.has(id);
      if (adding) m.add(id); else m.delete(id);
      const next: QuestState = { ...S, log: { ...S.log, [k]: { ...prev, must: Array.from(m) } } };
      update(() => next);
      flash(!adding ? "Unticked" : m.size === MUST.length ? "All must-dos done · +30 XP" : "+5 XP");
      const after = levelOf(xpOf(next));
      if (after > before) flash("Level up · " + LEVELS[after][1], 1900);
    };
    const setShin = (v: "g" | "a" | "r") => {
      update((s) => {
        const prev: DayLog = s.log[k] || { sid: ctx.sid, done: [] };
        return { ...s, log: { ...s.log, [k]: { ...prev, shin: prev.shin === v ? "" : v } } };
      });
    };

    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-sm" aria-label="Previous day" onClick={() => setViewDate(addD(viewDate, -1))}>◀</button>
          <span className="min-w-[180px] flex-1 text-[20px] font-light text-ink">
            {fmt(viewDate)}
            {isToday && <span className="ml-2 font-mono text-[12px] text-ink3">today</span>}
          </span>
          <button type="button" className="btn btn-sm" aria-label="Next day" onClick={() => setViewDate(addD(viewDate, 1))}>▶</button>
          {!isToday && <button type="button" className="btn btn-sm" onClick={() => setViewDate(today)}>Today</button>}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: 7 }, (_, i) => {
            const d = addD(ws, i);
            const kk = key(d);
            const m = mission(d);
            const LL = S.log[kk];
            const st = dayComplete(S, kk) ? "done" : LL && (LL.done || []).length ? "part" : "";
            const sel = kk === k;
            return (
              <button
                key={kk}
                type="button"
                onClick={() => setViewDate(d)}
                className={`col-card flex min-w-0 flex-col items-center gap-1 rounded-[14px] border px-1 py-2 ${sel ? "border-[rgba(220,232,239,0.55)] bg-[rgba(220,232,239,0.08)]" : "border-[var(--glass-line)] bg-[rgba(255,255,255,0.02)]"}`}
              >
                <span className="eyebrow">{DOW[i]}</span>
                <span className="max-w-full truncate font-mono text-[10px] text-ink3">{SESS[m.sid].name}</span>
                <span className={`h-2 w-2 rounded-full ${st === "done" ? "bg-teal" : st === "part" ? "bg-amber" : "bg-[rgba(255,255,255,0.12)]"}`} />
              </button>
            );
          })}
        </div>

        <Card className="gap-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="eyebrow">{ctx.label}</span>
              <h2 className="text-[30px] font-light leading-tight text-ink">{sess.name}</h2>
              <p className="text-[14px] text-ink2">{sess.sub}</p>
            </div>
            <span className="rounded-full border border-[rgba(220,232,239,0.35)] px-3.5 py-2 font-mono text-[13px] text-accent">
              {done.size}/{steps.length} · {pct}%
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Shin status">
            <span className="eyebrow mr-1">Shin</span>
            <button type="button" aria-pressed={shin === "g"} onClick={() => setShin("g")} className={`pill ${shin === "g" ? "!border-[var(--teal)] !bg-tealbg !text-teal" : ""}`}>Green 0–2</button>
            <button type="button" aria-pressed={shin === "a"} onClick={() => setShin("a")} className={`pill ${shin === "a" ? "!border-[var(--amber)] !bg-amberbg !text-amber" : ""}`}>Amber 3–4</button>
            <button type="button" aria-pressed={shin === "r"} onClick={() => setShin("r")} className={`pill ${shin === "r" ? "!border-[var(--red)] !bg-redbg !text-red" : ""}`}>Red 5+ / bone spot</button>
          </div>

          {mods.length > 0 && (
            <div className="flex flex-col gap-1.5">
              {mods.map((m, i) => (
                <div key={i} className={`rounded-[14px] border px-3.5 py-2.5 text-[13.5px] ${MOD_CLS[m.tone]}`}>
                  <b className="font-semibold">{m.bold}</b> {m.text}
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-2">
            {steps.map((e, i) => {
              const oid = "q" + e.id + i;
              return (
                <StepRow key={oid} e={e} checkable done={done.has(i)} open={!!openStep[oid]} onToggle={() => setOpenStep({ ...openStep, [oid]: !openStep[oid] })} onTick={() => tick(i)} />
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[var(--glass-line2)] pt-3">
            <span className="font-mono text-[11px] text-ink3">{saveMsg || "Saves automatically"}</span>
            <span className="flex flex-wrap gap-1.5">
              <span className="chip chip-gray">+10 XP a step</span>
              <span className="chip chip-accent">+50 XP for the full session</span>
            </span>
          </div>
        </Card>

        <Card className="gap-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="eyebrow">Every day · rest day too</span>
              <h2 className="text-[24px] font-light leading-tight text-ink">Daily must-dos</h2>
              <p className="text-[14px] text-ink2">Small habits that fix the shin and grow muscle. +5 XP each, +25 XP for all of them.</p>
            </div>
            <span className="rounded-full border border-[rgba(220,232,239,0.35)] px-3.5 py-2 font-mono text-[13px] text-accent">
              {mustDone.size}/{MUST.length}
            </span>
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            {MUST.map(([id, name, rx]) => {
              const on = mustDone.has(id);
              return (
                <div key={id} className={`flex items-center gap-3 rounded-[16px] border px-3.5 py-3 transition ${on ? "border-[rgba(157,211,200,0.3)] bg-[rgba(157,211,200,0.06)]" : "border-[var(--glass-line)] bg-[rgba(255,255,255,0.02)]"}`}>
                  <button type="button" onClick={() => toggleMust(id)} aria-pressed={on} aria-label={`Mark ${name} done`} className={`chk flex-none ${on ? "chk-on" : ""}`}>
                    {on && (
                      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L20 7" /></svg>
                    )}
                  </button>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className={`text-[14.5px] font-medium ${on ? "text-ink2 line-through decoration-[rgba(255,255,255,0.25)]" : "text-ink"}`}>{name}</span>
                    <span className="font-mono text-[11.5px] leading-snug text-ink3">{rx}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <div className="flex flex-col gap-2.5">
          <span className="eyebrow">Trophy cabinet</span>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-2.5">
            {badgesOf(S).map((b) => (
              <div key={b.n} className={`flex items-center gap-3 rounded-[18px] border p-3 ${b.on ? "border-[rgba(220,232,239,0.4)] bg-[rgba(220,232,239,0.06)]" : "border-dashed border-[var(--glass-line2)] opacity-55"}`}>
                <span className={`flex h-10 w-10 flex-none items-center justify-center rounded-full font-mono text-[13px] font-semibold ${b.on ? "bg-accent text-onaccent" : "bg-[rgba(255,255,255,0.06)] text-ink3"}`}>{b.m}</span>
                <div className="flex flex-col">
                  <span className="text-[14px] font-medium text-ink">{b.n}</span>
                  <span className="text-[12.5px] text-ink3">{b.d}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  /* ---------- Protocols ---------- */
  const viewProtocols = () => {
    const order = ["UA", "UB", "UC", "LA", "TH", "LR", "RS", "LB", "RQ"];
    const s = SESS[proto];
    const steps = stepsFor({ sid: proto, plyo: proto === "LB" ? null : "B", run: proto === "LR" ? "6.5–14" : null }, S.tests);
    const when: Record<string, string> = { UA: "Mon now · Tue after the race", UB: "Wed", UC: "Fri", LA: "Tue now · Mon after the race", TH: "Thu until the race", LR: "Sun until the race", RS: "Sat now · Sun after the race", LB: "Thu after the race", RQ: "Sat after the race" };
    return (
      <div className="flex flex-col gap-5">
        <Lead>Every session, step by step. Tap <b className="text-ink">How</b> on any exercise to see how it should feel, the form cues, and why it's in your plan. RIR means reps in reserve: RIR 2 means stop with 2 good reps left.</Lead>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Sessions">
          {order.map((o) => (
            <button key={o} type="button" aria-pressed={o === proto} onClick={() => setProto(o)} className={`pill ${o === proto ? "pill-on" : ""}`}>{SESS[o].name}</button>
          ))}
        </div>
        <Card className="gap-4 p-6">
          <div className="flex flex-col gap-1">
            <span className="eyebrow">{when[proto]}</span>
            <h2 className="text-[30px] font-light leading-tight text-ink">{s.name}</h2>
            <p className="text-[14px] text-ink2">{s.sub}</p>
          </div>
          <div className="flex flex-col gap-2">
            {steps.map((e, i) => {
              const oid = "p" + e.id + i;
              return <StepRow key={oid} e={e} checkable={false} open={!!openStep[oid]} onToggle={() => setOpenStep({ ...openStep, [oid]: !openStep[oid] })} />;
            })}
          </div>
        </Card>
        <Card>
          <span className="eyebrow">Progression rule (double progression)</span>
          <p className="text-[14px] leading-relaxed text-ink2">Stay at one weight until every set reaches the top of the rep range at the target RIR. Then go up by the smallest jump you can and start again at the bottom of the range. When the 25 kg dumbbells get too light, lower in 3 s, add a 1 s pause, or do 1.5 reps.</p>
        </Card>
      </div>
    );
  };

  /* ---------- Season map ---------- */
  const viewMap = () => {
    const cw = today >= START ? Math.floor(daysBetween(START, today) / 7) : -1;
    return (
      <div className="flex flex-col gap-5">
        <Lead>Eight levels to the race, then three blocks that turn the engine into power and size. Each level shows what you'll do and what to expect.</Lead>
        <div className="flex flex-col gap-2.5">
          {WEEKS.map((w, i) => {
            const now = i === cw;
            return (
              <div key={w.n} className={`glass grid grid-cols-[56px_1fr] gap-4 rounded-[22px] p-4 ${now ? "!border-[rgba(220,232,239,0.5)]" : ""} ${i < cw ? "opacity-60" : ""}`}>
                <div className="flex flex-col items-center gap-0.5">
                  <span className="eyebrow">Level</span>
                  <span className="text-[34px] font-light leading-none text-accent">{w.n}</span>
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                  <span className="eyebrow">{w.from} – {w.to}{now ? " · you are here" : ""}</span>
                  <h3 className="text-[19px] font-medium text-ink">{w.title}</h3>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="chip chip-gray">Tue {w.tue} km</span>
                    <span className="chip chip-gray">Thu {w.thu} km</span>
                    <span className="chip chip-accent">Sun {w.race ? "RACE 21.1" : w.sun + " km"}</span>
                    <span className="chip chip-gray">Plyo {w.plyo === "none" ? "off" : w.plyo}</span>
                  </div>
                  <p className="text-[13.5px] text-ink2"><b className="font-medium text-ink">Do:</b> {w.focus}</p>
                  <p className="text-[13.5px] text-ink2"><b className="font-medium text-ink">Expect:</b> {w.expect}</p>
                </div>
              </div>
            );
          })}
          {POSTBLOCKS.map((b) => {
            const now = today >= b.from && (!b.to || today <= b.to);
            const code = b.id === "rec" ? "R" : b.id === "found" ? "B1" : b.id === "power" ? "B2" : "B3";
            return (
              <div key={b.id} className={`glass grid grid-cols-[56px_1fr] gap-4 rounded-[22px] border-l-2 !border-l-[var(--teal)] p-4 ${now ? "!border-[rgba(157,211,200,0.5)]" : ""}`}>
                <div className="flex flex-col items-center gap-0.5">
                  <span className="eyebrow">Block</span>
                  <span className="text-[28px] font-light leading-none text-teal">{code}</span>
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                  <span className="eyebrow">{b.range}</span>
                  <h3 className="text-[19px] font-medium text-ink">{b.name}</h3>
                  <p className="text-[13.5px] text-ink2"><b className="font-medium text-ink">Do:</b> {b.focus}</p>
                  <p className="text-[13.5px] text-ink2"><b className="font-medium text-ink">Expect:</b> {b.expect}</p>
                  <div><span className="chip chip-teal">Fuel: {b.fuel}</span></div>
                </div>
              </div>
            );
          })}
        </div>
        <Card>
          <span className="eyebrow">Weekly layout</span>
          <Table
            head={["Day", "Until the race", "After the race"]}
            rows={DOW.map((d, i) => [d, SESS[RACEWEEK[i]].name + (i === 2 || i === 4 ? " + badminton" : ""), SESS[POSTWEEK[i]].name + (i === 2 || i === 4 ? " + badminton" : "")])}
          />
        </Card>
      </div>
    );
  };

  /* ---------- Why it works ---------- */
  const viewWhy = () => (
    <div className="flex flex-col gap-5">
      <Lead>The science behind the plan, kept short. Read it once and come back when something feels odd.</Lead>
      <Card className="gap-4 p-6">
        <span className="eyebrow">Premise 1 · Validated, with limits</span>
        <h3 className="text-[22px] font-light text-ink">Isometrics build strength and tendons, not size</h3>
        <div className="grid gap-2.5 md:grid-cols-2">
          <div className="flex flex-col gap-2 rounded-[18px] bg-[rgba(255,255,255,0.03)] p-4">
            <span className="text-[15px] font-medium text-ink">Overcoming</span>
            <span className="chip chip-teal self-start">push or pull an immovable object</span>
            <p className="text-[13.5px] text-ink2">Near-maximal effort with very little fatigue. Gains are mostly limited to the joint angle you train (about ±15–20°), which makes them good for breaking through sticking points.</p>
            <p className="font-mono text-[11.5px] text-ink3">In your plan: pull into the bar, strap mid-thigh pull. 3 × 5 s, first in the session.</p>
          </div>
          <div className="flex flex-col gap-2 rounded-[18px] bg-[rgba(255,255,255,0.03)] p-4">
            <span className="text-[15px] font-medium text-ink">Yielding</span>
            <span className="chip chip-teal self-start">hold a load or position still</span>
            <p className="text-[13.5px] text-ink2">Long, heavy holds (70–90% effort, 30–45 s) make tendons stiffer and help bone tolerate load. Skill positions are themselves yielding holds.</p>
            <p className="font-mono text-[11.5px] text-ink3">In your plan: handstand line, flag and hollow holds, soleus holds, split-squat holds, Copenhagen planks.</p>
          </div>
        </div>
        <p className="text-[13.5px] text-ink2"><b className="font-medium text-ink">Where full-range lifting is non-negotiable:</b> building muscle (loading the stretched position grows more muscle than holds do), strength through the whole range, skills that move (flag negatives, press handstands), and anything elastic, like jumping and running.</p>
        <p className="font-mono text-[11.5px] text-ink3">Tendon changes take 8–12+ weeks. Isometrics reducing tendon pain is a bonus, but the research is mixed, so don't rely on it as a treatment.</p>
      </Card>
      <Card className="gap-4 p-6">
        <span className="eyebrow">Premise 2 · Validated, with a dose cap</span>
        <h3 className="text-[22px] font-light text-ink">Plyometrics turn tendons into springs</h3>
        <p className="text-[13.5px] text-ink2">The stretch-shortening cycle stores energy in your tendons on landing and gives it back as you push off. Training it shortens ground contact time and improves jump height and change of direction. In runners, a few months of plyos usually improves running economy by about 2–4%.</p>
        <Table
          head={["Intensity", "Examples", "Your rule"]}
          rows={[
            ["Low", "Pogos, ankle skips, snap-downs", "Warm-up and tendon prep"],
            ["Moderate", "Countermovement jumps, broad jumps, lateral hops", "30–55 a week until the race"],
            ["High", "Depth jumps, bounds, single-leg hops", "From the power block only, 30–60 a session"],
            ["Badminton singles", "Lunges, jump smashes, split-steps", "Counts as a high-intensity session on its own"]
          ]}
        />
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[13.5px] text-ink2">
          <li>One formal plyo block a week until the race, then two, 48–72 h apart, adding about 10–15% a week.</li>
          <li>Gym floor, rubber or grass only. Never on the cemented track.</li>
          <li>Never within 24 h of the long run. Put them on days that are already hard for your legs.</li>
        </ul>
      </Card>
      <div className="grid gap-3 md:grid-cols-2">
        {[
          ["Hard days hard, easy days easy", "Leg-heavy stress (Lower A, badminton, the long run) is grouped into high days. Thursday and Saturday stay genuinely easy. That way your CNS and shins get full recovery windows instead of being half-tired all week.", "Lift before you run. Easy running after lifting barely affects strength gains, but hard running before lifting does."],
          ["Why upper body 3× a week", "Muscle grows best when each muscle is trained 2–3 times a week, with 10–20 hard sets in total, mostly at 6–15 reps. Your old split hit chest and back once a week and used 4–5 rep isolation work, which is a lot of elbow stress for little extra growth.", ""],
          ["Why run-walk saves your shins", "Shin stress builds up with every continuous stride. A 1-minute walk taken before the muscle tires cuts that build-up and lets it recover, so you start at 2:1 and build to 4:1. It's how you go from 6 km to 21.1 km in 8 weeks, which is a faster build than the ideal ~10% a week.", ""],
          ["The 85 kg reality check", "Today you're about 59 kg of lean mass (73 kg at 19%). 85 kg at 12% means about 75 kg lean mass, so roughly +16 kg. Natural lifters gain about 0.25–0.5 kg of lean mass a month, which makes this a 3–5 year goal. The plan does it in stages: recomp now, a small cut in February, then a lean gain.", ""]
        ].map(([h, p, note]) => (
          <Card key={h}>
            <h3 className="text-[18px] font-light text-ink">{h}</h3>
            <p className="text-[13.5px] leading-relaxed text-ink2">{p}</p>
            {note && <p className="font-mono text-[11.5px] text-ink3">{note}</p>}
          </Card>
        ))}
      </div>
    </div>
  );

  /* ---------- Guardrails ---------- */
  const viewGuard = () => (
    <div className="flex flex-col gap-5">
      <Lead>Check these before you push through anything. Log your shin each day on the Today tab, and your mission adjusts.</Lead>
      <div className="grid gap-3 md:grid-cols-3">
        <div className="flex flex-col gap-2 rounded-[22px] border border-[rgba(157,211,200,0.25)] bg-tealbg p-5">
          <h3 className="text-[20px] font-light text-teal">Green</h3>
          <p className="text-[13.5px] text-ink2"><b className="font-medium text-ink">Shin 0–2/10</b>, spread along the muscle edge and gone by the next morning.</p>
          <p className="text-[13.5px] text-ink2">Train as planned.</p>
        </div>
        <div className="flex flex-col gap-2 rounded-[22px] border border-[rgba(233,195,138,0.3)] bg-amberbg p-5">
          <h3 className="text-[20px] font-light text-amber">Amber</h3>
          <p className="text-[13.5px] text-ink2"><b className="font-medium text-ink">Shin 3–4/10</b>, or still there the morning after a run.</p>
          <p className="text-[13.5px] text-ink2">No plyos that week. Cut the long run by 20–30%. Swap Tuesday's run for a 20 min bike or walk. Keep the soleus and tibialis work. Repeat the same week's distance instead of moving up.</p>
        </div>
        <div className="flex flex-col gap-2 rounded-[22px] border border-[rgba(255,140,143,0.35)] bg-redbg p-5">
          <h3 className="text-[20px] font-light text-red">Red</h3>
          <p className="text-[13.5px] text-ink2"><b className="font-medium text-ink">One spot on the bone</b> that hurts to press, pain when hopping on that leg, pain at rest or at night, or 5+/10.</p>
          <p className="text-[13.5px] text-ink2"><b className="font-medium text-ink">Stop running and jumping and see a sports doctor or physio.</b> This can be a bone stress injury.</p>
        </div>
      </div>
      <Card className="p-6">
        <span className="eyebrow">Shin burns while running (front-outer side)</span>
        <p className="text-[13.5px] text-ink2">This is the muscle that lifts your foot tiring out, not the bone. It builds during the run and is gone with rest, with no tenderness the next day.</p>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[13.5px] text-ink2">
          <li>Run-walk from minute 1: 2:1 now, 3:1 from 27 Dec, 4:1 from 10 Jan, and move up only if the burning starts later than the week before.</li>
          <li>Slow to 7:15–7:45 per km. Take quicker, shorter steps and keep your toes relaxed, with quiet landings.</li>
          <li>Loosen your laces over the top of the foot. Choose grass, park paths or tarmac over cement.</li>
          <li>Burning above 3/10: walk 2 min, then run again. If it returns within 1 min, walk the rest. Walking still counts.</li>
          <li>Do tibialis raises and the front-shin release every day (they're on your must-do list).</li>
          <li><b className="font-medium text-ink">See a sports physio</b> if it starts at the same minute for 2–3 weeks despite all this, or if you get numbness on top of the foot or your foot slaps.</li>
        </ul>
      </Card>
      <Card className="p-6">
        <span className="eyebrow">House rules</span>
        <ol className="flex flex-col gap-2">
          {[
            "Lift before you run in the same morning. Keep runs easy until the race.",
            "No heavy leg work or plyos within 48 h before the long run or the race.",
            "Handstand practice opens every upper session. No handstand pressing on dragon flag days.",
            "Dragon flag sessions are at least 72 h apart.",
            "If badminton runs more than 2 hours, or is a tournament, halve the next day's leg work.",
            "Every 4th week is a deload: 60% of your usual sets, the same weights.",
            "Stop a set when your form breaks, not when the timer ends. Hips piking, a sagging handstand line, or loud landings all mean the set is over.",
            "Nothing new on race day: no new shoes, food or pace.",
            "Right knee: stop sitting cross-legged for long periods. If it starts hurting on Bulgarian split squats, swap them for split-squat holds for 2 weeks.",
            "Basketball starts after the race: half-court, once a week, after 4 weeks of deceleration drills."
          ].map((r, i) => (
            <li key={i} className="grid grid-cols-[32px_1fr] gap-2 text-[13.5px] text-ink2">
              <span className="font-mono text-[13px] text-accent">{String(i + 1).padStart(2, "0")}</span>
              <span>{r}</span>
            </li>
          ))}
        </ol>
      </Card>
      <div className="grid gap-3 md:grid-cols-2">
        <Card>
          <span className="eyebrow">Fuel</span>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[13.5px] text-ink2">
            <li>Eat at maintenance until the race. Weigh yourself 3 mornings a week and keep the weekly average within ±0.5 kg.</li>
            <li>130–150 g protein a day, split across 4 meals.</li>
            <li>More carbs on long-run and badminton days. Have a banana and toast 60–90 min before the long run.</li>
            <li>Creatine monohydrate, 3–5 g a day.</li>
          </ul>
        </Card>
        <Card>
          <span className="eyebrow">Daily desk habits</span>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[13.5px] text-ink2">
            <li>Stand up every 45–60 min: 10 calf raises and a 30 s hip flexor stretch.</li>
            <li>Before bed: soleus wall hold 2 × 30 s, couch stretch 60 s each side.</li>
            <li>Sleep 7.5–8 h, up from 7. It's the cheapest recovery boost there is.</li>
            <li>Replace your Jogflows if they have more than about 500 km on them.</li>
          </ul>
        </Card>
      </div>
    </div>
  );

  /* ---------- Fuel ---------- */
  const DayNav = () => {
    const isToday = key(viewDate) === key(today);
    return (
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-sm" aria-label="Previous day" onClick={() => { setViewDate(addD(viewDate, -1)); setConfirmClear(false); }}>◀</button>
        <span className="min-w-[180px] flex-1 text-[20px] font-light text-ink">
          {fmt(viewDate)}
          {isToday && <span className="ml-2 font-mono text-[12px] text-ink3">today</span>}
        </span>
        <button type="button" className="btn btn-sm" aria-label="Next day" onClick={() => { setViewDate(addD(viewDate, 1)); setConfirmClear(false); }}>▶</button>
        {!isToday && <button type="button" className="btn btn-sm" onClick={() => { setViewDate(today); setConfirmClear(false); }}>Today</button>}
      </div>
    );
  };
  const viewFuel = () => {
    const k = key(viewDate);
    const day = (S.food || {})[k] || {};
    const t = fTotals(S, k);
    const T = fTarget(viewDate);
    const groups: [string, Food[]][] = FOODS.slice();
    if (S.custom && S.custom.length) groups.push(["My foods", S.custom]);
    const add = (id: string, d: number) => update((s) => addFood(s, k, id, d));
    const addMeal = (i: number) => {
      const [name, items] = MEALS[i];
      update((s) => Object.entries(items).reduce((acc, [id, q]) => addFood(acc, k, id, q), s));
      flash("Added · " + name.split(" · ")[0]);
    };
    const clearDay = () => {
      if (!confirmClear) { setConfirmClear(true); return; }
      update((s) => { const food = { ...(s.food || {}) }; delete food[k]; return { ...s, food }; });
      setConfirmClear(false);
      flash("Day cleared");
    };
    const mac = (label: string, v: number, tg: number, u: string) => (
      <div key={label} className="flex min-w-0 flex-col gap-1.5">
        <span className="eyebrow">{label}</span>
        <span className="font-mono text-[22px] leading-none text-ink">
          {Math.round(v)}<span className="text-[11px] text-ink3"> / {tg}{u}</span>
        </span>
        <div className="h-1.5 overflow-hidden rounded-full bg-[rgba(255,255,255,0.07)]">
          <div className={`h-full rounded-full ${v > tg * 1.1 ? "bg-amber" : "bg-accent"}`} style={{ width: Math.min(100, (v / tg) * 100) + "%" }} />
        </div>
      </div>
    );
    const hist = Array.from({ length: 7 }, (_, i) => {
      const d = addD(viewDate, i - 6);
      const kk = key(d);
      return { kk, dow: DOW[(d.getDay() + 6) % 7], kcal: fTotals(S, kk).kcal };
    });
    return (
      <div className="flex flex-col gap-5">
        <DayNav />
        <Card className="gap-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="eyebrow">{T.rest ? "Rest day target" : "Training day target"} · {SESS[mission(viewDate).sid].name}</span>
              <h2 className="text-[30px] font-light leading-tight text-ink">Fuel log</h2>
              <p className="text-[14px] text-ink2">Tap + for each serving, or tap the number to type an exact amount (e.g. 200 g of rice). Numbers are rough estimates, good enough to spot a pattern.</p>
            </div>
            <span className="rounded-full border border-[rgba(220,232,239,0.35)] px-3.5 py-2 font-mono text-[13px] text-accent">{Math.round(t.kcal)} kcal</span>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {mac("Calories", t.kcal, T.kcal, "")}
            {mac("Protein", t.p, T.p, " g")}
            {mac("Carbs", t.c, T.c, " g")}
            {mac("Fat", t.f, T.f, " g")}
          </div>
          <div className="rounded-[14px] border border-[var(--glass-line)] bg-[rgba(255,255,255,0.03)] px-3.5 py-2.5 text-[13.5px] text-ink2">{verdict(t, T)}</div>
          <div className="flex flex-col gap-2">
            <span className="eyebrow">Quick add a usual meal</span>
            <div className="flex flex-wrap gap-1.5">
              {MEALS.map((m, i) => (
                <button key={m[0]} type="button" className="pill" onClick={() => addMeal(i)}>+ {m[0]}</button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[var(--glass-line2)] pt-3">
            <span className="font-mono text-[11px] text-ink3">{saveMsg || "Saves automatically"} · +15 XP for logging a day</span>
            <button type="button" className="btn btn-sm" onClick={clearDay} onBlur={() => setConfirmClear(false)}>{confirmClear ? "Tap again to clear" : "Clear this day"}</button>
          </div>
        </Card>

        <Card>
          <span className="eyebrow">Last 7 days · calories</span>
          <div className="grid h-[96px] grid-cols-7 items-end gap-1.5">
            {hist.map((h) => (
              <div key={h.kk} title={`${h.kk}: ${Math.round(h.kcal)} kcal`} className="flex min-w-0 flex-col items-center justify-end gap-1">
                <span className="font-mono text-[10px] text-ink3">{h.kcal ? Math.round(h.kcal) : ""}</span>
                <span className={`block w-[70%] rounded-t-[4px] ${h.kcal ? "bg-accent" : "bg-[rgba(255,255,255,0.08)]"}`} style={{ height: Math.max(2, (h.kcal / 3200) * 60) + "px" }} />
                <span className="font-mono text-[10px] text-ink3">{h.dow}</span>
              </div>
            ))}
          </div>
        </Card>

        {groups.map(([g, foods]) => (
          <Card key={g} className="gap-1">
            <span className="eyebrow mb-1">{g}</span>
            {foods.map((f) => {
              const q = day[f[0]] || 0;
              const w = servingWeight(f);
              const open = amt?.id === f[0] ? amt : null;
              const n = open ? parseFloat(open.v) : NaN;
              const qNew = open && n >= 0 ? (open.mode === "w" && w ? n / w.g : n) : null;
              const openEditor = () =>
                setAmt(open ? null : { id: f[0], mode: w ? "w" : "s", v: q ? (w ? String(Math.round(q * w.g)) : fmtQ(q)) : "" });
              return (
                <div key={f[0]} className="flex flex-col border-b border-[var(--glass-line)] py-2.5 last:border-b-0">
                  <div className="flex items-center gap-3">
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className={`text-[14.5px] font-medium ${q ? "text-accent" : "text-ink"}`}>
                        {f[1]}
                        {q > 0 && w && <span className="ml-2 font-mono text-[11.5px] font-normal text-ink2">{Math.round(q * w.g)} {w.unit}</span>}
                      </span>
                      <span className="font-mono text-[11.5px] leading-snug text-ink3">
                        {f[2]}{w?.std ? ` (≈ ${w.g} ${w.unit})` : ""} · {f[3]} kcal · P {f[4]} · C {f[5]} · F {f[6]}
                      </span>
                    </div>
                    <div className="flex flex-none items-center gap-1">
                      <button type="button" className="btn btn-sm !w-[32px] !px-0 justify-center" aria-label={`Remove one serving of ${f[1]}`} onClick={() => add(f[0], -1)}>−</button>
                      <button
                        type="button"
                        onClick={openEditor}
                        title={w ? `Log an exact amount in ${w.unit} or servings` : "Log an exact number of servings, e.g. 0.5"}
                        aria-label={`Set amount of ${f[1]}`}
                        aria-expanded={!!open}
                        className={`min-w-[40px] rounded-[8px] border border-dashed px-1.5 py-1 text-center font-mono text-[14px] transition ${open ? "border-[rgba(220,232,239,0.45)] text-accent" : "border-[var(--glass-line2)] text-ink hover:border-[rgba(220,232,239,0.35)]"}`}
                      >
                        {fmtQ(q)}
                      </button>
                      <button type="button" className="btn btn-sm !w-[32px] !px-0 justify-center" aria-label={`Add one serving of ${f[1]}`} onClick={() => add(f[0], 1)}>+</button>
                    </div>
                  </div>
                  {open && (
                    <form
                      className="mt-2.5 flex flex-wrap items-center gap-2 rounded-[14px] border border-[var(--glass-line)] bg-[rgba(255,255,255,0.03)] px-3 py-2.5"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (qNew == null || !isFinite(qNew)) return;
                        update((st) => setFood(st, k, f[0], qNew));
                        setAmt(null);
                        flash(qNew ? "Logged · " + (open.mode === "w" && w ? `${n} ${w.unit}` : `${fmtQ(qNew)} serving${qNew === 1 ? "" : "s"}`) : "Removed");
                      }}
                    >
                      <input
                        autoFocus
                        className="field field-sm w-[96px]"
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        value={open.v}
                        onChange={(e) => setAmt({ ...open, v: e.target.value })}
                        onKeyDown={(e) => { if (e.key === "Escape") setAmt(null); }}
                        placeholder={open.mode === "w" && w ? `e.g. ${w.g * 2}` : "e.g. 1.5"}
                        aria-label={open.mode === "w" && w ? `Amount in ${w.unit}` : "Number of servings"}
                      />
                      {w ? (
                        <div className="inline-flex gap-0.5 rounded-full border border-[var(--glass-line)] bg-white/[0.03] p-[3px]" role="group" aria-label="Unit">
                          <button type="button" className={`seg !h-[28px] !px-3 text-[12.5px] ${open.mode === "w" ? "seg-on" : ""}`} onClick={() => setAmt({ ...open, mode: "w", v: open.mode === "s" && n >= 0 ? String(Math.round(n * w.g)) : open.v })}>{w.unit}</button>
                          <button type="button" className={`seg !h-[28px] !px-3 text-[12.5px] ${open.mode === "s" ? "seg-on" : ""}`} onClick={() => setAmt({ ...open, mode: "s", v: open.mode === "w" && n >= 0 ? fmtQ(n / w.g) : open.v })}>servings</button>
                        </div>
                      ) : (
                        <span className="font-mono text-[12px] text-ink3">servings</span>
                      )}
                      <span className="min-w-0 flex-1 font-mono text-[11.5px] text-ink2">
                        {qNew != null && isFinite(qNew) ? `= ${Math.round(f[3] * qNew)} kcal · P ${Math.round(f[4] * qNew)} · C ${Math.round(f[5] * qNew)} · F ${Math.round(f[6] * qNew)}` : ""}
                      </span>
                      <button type="submit" className="btn btn-sm btn-pri" disabled={qNew == null || !isFinite(qNew)}>Save</button>
                      <button type="button" className="btn btn-sm" onClick={() => setAmt(null)}>Cancel</button>
                    </form>
                  )}
                </div>
              );
            })}
          </Card>
        ))}

        <Card>
          <span className="eyebrow">Add your own food (per serving)</span>
          <form
            className="grid grid-cols-4 gap-1.5 sm:grid-cols-[2fr_repeat(5,1fr)_auto]"
            onSubmit={(e) => {
              e.preventDefault();
              const f = e.currentTarget;
              const val = (n: string) => parseFloat((f.elements.namedItem(n) as HTMLInputElement).value) || 0;
              const name = (f.elements.namedItem("n") as HTMLInputElement).value.trim();
              if (!name) return;
              const id = "c" + Date.now().toString(36);
              const g = val("g");
              const food: Food = [id, name, g > 0 ? `1 serving, ${g} g` : "1 serving", val("k"), val("p"), val("c"), val("f")];
              update((s) => addFood({ ...s, custom: [...(s.custom || []), food] }, k, id, 1));
              f.reset();
              flash("Added to My foods");
            }}
          >
            <input name="n" className="field field-sm col-span-3 sm:col-span-1" placeholder="Name, e.g. Masala dosa" required />
            <input name="g" className="field field-sm min-w-0" type="number" inputMode="decimal" step="any" min="0" placeholder="g / serving" title="Optional: weight of one serving, so you can log it in grams" />
            <input name="k" className="field field-sm min-w-0" type="number" inputMode="decimal" step="any" min="0" placeholder="kcal" required />
            <input name="p" className="field field-sm min-w-0" type="number" inputMode="decimal" step="any" min="0" placeholder="P g" />
            <input name="c" className="field field-sm min-w-0" type="number" inputMode="decimal" step="any" min="0" placeholder="C g" />
            <input name="f" className="field field-sm min-w-0" type="number" inputMode="decimal" step="any" min="0" placeholder="F g" />
            <button type="submit" className="btn btn-sm col-span-4 justify-center sm:col-span-1">Add</button>
          </form>
        </Card>
      </div>
    );
  };

  /* ---------- Boss tests ---------- */
  const logTest = (k: string, v: number) => {
    update((s) => ({ ...s, tests: { ...s.tests, [k]: [...(s.tests[k] || []), { d: key(strip(new Date())), v }] } }));
    flash("Boss logged · +100 XP");
  };
  const viewBosses = () => (
    <div className="flex flex-col gap-5">
      <Lead>Boss fights happen on 1–3 Dec (week 1), 21–27 Dec (deload), 24 Jan (race), 22–28 Feb and 3–9 May. Your latest result changes your missions automatically: pull-up volume, when dips get weighted, extra calf sets, your Dragon Flag phase and your next Handstand phase.</Lead>
      <Card className="gap-0 p-2 sm:p-4">
        {TESTS.map((t) => {
          const a = S.tests[t.k] || [];
          const last = a.length ? a[a.length - 1].v : null;
          const best = bestOf(S, t.k);
          const goal = typeof t.t1 === "number" ? t.t1 : null;
          const curV = best != null ? best : t.base;
          const pct = goal && curV != null ? Math.max(0, Math.min(100, (curV / goal) * 100)) : 0;
          return (
            <div key={t.k} className="flex flex-col gap-2.5 border-b border-[var(--glass-line)] px-3 py-4 last:border-b-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-[15px] font-medium text-ink">{t.n}</span>
                  <span className="font-mono text-[11.5px] text-ink3">{t.how}</span>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <span className="chip chip-gray">Start: {t.base != null ? t.base + " " + t.u : "test week 1"}</span>
                    <span className="chip chip-gray">24 Jan: {t.t1 != null ? t.t1 + " " + t.u : "—"}</span>
                    <span className="chip chip-gray">9 May: {String(t.t2)}{typeof t.t2 === "number" ? " " + t.u : ""}</span>
                  </div>
                </div>
                <form
                  className="flex items-center gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const inp = e.currentTarget.elements.namedItem("v") as HTMLInputElement;
                    const v = parseFloat(inp.value);
                    if (!isFinite(v) || v < 0) { flash("Enter a number"); return; }
                    logTest(t.k, v);
                    inp.value = "";
                  }}
                >
                  <label htmlFor={"in_" + t.k} className="eyebrow">{t.u}</label>
                  <input id={"in_" + t.k} name="v" type="number" inputMode="decimal" step="any" min="0" placeholder={last != null ? String(last) : ""} className="field field-sm w-[84px] font-mono" />
                  <button type="submit" className="btn btn-sm">Log +100 XP</button>
                </form>
              </div>
              {goal != null && (
                <div className="flex items-center gap-3">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[rgba(255,255,255,0.07)]">
                    <div className="h-full rounded-full bg-teal transition-[width] duration-500" style={{ width: pct + "%" }} />
                  </div>
                  <span className="font-mono text-[11.5px] text-ink3">{curV != null ? curV : "–"} / {goal} {t.u}</span>
                </div>
              )}
              {a.length > 0 && <span className="font-mono text-[11px] text-ink3">{a.slice(-6).map((e) => e.d.slice(5) + ": " + e.v).join(" · ")}</span>}
            </div>
          );
        })}
      </Card>
      <Card>
        <span className="eyebrow">Week-1 test schedule</span>
        <Table
          head={["Day", "Tests", "Decides"]}
          rows={[
            ["Mon 30 Nov", "Max pull-ups, max dips", "Pull-up volume on Upper C, and when to add weight to dips"],
            ["Tue 1 Dec", "Bulgarian split squat 8-rep load, single-leg calf raises, broad jump, 30 s pogo", "Lower A loads, calf volume, shin status"],
            ["Thu 3 Dec", "Hollow hold, 5 tuck-flag negatives", "Your Dragon Flag phase: 1 (under 45 s hollow), 2 (45 s+), or 3 (5 controlled negatives)"],
            ["Every Mon", "Press your right shin, score 0–10", "That week's shin status"]
          ]}
        />
      </Card>
    </div>
  );

  const VIEWS: Record<TabId, () => React.JSX.Element> = { today: viewToday, protocols: viewProtocols, map: viewMap, why: viewWhy, guardrails: viewGuard, fuel: viewFuel, bosses: viewBosses };

  return (
    <div className="rise mx-auto flex max-w-[1100px] flex-col gap-6 pb-16">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="eyebrow">Athlete · Season 1 · 30 Nov 2026 to 24 Jan 2027 and beyond</span>
          <h1 className="text-[40px] font-light leading-none tracking-tight text-ink">Hybrid Athlete Quest</h1>
        </div>
        <div className="flex gap-2" aria-label="Countdown">
          <div className="glass flex min-w-[96px] flex-col gap-1 rounded-[18px] px-4 py-2.5">
            <span className="font-mono text-[26px] leading-none text-ink">{daysToRace >= 0 ? daysToRace : "✓"}</span>
            <span className="eyebrow">days to race</span>
          </div>
          <div className="glass flex min-w-[96px] flex-col gap-1 rounded-[18px] px-4 py-2.5">
            <span className="font-mono text-[26px] leading-none text-ink">{todayCtx.week ? todayCtx.week.n + "/8" : today < START ? "0" : "PR"}</span>
            <span className="eyebrow">{todayCtx.week ? "race block week" : today < START ? "pre-season" : "post-race"}</span>
          </div>
        </div>
      </header>

      <section className="glass grid grid-cols-[auto_1fr_auto] items-center gap-4 rounded-[22px] px-5 py-3.5" aria-live="polite">
        <span className="font-mono text-[28px] leading-none text-accent">{li + 1}</span>
        <div className="flex flex-col gap-1.5">
          <span className="text-[15px] font-medium text-ink">{LEVELS[li][1]}</span>
          <div className="h-1.5 overflow-hidden rounded-full bg-[rgba(255,255,255,0.07)]">
            <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: (nxt ? Math.min(100, ((xp - cur) / (nxt[0] - cur)) * 100) : 100) + "%" }} />
          </div>
        </div>
        <span className="text-right font-mono text-[11.5px] leading-snug text-ink3">
          {xp.toLocaleString()} XP
          <br />
          {nxt ? `${nxt[0] - xp} XP to ${nxt[1]}` : "Max level"}
        </span>
      </section>

      <nav aria-label="Athlete sections" className="flex gap-1.5 overflow-x-auto pb-1">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" onClick={() => { setTab(id); window.scrollTo({ top: 0 }); }} aria-current={tab === id ? "page" : undefined} className={`pill flex-none ${tab === id ? "pill-on" : ""}`}>
            {label}
          </button>
        ))}
      </nav>

      {VIEWS[tab]()}

      <div
        role="status"
        className={`glass pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2.5 font-mono text-[12.5px] text-ink transition-all duration-200 ${toast ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}
        style={{ background: "rgba(14,16,19,0.94)" }}
      >
        {toast}
      </div>
    </div>
  );
}
