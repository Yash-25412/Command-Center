"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { insert, remove, update } from "@/lib/cc/ops";
import type { Row, Write } from "@/lib/cc/model";
import type { AppApi } from "../CommandCenter";
import { Field, TextBox } from "./Inputs";

// Setup: the lists everything else picks from. Team, consumers, projects with
// their milestones, and the account. Each box saves when you leave it.

const CARD = { padding: "26px 28px", minWidth: 0, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 18 } as const;
const HUES = [200, 260, 20, 140, 320, 80, 0, 180, 40, 300];

function Adder({ label, btn, onAdd }: { label: string; btn: string; onAdd: (v: string) => void }) {
  const [v, setV] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (v.trim()) onAdd(v.trim());
        setV("");
      }}
      style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
    >
      <input className="c-fld" aria-label={label} placeholder={label} value={v} onChange={(e) => setV(e.target.value)} style={{ flex: "0 1 280px", minWidth: 0, height: 44, padding: "0 14px" }} />
      <button type="submit" className="c-sec">
        {btn}
      </button>
    </form>
  );
}

export function Setup({ app }: { app: AppApi }) {
  const { data, today } = app.state;
  const people: Row[] = data.people;
  const spocs: Row[] = data.spocs;
  const [gone, setGone] = useState(false);
  const [edit, setEdit] = useState("");
  const act = [...people.filter((p) => p.active)].sort((a, b) => +a.is_me - +b.is_me || a.name.localeCompare(b.name));
  const live = spocs.filter((s) => s.active);
  const projects = data.projects.filter((p: Row) => !p.archived_at && p.status !== "cancelled");
  const past: { id: string; name: string; back: () => void }[] = [
    ...people.filter((p) => !p.active).map((p) => ({ id: p.id, name: `${p.name}, team`, back: () => app.do([update("person", p.id, { active: true })]) })),
    ...spocs.filter((s) => !s.active).map((s) => ({ id: s.id, name: `${s.name}, consumer`, back: () => app.do([update("spoc", s.id, { active: true })]) })),
    ...data.projects.filter((p: Row) => p.archived_at || p.status === "cancelled").map((p: Row) => ({ id: p.id, name: `${p.name}, project`, back: () => app.do([update("project", p.id, { archived_at: null, status: "active" })]) }))
  ];
  const usual = (id: string) => data.personSpocs.filter((x: Row) => x.person_id === id).map((x: Row) => x.spoc_id);
  const setUsual = (id: string, ids: string[]) => app.do([{ table: "person_spoc", op: "delete", match: { person_id: id } }, ...ids.map((s): Write => ({ table: "person_spoc", op: "insert", row: { person_id: id, spoc_id: s } }))]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <h1 className="c-h1">Setup</h1>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 20 }}>
        <section className="c-sf" style={{ ...CARD, flex: "1 1 100%" }}>
          <h2 className="c-h2">Team</h2>
          <div style={{ overflowX: "auto" }}>
            <table className="tb" style={{ minWidth: 900 }}>
              <thead>
                <tr>
                  <th scope="col" style={{ width: "16%" }}>Name</th>
                  <th scope="col" style={{ width: "16%" }}>Role</th>
                  <th scope="col" style={{ width: "32%" }}>What they cover</th>
                  <th scope="col" style={{ width: "26%" }}>Usual consumers</th>
                  <th scope="col"><span className="sr-only">Remove</span></th>
                </tr>
              </thead>
              <tbody>
                {act.map((p) => (
                  <tr key={p.id}>
                    <td><TextBox bold label="Name" value={p.name} onSave={(v) => v.trim() && app.do([update("person", p.id, { name: v.trim() })])} /></td>
                    <td><TextBox label={`Role of ${p.name}`} value={p.role || ""} ph="Role" onSave={(v) => app.do([update("person", p.id, { role: v.trim() || null })])} /></td>
                    <td><TextBox label={`What ${p.name} covers`} value={p.scope || ""} ph="What they look after" onSave={(v) => app.do([update("person", p.id, { scope: v.trim() })])} /></td>
                    <td><Field f={{ label: "", type: "many", values: usual(p.id), options: spocs.filter((s) => s.active || usual(p.id).includes(s.id)).map((s) => ({ v: s.id, l: s.name })), none: "Add a consumer", set: (v: string[]) => setUsual(p.id, v) }} /></td>
                    <td>
                      {p.is_me ? (
                        <span className="c-m">You</span>
                      ) : (
                        <button type="button" className="c-gho" onClick={() => app.do([update("person", p.id, { active: false })])}>
                          Remove
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Adder label="Add a team member" btn="Add person" onAdd={(name) => app.do([insert("person", { name, role: null, scope: "", is_me: false, active: true, hue: HUES[people.length % HUES.length] })])} />
        </section>

        <section className="c-sf" style={{ ...CARD, flex: "1 1 460px" }}>
          <h2 className="c-h2">Projects</h2>
          <div>
            {projects.map((p: Row) => {
              const on = edit === p.id;
              const ms = data.milestones.filter((m: Row) => m.project_id === p.id);
              return (
                <div key={p.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.1)", padding: "8px 0" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <b style={{ fontWeight: 600 }}>{p.name}</b>
                      <span className="c-m" style={{ display: "block" }}>
                        {[ms.length ? `${ms.length} ${ms.length === 1 ? "milestone" : "milestones"}` : "No milestones", p.target_date ? "target " + app.L(p.target_date) : ""].filter(Boolean).join(", ")}
                      </span>
                    </span>
                    <button type="button" className="c-gho" aria-expanded={on} onClick={() => setEdit(on ? "" : p.id)}>
                      {on ? "Close" : "Edit"}
                    </button>
                  </div>
                  {on && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 14, padding: "10px 0 14px" }}>
                      <TextBox bold label="Project name" value={p.name} onSave={(v) => v.trim() && app.do([update("project", p.id, { name: v.trim() })])} />
                      <TextBox label="What it is for" ph="What it is for, in one line" value={p.objective || ""} onSave={(v) => app.do([update("project", p.id, { objective: v.trim() })])} />
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
                        <Field f={{ label: "Started by", type: "select", value: p.origin || "", options: [{ v: "", l: "Not set" }, { v: "proactive", l: "Us" }, { v: "requested", l: "The business" }], set: (v: string) => app.do([update("project", p.id, { origin: v || null })]) }} />
                        <Field f={{ label: "For", type: "select", value: p.spoc_id || "", options: [{ v: "", l: "Nobody yet" }, ...live.map((s) => ({ v: s.id, l: s.name }))], set: (v: string) => app.do([update("project", p.id, { spoc_id: v || null })]) }} />
                        <Field f={{ label: "Target date", type: "date", value: p.target_date || "", set: (v: string) => app.do([update("project", p.id, { target_date: v || null })]) }} />
                      </div>
                      <h3 className="c-h3">Milestones</h3>
                      {ms.map((m: Row) => (
                        <div key={m.id} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 150px 36px", gap: 8, alignItems: "end" }}>
                          <TextBox label="Milestone" value={m.name} onSave={(v) => v.trim() && app.do([update("milestone", m.id, { name: v.trim() })])} />
                          <Field f={{ label: "", type: "date", value: m.date || "", set: (v: string) => app.do([update("milestone", m.id, { date: v || null })]) }} />
                          <button type="button" className="c-gho" aria-label={`Remove milestone ${m.name}`} style={{ padding: 0, width: 36 }} onClick={() => app.do([remove("milestone", m.id)])}>
                            ×
                          </button>
                        </div>
                      ))}
                      <Adder label="Add a milestone" btn="Add" onAdd={(name) => app.do([insert("milestone", { project_id: p.id, name, date: null, done_at: null, sort_order: ms.length + 1 })])} />
                      <button type="button" className="c-gho" style={{ alignSelf: "flex-start", marginLeft: -12 }} onClick={() => { setEdit(""); app.do([update("project", p.id, { archived_at: new Date().toISOString() })]); }}>
                        Archive this project
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <Adder label="Add a project" btn="Add project" onAdd={(name) => { const w = insert("project", { name, objective: "", owner_id: app.me?.id || null, status: "active", priority: "med", pinned: false }); app.do([w]); setEdit(w.row!.id); }} />
        </section>

        <div style={{ flex: "1 1 460px", minWidth: 0, display: "flex", flexDirection: "column", gap: 20 }}>
          <section className="c-sf" style={CARD}>
            <h2 className="c-h2">Consumers</h2>
            <p className="c-m">The people and teams your work is for.</p>
            <div style={{ maxHeight: 520, overflowY: "auto" }}>
              {live.map((s) => (
                <div key={s.id} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr) auto", gap: 8, padding: "6px 0", alignItems: "center" }}>
                  <TextBox bold label="Consumer" value={s.name} onSave={(v) => v.trim() && app.do([update("spoc", s.id, { name: v.trim() })])} />
                  <TextBox label={`Function of ${s.name}`} ph="Function" value={s.function || ""} onSave={(v) => app.do([update("spoc", s.id, { function: v.trim() })])} />
                  <button type="button" className="c-gho" onClick={() => app.do([update("spoc", s.id, { active: false })])}>
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <Adder label="Add a consumer" btn="Add consumer" onAdd={(name) => app.do([insert("spoc", { name, function: "", team: "", active: true })])} />
          </section>
          {past.length > 0 && (
            <section className="c-sf" style={CARD}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <h2 className="c-h2">Removed</h2>
                <button type="button" className="c-gho" aria-expanded={gone} onClick={() => setGone(!gone)}>
                  {gone ? "Hide" : `Show ${past.length}`}
                </button>
              </div>
              {gone && past.map((x) => (
                <div key={x.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                  <span>{x.name}</span>
                  <button type="button" className="c-gho" onClick={x.back}>
                    Bring back
                  </button>
                </div>
              ))}
            </section>
          )}
          <section className="c-sf" style={CARD}>
            <h2 className="c-h2">You</h2>
            <p>Signed in{data.email ? ` as ${data.email}` : ""}. The day starts and ends on India time.</p>
            <button
              type="button"
              className="c-sec"
              style={{ alignSelf: "flex-start" }}
              onClick={async () => {
                await app.queue;
                await createClient().auth.signOut();
                window.location.href = "/login";
              }}
            >
              Sign out
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
