"use client";

import { useState } from "react";
import BulkTagger from "@/components/BulkTagger";
import ImpactStoryForm from "@/components/ImpactStoryForm";
import type { ReportData } from "@/app/actions/cc";
import { deleteImpactStory } from "@/app/actions/reporting";
import { addDaysISO, istDate } from "@/lib/format";
import { briefSections, fyLabel, fyRange, fyStartOf } from "@/lib/reporting-shared";
import { avg, isHeld, isOpen, monthName, personStats, streaks, type Task } from "@/lib/cc/model";
import type { AppApi } from "../CommandCenter";
import { css } from "../css";
import { reportExport } from "../exportReport";
import { Log } from "./Log";

// Report: Month is the CA report (six sections, two depths, downloads, tagging),
// Week is what happened and what's next, Log is every update by day.

const SECS: [string, string][] = [["impact", "Impact stories"], ["members", "Members"], ["activities", "Activity by cadence"], ["adhoc", "Ad hoc requests"], ["proactive", "Projects we started"], ["month", "Tasks and automation"]];
const PAD = { padding: "26px 28px", minWidth: 0, boxSizing: "border-box" } as const;
const H3 = { fontSize: 16 };
const LAB = { display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "#aeb5bc" } as const;
const SEL = { height: 44, padding: "0 12px", fontSize: 14 } as const;

export function Report({ v, app }: { v: any; app: AppApi }) {
  const s = app.state;
  const today: string = s.today;
  const log = s.rep === "Log" ? logDays(app) : null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <header style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "14px 24px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 24px" }}>
          <h1 className="c-h1">Report</h1>
          <div role="group" aria-label="Report" className="c-seg">
            {v.seg(["Month", "Week", "Log"], "rep").map((x: any) => (
              <button key={x.id} type="button" className="c-si" onClick={x.pick} aria-pressed={x.on} style={css(x.look)}>
                {x.label}
              </button>
            ))}
          </div>
        </div>
        {s.rep === "Month" && <Downloads app={app} />}
        {s.rep === "Week" && (
          <p className="c-m" style={{ fontSize: 15 }}>
            {v.L(addDaysISO(today, -6))} to {v.L(today)}
          </p>
        )}
      </header>
      {s.rep === "Month" && <Month v={v} app={app} />}
      {s.rep === "Week" && <Week v={v} app={app} />}
      {log && (
        <>
          <Log v={{ ...v, ...log, logWhos: v.seg(["Everyone", "Decisions", ...app.team().map((p) => p.name)], "logWho", { logN: 120 }), logFind: s.logFind, setLF: (e: any) => app.setState({ logFind: e.target.value, logN: 120 }) }} />
          {log.more > 0 && (
            <button type="button" className="c-sec" style={{ alignSelf: "center" }} onClick={() => app.setState({ logN: s.logN + 200 })}>
              Show {Math.min(200, log.more)} earlier updates
            </button>
          )}
        </>
      )}
    </div>
  );
}

function Downloads({ app }: { app: AppApi }) {
  const { fy, month, len, report, today, repBusy } = app.state;
  const cur = fyStartOf(today);
  const [from, to] = fyRange(fy);
  const end = (to < today ? to : today).slice(0, 7);
  const months: string[] = [];
  for (let y = +from.slice(0, 4), m = 4; `${y}-${String(m).padStart(2, "0")}` <= end; m === 12 ? (y++, (m = 1)) : m++) months.unshift(`${y}-${String(m).padStart(2, "0")}`);
  const brief = len === "Brief";
  const out = () => reportExport({ sections: report!.sections, title: `Central Analytics report · ${fyLabel(fy)} · ${monthName(month)}`, fyName: fyLabel(fy), fileBase: `CA-report-${fyLabel(fy).replace(/\s/g, "")}-${month}` });
  const off = !report || repBusy;
  const go = (f: () => any) => Promise.resolve().then(f).catch(() => app.say("The file could not be made. Try again."));
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
      <label style={LAB}>
        Year
        <select
          className="c-fld"
          style={SEL}
          value={fy}
          onChange={(e) => {
            const y = +e.target.value;
            app.setState({ fy: y, month: y === cur ? today.slice(0, 7) : `${y + 1}-03` });
          }}
        >
          {[cur, cur - 1, cur - 2].map((y) => (
            <option key={y} value={y}>
              {fyLabel(y)}
            </option>
          ))}
        </select>
      </label>
      <label style={LAB}>
        Month
        <select className="c-fld" style={SEL} value={month} onChange={(e) => app.setState({ month: e.target.value })}>
          {months.map((m) => (
            <option key={m} value={m}>
              {monthName(m)}
            </option>
          ))}
        </select>
      </label>
      <label style={LAB}>
        Length
        <select className="c-fld" style={SEL} value={len} onChange={(e) => app.setState({ len: e.target.value })}>
          <option>Brief</option>
          <option>Detailed</option>
        </select>
      </label>
      <button type="button" className="c-sec" disabled={off} onClick={() => go(() => out().excel(brief))}>
        Excel
      </button>
      <button type="button" className="c-sec" disabled={off} onClick={() => go(() => out().word(brief))}>
        Word
      </button>
      <button type="button" className="c-sec" disabled={off} onClick={() => go(() => out().pdf(brief))}>
        PDF
      </button>
    </div>
  );
}

