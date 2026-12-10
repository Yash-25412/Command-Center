"use client";

import { useMemo, useState, useTransition } from "react";
import { logPastOccurrences } from "@/app/actions/recurring";
import { addDaysISO, fmtDateWeekday, istToday, recurLabel, stepRecurrence } from "@/lib/format";

// "Log past deliveries" on a recurring task: pick the first period you want to
// record; every period from there up to the task's current due date is listed
// with its due date. Set when each one was actually delivered (defaults to the
// due date, i.e. on time), untick any that didn't happen, and save them all.
export default function PastOccurrences(props: { taskId: string; every: string; due: string | null; existing: string[] }) {
  if (props.every === "asneeded") return <PastRunsAsNeeded taskId={props.taskId} />;
  return <PastPeriods {...props} />;
}

// As-needed tasks have no schedule, so past runs are added one by one:
// when it was requested/due, when it was delivered, and (optionally) started.
function PastRunsAsNeeded({ taskId }: { taskId: string }) {
  const today = istToday();
  const blank = () => ({ due: "", delivered: "", started: "" });
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState([blank()]);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const set = (i: number, patch: Partial<{ due: string; delivered: string; started: string }>) => setRows((r) => r.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  const ready = rows.filter((r) => r.delivered);

  function save() {
    const payload = ready.map((r) => ({ due_on: r.due || r.delivered, delivered_on: r.delivered, started_on: r.started || null }));
    start(() => {
      logPastOccurrences(taskId, payload).then((r) => {
        if (!r.ok) setMsg("Couldn't save: run supabase/migration-recurring.sql first.");
        else {
          setMsg(`Logged ${r.saved} past ${r.saved === 1 ? "run" : "runs"}.`);
          setRows([blank()]);
          setOpen(false);
        }
      });
    });
  }

  if (!open)
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}>
          Log past runs
        </button>
        {msg && <span className="text-[12.5px] text-ink3">{msg}</span>}
      </div>
    );
  return (
    <div className="card flex flex-col gap-3 p-4">
      <span className="text-[12.5px] text-ink3">Add each past run of this as-needed task. Due date is optional (leave it blank if there wasn&apos;t one; it then counts as on time).</span>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-[13px]">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-ink3">
              <th className="px-2 py-2 font-medium">Requested / due</th>
              <th className="px-2 py-2 font-medium">Delivered on</th>
              <th className="px-2 py-2 font-medium">Started on (optional)</th>
              <th className="px-2 py-2 font-medium">Result</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-line">
                <td className="px-2 py-1.5">
                  <input type="date" className="field h-8 text-[12.5px]" value={r.due} max={today} onChange={(e) => set(i, { due: e.target.value })} />
                </td>
                <td className="px-2 py-1.5">
                  <input type="date" className="field h-8 text-[12.5px]" value={r.delivered} max={today} onChange={(e) => set(i, { delivered: e.target.value })} />
                </td>
                <td className="px-2 py-1.5">
                  <input type="date" className="field h-8 text-[12.5px]" value={r.started} max={r.delivered || today} onChange={(e) => set(i, { started: e.target.value })} />
                </td>
                <td className="px-2 py-1.5">{!r.delivered ? "—" : r.due && r.delivered > r.due ? <span className="text-amber">late</span> : <span className="text-green">on time</span>}</td>
                <td className="px-2 py-1.5 text-right">
                  {rows.length > 1 && (
                    <button type="button" className="text-ink3 hover:text-ink" aria-label="Remove row" onClick={() => setRows((x) => x.filter((_, n) => n !== i))}>
                      ×
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button type="button" className="btn btn-sm mr-auto" onClick={() => setRows((x) => [...x, blank()])}>
          + Add another run
        </button>
        {msg && <span className="text-[12.5px] text-amber">{msg}</span>}
        <button type="button" className="btn btn-sm" onClick={() => setOpen(false)}>
          Cancel
        </button>
        <button type="button" className="btn btn-pri btn-sm" disabled={pending || !ready.length} onClick={save}>
          {pending ? "Saving…" : `Log ${ready.length} ${ready.length === 1 ? "run" : "runs"}`}
        </button>
      </div>
    </div>
  );
}

function PastPeriods({ taskId, every, due, existing }: { taskId: string; every: string; due: string | null; existing: string[] }) {
  const today = istToday();
  const until = due && due <= today ? due : addDaysISO(today, 1); // periods before the current one
  const defaultFrom = useMemo(() => {
    if (["daily", "weekdays"].includes(every)) return addDaysISO(today, -14);
    if (["weekly", "fortnightly"].includes(every)) return addDaysISO(today, -84);
    // monthly and longer: same day-of-month as the task, from the start of this FY (April)
    const day = (due || today).slice(8, 10);
    const [y, m] = today.split("-").map(Number);
    const fy = m >= 4 ? y : y - 1;
    return `${fy}-04-${day}`;
  }, [every, due, today]);
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(defaultFrom);
  // Last due date to record (for a series that ran for a while and then stopped).
  const [to, setTo] = useState("");
  const [endSeries, setEndSeries] = useState(false);
  const [rows, setRows] = useState<Record<string, { on: boolean; delivered: string; started: string }>>({});
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();

  const periods = useMemo(() => {
    const out: string[] = [];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) return out;
    let d = from;
    let guard = 0;
    while (d < until && (!to || d <= to) && guard++ < 120) {
      if (!existing.includes(d)) out.push(d);
      d = stepRecurrence(d, every);
    }
    return out;
  }, [from, to, until, every, existing]);
  const row = (p: string) => rows[p] || { on: true, delivered: p > today ? today : p, started: "" };
  const set = (p: string, patch: Partial<{ on: boolean; delivered: string; started: string }>) => setRows((r) => ({ ...r, [p]: { ...row(p), ...patch } }));
  const chosen = periods.filter((p) => row(p).on);

  function save() {
    const payload = chosen.map((p) => ({ due_on: p, delivered_on: row(p).delivered || p, started_on: row(p).started || null }));
    start(() => {
      logPastOccurrences(taskId, payload, endSeries).then((r) => {
        if (!r.ok) setMsg("Couldn't save: run supabase/migration-recurring.sql first.");
        else {
          setMsg(`Logged ${r.saved} past ${r.saved === 1 ? "delivery" : "deliveries"}${endSeries ? " and ended the series" : ""}.`);
          setRows({});
          setOpen(false);
        }
      });
    });
  }

  if (!open)
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}>
          Log past deliveries
        </button>
        {msg && <span className="text-[12.5px] text-ink3">{msg}</span>}
      </div>
    );

  return (
    <div className="card flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-[12px] text-ink3">First {recurLabel(every).toLowerCase()} due date</span>
            <input type="date" className="field h-9 text-[13px]" value={from} max={today} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[12px] text-ink3">Last due date (optional)</span>
            <input type="date" className="field h-9 text-[13px]" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
        <span className="text-[12.5px] text-ink3">
          {periods.length} period{periods.length === 1 ? "" : "s"} up to {due ? fmtDateWeekday(due) : "today"} · already logged ones are skipped
        </span>
      </div>
      {periods.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-[13px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-[0.12em] text-ink3">
                <th className="px-2 py-2 font-medium">Log</th>
                <th className="px-2 py-2 font-medium">Due</th>
                <th className="px-2 py-2 font-medium">Delivered on</th>
                <th className="px-2 py-2 font-medium">Started on (optional)</th>
                <th className="px-2 py-2 font-medium">Result</th>
              </tr>
            </thead>
            <tbody>
              {periods.map((p) => {
                const r = row(p);
                const late = r.delivered > p;
                return (
                  <tr key={p} className={`border-t border-line ${r.on ? "" : "opacity-45"}`}>
                    <td className="px-2 py-1.5">
                      <input type="checkbox" checked={r.on} onChange={(e) => set(p, { on: e.target.checked })} aria-label={`Log the ${p} delivery`} />
                    </td>
                    <td className="px-2 py-1.5 font-mono">{fmtDateWeekday(p)}</td>
                    <td className="px-2 py-1.5">
                      <input type="date" className="field h-8 text-[12.5px]" value={r.delivered} max={today} disabled={!r.on} onChange={(e) => set(p, { delivered: e.target.value })} />
                    </td>
                    <td className="px-2 py-1.5">
                      <input type="date" className="field h-8 text-[12.5px]" value={r.started} max={r.delivered || today} disabled={!r.on} onChange={(e) => set(p, { started: e.target.value })} />
                    </td>
                    <td className="px-2 py-1.5">{late ? <span className="text-amber">late</span> : <span className="text-green">on time</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-[13px] text-ink3">Nothing to log between that date and the current due date.</p>
      )}
      <label className="flex items-start gap-2 text-[13px] text-ink2">
        <input type="checkbox" className="mt-0.5" checked={endSeries} onChange={(e) => setEndSeries(e.target.checked)} />
        <span>
          It stopped after the last run here: <b className="font-medium text-ink">end the series</b>
          <span className="block text-[12px] text-ink3">Marks the task Done on its last delivery date. Its history stays in the reports, and it no longer comes due.</span>
        </span>
      </label>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {msg && <span className="mr-auto text-[12.5px] text-amber">{msg}</span>}
        <button type="button" className="btn btn-sm" onClick={() => setOpen(false)}>
          Cancel
        </button>
        <button type="button" className="btn btn-pri btn-sm" disabled={pending || !chosen.length} onClick={save}>
          {pending ? "Saving…" : `Log ${chosen.length} ${chosen.length === 1 ? "delivery" : "deliveries"}${endSeries ? " & end series" : ""}`}
        </button>
      </div>
    </div>
  );
}