function Month({ v, app }: { v: any; app: AppApi }) {
  const { sec, len, fy, repBusy } = app.state;
  const r = app.state.report as ReportData | null;
  const [story, setStory] = useState<string | null>(null); // "" = a new one
  const [tag, setTag] = useState(false);
  if (!r) return <p className="c-m">{repBusy ? "Putting the report together…" : "No report yet."}</p>;
  const secs = len === "Brief" ? briefSections(r.sections, fyLabel(fy)).sections : r.sections;
  const cur: any = secs.find((x: any) => x.key === sec) || secs[0];
  const [from, to] = [`${fy - 1}-04-01`, fyRange(fy)[1]];
  const stories = r.stories.filter((x) => x.story_date >= from && x.story_date <= to);
  const done = async () => {
    setStory(null);
    app.ver++;
    app.repAt = "";
    await app.reload();
    app.loadRep();
  };
  const n: Record<string, number> = {};
  r.sections.forEach((x) => (n[x.key] = x.rows.length));
  return (
    <>
      <div className="c-sf" style={{ padding: "8px 28px 20px", display: "flex", flexDirection: "column", gap: 22, opacity: repBusy ? 0.6 : 1, transition: "opacity .2s" }}>
        <div role="group" aria-label="Section" style={{ display: "flex", flexWrap: "wrap", gap: "0 26px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          {SECS.map(([k, label]) => (
            <button key={k} type="button" onClick={() => app.setState({ sec: k })} aria-pressed={sec === k} style={{ height: 52, padding: 0, border: 0, background: "transparent", fontWeight: 500, whiteSpace: "nowrap", color: sec === k ? "#fff" : "#aeb5bc", boxShadow: sec === k ? "inset 0 -2px 0 #dce8ef" : "none" }}>
              {label} <span style={{ fontSize: 13, color: "#aeb5bc", marginLeft: 4 }}>{n[k] || ""}</span>
            </button>
          ))}
        </div>
        {sec === "impact" ? (
          <>
            <button type="button" className="c-sec" style={{ alignSelf: "flex-start" }} onClick={() => setStory(story === "" ? null : "")}>
              {story === "" ? "Close" : "Add an impact story"}
            </button>
            {story === "" && <ImpactStoryForm spocs={r.spocs.filter((x) => x.active)} projects={r.projects} people={r.people} onDone={done} />}
            <Stories v={v} stories={stories} r={r} story={story} setStory={setStory} done={done} detailed={len === "Detailed"} />
          </>
        ) : (
          <Table cur={cur} />
        )}
      </div>
      {r.allRows.length > 0 && (
        <div className="c-sf" style={{ ...PAD, display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <div>
              <h2 className="c-h2" style={H3}>
                Fill the blanks
              </h2>
              <p className="c-m">
                {r.untagged.length ? `${r.untagged.length} of ${r.total} tasks this year have no consumer or effort yet, so the report shows a dash.` : `All ${r.total} tasks this year have a consumer and effort.`}
              </p>
            </div>
            <button type="button" className="c-sec" aria-expanded={tag} onClick={() => setTag(!tag)}>
              {tag ? "Close" : "Tag many at once"}
            </button>
          </div>
          {tag && <BulkTagger rows={r.allRows} spocs={r.spocs} onDone={done} onOpen={(id) => app.show(id)} />}
        </div>
      )}
    </>
  );
}

function Table({ cur }: { cur: { columns: string[]; rows: string[][]; note?: string } }) {
  if (!cur.rows.length) return <p className="c-m">Nothing recorded for this period yet.</p>;
  return (
    <div style={{ overflowX: "auto" }}>
      {cur.note && (
        <p className="c-m" style={{ paddingBottom: 14 }}>
          {cur.note}
        </p>
      )}
      <table className="tb" style={{ minWidth: Math.min(1500, cur.columns.length * 130) }}>
        <thead>
          <tr>
            {cur.columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cur.rows.map((row, i) => (
            <tr key={i}>
              {row.map((c, j) => (
                <td key={j} style={{ fontWeight: j === 0 ? 600 : 400, color: j === 0 ? "#e9ecef" : "#c3c9cf", minWidth: c.length > 60 ? 220 : undefined }}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Stories({ v, stories, r, story, setStory, done, detailed }: any) {
  if (!stories.length) return <p className="c-m">No impact stories in this period yet. They come from the After line of each task.</p>;
  const name = (id: string) => r.people.find((p: any) => p.id === id)?.name;
  const spoc = (id: string) => r.spocs.find((p: any) => p.id === id)?.name;
  return (
    <div style={{ overflowX: "auto" }}>
      <table className="tb" style={{ minWidth: 860 }}>
        <thead>
          <tr>
            <th scope="col" style={{ width: "24%" }}>Story</th>
            <th scope="col" style={{ width: "34%" }}>Before</th>
            <th scope="col" style={{ width: "36%" }}>After</th>
            <th scope="col"><span className="sr-only">Edit</span></th>
          </tr>
        </thead>
        <tbody>
          {stories.map((x: any) => {
            const by = [(x.person_ids || []).map(name).filter(Boolean).join(", "), x.spoc_id && spoc(x.spoc_id) ? "for " + spoc(x.spoc_id) : ""].filter(Boolean).join(", ");
            const delta = x.before_value && x.after_value ? `${x.before_value}  →  ${x.after_value}` : x.after_value;
            if (story === x.id)
              return (
                <tr key={x.id}>
                  <td colSpan={4}>
                    <ImpactStoryForm story={x} spocs={r.spocs} projects={r.projects} people={r.people} onDone={done} />
                    <div style={{ display: "flex", gap: 8, paddingTop: 10 }}>
                      <button type="button" className="c-gho" onClick={() => setStory(null)}>
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="c-gho"
                        style={{ color: "#ff8c8f" }}
                        onClick={async () => {
                          if (!window.confirm(`Delete the story "${x.title}"? This cannot be undone.`)) return;
                          const fd = new FormData();
                          fd.set("storyId", x.id);
                          await deleteImpactStory(fd);
                          done();
                        }}
                      >
                        Delete story
                      </button>
                    </div>
                  </td>
                </tr>
              );
            return (
              <tr key={x.id}>
                <th scope="row">
                  <span style={{ display: "block", fontWeight: 600 }}>{x.title}</span>
                  <span className="c-m">{by || v.L(x.story_date)}</span>
                </th>
                <td style={{ color: "#c3c9cf" }}>
                  {x.insight || "Not written"}
                  {detailed && x.suggested_action && <p className="c-m" style={{ paddingTop: 6 }}>Suggested: {x.suggested_action}</p>}
                </td>
                <td>
                  {x.delta || x.post_analysis || x.business_action || "Not written"}
                  {delta && <span style={{ display: "block", paddingTop: 3, fontSize: 14, fontWeight: 600, color: "#9dd3c8" }}>{(x.metric ? x.metric + ": " : "") + delta}</span>}
                  {detailed && x.business_action && x.delta && <p className="c-m" style={{ paddingTop: 6 }}>What the business did: {x.business_action}{x.action_date ? ` (${v.L(x.action_date)})` : ""}</p>}
                  {detailed && x.post_analysis && x.delta && <p className="c-m" style={{ paddingTop: 6 }}>Later: {x.post_analysis}</p>}
                </td>
                <td>
                  <button type="button" className="c-gho" onClick={() => setStory(x.id)} style={{ fontSize: 13, marginTop: -10 }}>
                    Edit
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- week ---------- */
function List({ t, color, items, empty }: { t: string; color: string; items: { id: string; a: string; b: string; go: () => void }[]; empty: string }) {
  const [all, setAll] = useState(false);
  const show = all ? items : items.slice(0, 7);
  return (
    <section style={{ flex: "1 1 260px", minWidth: 0 }}>
      <h3 className="c-h2" style={{ ...H3, color, paddingBottom: 6 }}>
        {t} <span className="c-m" style={{ fontWeight: 400, marginLeft: 4 }}>{items.length || ""}</span>
      </h3>
      {show.map((x) => (
        <button key={x.id} type="button" className="hv" onClick={x.go} style={{ display: "block", width: "calc(100% + 16px)", margin: "0 -8px", padding: "9px 8px", border: 0, borderBottom: "1px solid rgba(255,255,255,0.08)", background: "transparent", textAlign: "left" }}>
          <span style={{ display: "block", fontWeight: 500 }}>{x.a}</span>
          <span className="c-m">{x.b}</span>
        </button>
      ))}
      {!items.length && <p className="c-m">{empty}</p>}
      {items.length > show.length && (
        <button type="button" className="c-gho" style={{ marginLeft: -12, fontSize: 13 }} onClick={() => setAll(true)}>
          Show {items.length - show.length} more
        </button>
      )}
    </section>
  );
}

function Week({ v, app }: { v: any; app: AppApi }) {
  const today: string = app.state.today;
  const tasks = app.tasks;
  const fin = app.finished();
  const w0 = addDaysISO(today, -6);
  const L = v.L;
  const who = (t: Task) => app.who(t.owner);
  const now = fin.filter((f) => f.on >= w0);
  const prev = fin.filter((f) => f.on < w0 && f.on >= addDaysISO(today, -13)).length;
  const z = personStats(fin, null, addDaysISO(today, -83));
  const late = tasks.filter((t) => t.slot === "vault").sort((a, b) => b.late - a.late);
  const held = tasks.filter((t) => isHeld(t) && t.slot !== "vault").sort((a, b) => (a.when || "9").localeCompare(b.when || "9"));
  const next = tasks.filter((t) => isOpen(t) && t.due && t.due > today && t.due <= addDaysISO(today, 7) && !isHeld(t) && t.every !== "daily" && t.every !== "weekdays").sort((a, b) => a.due!.localeCompare(b.due!));
  const hist = app.history();
  const clear = !tasks.some((t) => !t.cleared && (t.slot === "vault" || t.slot === "today")) && !app.state.data.reminders.some((r: any) => !r.done_at && r.remind_on <= today);
  const st = streaks(hist, clear);
  const tat = avg(now.map((f) => f.tat).filter((x): x is number => x !== null));
  const row = (t: Task, b: string) => ({ id: t.id, a: t.title, b, go: () => app.show(t.id) });
  const doneRows = Array.from(new Map(now.map((f) => [f.id, f])).values()).map((f) => {
    const t = tasks.find((x) => x.id === f.id)!;
    const n = now.filter((x) => x.id === f.id).length;
    return row(t, `${who(t)}. ${t.impact || (n > 1 ? `${n} runs` : t.every ? "One run" : "Done " + L(f.on))}`);
  });
  const nums: [string, string][] = [
    [String(now.length), `finished this week, ${prev} last week`],
    [z.ot === null ? "–" : z.ot + "%", "on time over 12 weeks"],
    [String(late.length), late.length ? `carried over, oldest ${late[0].late} ${late[0].late === 1 ? "day" : "days"}` : "carried over"],
    [tat === null ? "–" : tat.toFixed(1), "days to finish, on average"],
    [String(st.now), `days cleared in a row, best is ${st.best}`]
  ];
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const a = addDaysISO(today, -7 * (11 - i) - 6);
    const b = addDaysISO(a, 6);
    const x = fin.filter((f) => f.on >= a && f.on <= b);
    return { a, n: x.length, late: x.filter((f) => f.late > 0).length };
  });
  const max = Math.max(4, ...weeks.map((x) => x.n));
  const cells = (hist as { d: string; ok: boolean }[]).slice(-83).map((x) => ({ d: x.d, on: x.ok })).concat([{ d: today, on: clear }]);
  const card = { ...PAD, display: "flex", flexDirection: "column", gap: 14 } as const;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="c-sf" style={{ ...PAD, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(170px, 100%), 1fr))", gap: 24 }}>
        {nums.map(([a, b]) => (
          <div key={b} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span className="c-num">{a}</span>
            <span className="c-m">{b}</span>
          </div>
        ))}
      </div>
      <div className="c-sf" style={{ ...PAD, display: "flex", flexWrap: "wrap", gap: "28px 36px" }}>
        <List t="Done" color="#9dd3c8" items={doneRows} empty="Nothing finished in the last 7 days." />
        <List t="Late" color="#ff8c8f" items={late.map((t) => row(t, `${who(t)}. ${t.late} ${t.late === 1 ? "day" : "days"} late`))} empty="Nothing late." />
        <List t="Waiting, blocked or in review" color="#e9c38a" items={held.map((t) => row(t, `${t.st === "review" ? `In review with ${t.mine ? "you" : t.rv}` : t.st === "waiting" ? "With " + t.wait : t.st === "blocked" ? "Blocked" : "On hold"}${t.when ? `, ${t.when <= today ? "today" : L(t.when)}` : ""}`))} empty="Nobody is holding anything up." />
        <List t="Due next week" color="#e9ecef" items={next.map((t) => row(t, `${who(t)}, ${L(t.due)}`))} empty="Nothing due in the next 7 days." />
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 20 }}>
        <section className="c-sf" style={{ ...card, flex: "2 1 480px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <h3 className="c-h2" style={H3}>Finished each week</h3>
            <span style={{ display: "flex", gap: 16, fontSize: 13, color: "#aeb5bc" }}>
              <span><i style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: "#c9dae4", marginRight: 7 }} />On time</span>
              <span><i style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: "#e9c38a", marginRight: 7 }} />Late</span>
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: "3%", height: 160, marginTop: "auto", borderBottom: "1px solid rgba(255,255,255,0.14)" }}>
            {weeks.map((x) => (
              <div key={x.a} title={`Week of ${L(x.a)}: ${x.n} finished, ${x.late} late`} aria-label={`Week of ${L(x.a)}: ${x.n} finished, ${x.late} late`} role="img" style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2, alignItems: "center" }}>
                <span className="c-m" style={{ fontVariantNumeric: "tabular-nums" }}>{x.n || ""}</span>
                {x.late > 0 && <span style={{ width: "100%", maxWidth: 30, height: (x.late / max) * 128, borderRadius: "4px 4px 0 0", background: "#e9c38a" }} />}
                {x.n > x.late && <span style={{ width: "100%", maxWidth: 30, height: ((x.n - x.late) / max) * 128, borderRadius: x.late ? 0 : "4px 4px 0 0", background: "#c9dae4" }} />}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: -6 }}>
            {[weeks[0], weeks[6], weeks[11]].map((x) => <span key={x.a} className="c-m">{L(x.a)}</span>)}
          </div>
        </section>
        <section className="c-sf" style={{ ...card, flex: "1 1 320px" }}>
          <h3 className="c-h2" style={H3}>Days cleared, last 12 weeks</h3>
          <div style={{ display: "grid", gridTemplateRows: "repeat(7, 1fr)", gridAutoFlow: "column", gridAutoColumns: "1fr", gap: 5, flex: 1, minHeight: 150 }}>
            {cells.map((x) => (
              <span key={x.d} role="img" aria-label={`${L(x.d)}: ${x.on ? "cleared" : "not cleared"}`} title={`${L(x.d)}: ${x.on ? "cleared" : "not cleared"}`} style={{ borderRadius: 5, background: x.on ? "#c9dae4" : "rgba(255,255,255,0.09)", boxShadow: x.d === today ? "inset 0 0 0 1.5px #dce8ef" : "none" }} />
            ))}
          </div>
          <p className="c-m">{cells.filter((x) => x.on).length} of {cells.length} days closed with nothing left open.</p>
        </section>
      </div>
    </div>
  );
}

/* ---------- log ---------- */
function logDays(app: AppApi) {
  const { data, today, logWho, logFind, logN } = app.state;
  const byId = app.build().byId;
  const q = logFind.trim().toLowerCase();
  const rows: { id: string; d: string; text: string; sub: string; dec: boolean }[] = [];
  for (let i = data.entries.length - 1; i >= 0; i--) {
    const e = data.entries[i];
    if (e.kind === "system") continue;
    const dec = e.kind === "decision";
    if (logWho === "Decisions" && !dec) continue;
    const t = e.task_id ? byId.get(e.task_id) : null;
    if (logWho !== "Everyone" && logWho !== "Decisions" && !(t && t.people.some((p) => app.who(p) === logWho))) continue;
    const text = app.text(e);
    if (!text) continue;
    const sub = t ? `${app.who(t.owner)}, ${t.title}` : app.project(e.project_id);
    if (q && !(text + " " + sub).toLowerCase().includes(q)) continue;
    rows.push({ id: e.id, d: istDate(e.occurred_at)!, text: text + (e.reason ? ` Because: ${e.reason}` : ""), sub, dec });
  }
  rows.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));
  const shown = rows.slice(0, logN);
  const days = Array.from(new Set(shown.map((r) => r.d)));
  return { lgDays: days.map((d) => ({ id: d, d: d === today ? "Today" : app.L(d), items: shown.filter((r) => r.d === d) })), noLg: !rows.length, more: rows.length - shown.length };
}
