"use client";

import { Fragment } from "react";
import { css } from "../css";
import { Field, LinkChip, ProblemEdit, TitleEdit } from "./Inputs";

export function TaskSheet({ v }: { v: any }) {
  return (
    <>
      <header style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: "14px 24px", padding: "24px 24px 20px 28px" }}>
        <div style={{ flex: "1 1 320px", minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
          <TitleEdit v={v} />
          <p className="c-m">
            {v.cur.meta}
          </p>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {!!v.cur.canDone && (
            <>
              <button className="c-pri" type="button" onClick={v.markDone}>
                {v.cur.doneLabel}
              </button>
            </>
          )}
          <button className="c-sec" type="button" onClick={v.toggleDet} aria-expanded={v.details}>
            {v.detLabel}
          </button>
          {!!v.modal && (
            <>
              <button className="c-sec" type="button" onClick={v.close} aria-label="Close" style={{ width: 44, padding: 0 }}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
                  <path d="M4.5 4.5l9 9M13.5 4.5l-9 9" />
                </svg>
              </button>
            </>
          )}
        </div>
      </header>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 14px", padding: "0 28px 20px" }}>
        <div className="sg c-seg" role="group" aria-label="Stage" style={{ ...css(v.sgW) }}>
          {v.cur.path.map((g: any, iG: number) => (
            <Fragment key={g?.id ?? iG}>
              <button className="c-si" type="button" onClick={g.pick} aria-pressed={g.on} style={{ ...css(v.sgB), ...css(g.look) }}>
                {g.label}
              </button>
            </Fragment>
          ))}
        </div>
        <div className="sg" role="group" aria-label="Held up or dropped" style={{ display: "inline-flex", gap: 2, ...css(v.sgW) }}>
          {v.cur.side.map((g: any, iG: number) => (
            <Fragment key={g?.id ?? iG}>
              <button className="c-si" type="button" onClick={g.pick} aria-pressed={g.on} style={{ ...css(v.sgB), ...css(g.look) }}>
                {g.label}
              </button>
            </Fragment>
          ))}
        </div>
      </div>
      <div className="sc box" style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: "0 28px 28px", display: "flex", flexDirection: "column", gap: 28 }}>
        {!!v.details && (
          <>
            <div style={{ background: "rgba(255,255,255,0.035)", borderRadius: 16, padding: 18, display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(190px, 100%), 1fr))", gap: 14 }}>
                {v.fields.map((f: any, iF: number) => (
                  <Fragment key={f?.id ?? iF}>
                    <Field f={f} />
                  </Fragment>
                ))}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                {v.cur.links.map((k: any, iK: number) => (
                  <Fragment key={k?.id ?? iK}>
                    <LinkChip k={k} />
                  </Fragment>
                ))}
                <form onSubmit={v.addLink}>
                  <input className="c-fld" aria-label="Paste a link" value={v.link} onChange={v.setLink} placeholder="Paste a link" style={{ width: 180, height: 44, padding: "0 14px" }} />
                </form>
                <form onSubmit={v.addStep}>
                  <input className="c-fld" aria-label="Add a step" value={v.stepText} onChange={v.setStep} placeholder="Add a step" style={{ width: 180, height: 44, padding: "0 14px" }} />
                </form>
                <button className="c-gho" type="button" onClick={v.remove} style={{ color: "#ff8c8f", marginLeft: "auto" }}>
                  Delete task
                </button>
              </div>
            </div>
          </>
        )}
        {!!v.hasPast && (
          <>
            <form onSubmit={v.past.save} aria-label={v.past.title} style={{ background: "rgba(255,255,255,0.035)", borderRadius: 16, padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: 14 }}>
                <div style={{ flex: "1 1 260px", display: "flex", flexDirection: "column", gap: 2 }}>
                  <h3 className="c-h2" style={{ fontSize: 16 }}>
                    {v.past.title}
                  </h3>
                  <p className="c-m">
                    {v.past.sub}
                  </p>
                </div>
                {!!v.past.dates && (
                  <>
                    <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, color: "#aeb5bc", flex: "1 1 170px", maxWidth: 240 }}>
                      First due date
                      <input className="c-fld" type="date" max={v.today} value={v.past.from} onChange={v.past.setFrom} style={{ width: "100%", minWidth: 0, height: 40, padding: "0 10px", fontSize: 13 }} />
                    </label>
                    <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, color: "#aeb5bc", flex: "1 1 170px", maxWidth: 240 }}>
                      Last due date, if it stopped
                      <input className="c-fld" type="date" max={v.today} value={v.past.to} onChange={v.past.setTo} style={{ width: "100%", minWidth: 0, height: 40, padding: "0 10px", fontSize: 13 }} />
                    </label>
                  </>
                )}
              </div>
              {!!v.past.any && (
                <>
                  <div className="sq" data-past style={{ maxHeight: 292, overflowY: "auto", margin: "0 -8px", padding: "0 8px" }}>
                    <div className="pr ph" style={{ padding: "0 0 6px" }}>
                      <span></span>
                      <span className="c-m">
                        {v.past.dueHead}
                      </span>
                      <span className="c-m">
                        Delivered on
                      </span>
                      <span className="c-m">
                        Started on, if known
                      </span>
                      <span className="c-m">
                        Result
                      </span>
                    </div>
                    {v.pRows.map((r: any, iR: number) => (
                      <Fragment key={r?.id ?? iR}>
                        <div className={`pr ${r.cls}`} style={{ ...css(r.fade), padding: "5px 0", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                          {!!r.tickable && (
                            <>
                              <button className="tk" type="button" onClick={r.tick} aria-pressed={r.on} aria-label={`Log ${r.label}`} style={{ width: 36, height: 40, marginLeft: -8, padding: 0, border: 0, background: "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                <span aria-hidden="true" style={{ flex: "none", width: 20, height: 20, boxSizing: "border-box", borderRadius: 99, border: "1.5px solid #7f8992", ...css(r.ring) }}></span>
                              </button>
                              <span style={{ fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>
                                {r.when}
                              </span>
                            </>
                          )}
                          {!!r.asked && (
                            <>
                              <span></span>
                              <input className="c-fld" type="date" max={v.today} aria-label={`Asked for, ${r.label}`} value={r.due} onChange={r.setDue} style={{ width: "100%", minWidth: 0, height: 40, padding: "0 10px", fontSize: 13 }} />
                            </>
                          )}
                          <input className="c-fld" type="date" max={v.today} aria-label={`Delivered on, ${r.label}`} value={r.done} onChange={r.setDone} disabled={r.off} style={{ width: "100%", minWidth: 0, height: 40, padding: "0 10px", fontSize: 13 }} />
                          <input className="p4 c-fld" type="date" max={v.today} aria-label={`Started on, ${r.label}`} value={r.began} onChange={r.setBegan} disabled={r.off} style={{ width: "100%", minWidth: 0, height: 40, padding: "0 10px", fontSize: 13 }} />
                          <span style={{ fontSize: 13, fontWeight: 500, color: `${r.rc}` }}>
                            {r.res}
                          </span>
                        </div>
                      </Fragment>
                    ))}
                  </div>
                </>
              )}
              {!!v.past.asked && (
                <>
                  <button className="c-sec" type="button" onClick={v.past.addRow} style={{ alignSelf: "flex-start" }}>
                    Add another run
                  </button>
                </>
              )}
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                <button className="tk" type="button" onClick={v.past.setEnd} aria-pressed={v.past.end} style={{ flex: "1 1 260px", display: "flex", alignItems: "center", gap: 10, minHeight: 44, padding: 0, border: 0, background: "transparent", color: "inherit", textAlign: "left" }}>
                  <span aria-hidden="true" style={{ flex: "none", width: 20, height: 20, boxSizing: "border-box", borderRadius: 99, border: "1.5px solid #7f8992", ...css(v.past.endRing) }}></span>
                  <b style={{ fontWeight: 500 }}>
                    It has stopped. Do not repeat it any more.
                  </b>
                </button>
                <button className="c-gho" type="button" onClick={v.past.stop}>
                  Cancel
                </button>
                <button className="c-pri" type="submit" disabled={v.past.none}>
                  {v.past.btn}
                </button>
              </div>
            </form>
          </>
        )}
        <div className="tri" style={{ display: "grid", gap: 28 }}>
          <section style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div aria-hidden="true" style={{ display: "flex", alignItems: "center", gap: 0, height: 12 }}>
                <span style={{ flex: "none", width: 12, height: 12, borderRadius: 99, background: "#dce8ef" }}></span>
                <span className="ln" style={{ flex: 1, height: 2, background: "#dce8ef" }}></span>
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
                  Before
                </h3>
                <span className="c-m">
                  {v.cur.started}
                </span>
              </div>
            </div>
            <ProblemEdit v={v} />
            {!!v.cur.hasSteps && (
              <>
                <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 8, paddingBottom: 2 }}>
                    <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
                      Steps
                    </h3>
                    <span className="c-m">
                      {v.cur.stepNote}
                    </span>
                  </div>
                  {v.cur.steps.map((r: any, iR: number) => (
                    <Fragment key={r?.id ?? iR}>
                      <button className="hv tk" type="button" onClick={r.tick} aria-pressed={r.done} aria-label={r.label} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 44, margin: "0 -10px", padding: "6px 10px", border: 0, borderRadius: 10, background: "transparent", textAlign: "left", color: `${r.color}` }}>
                        <span style={{ flex: "none", width: 20, height: 20, boxSizing: "border-box", borderRadius: 99, border: "1.6px solid #7f8992", display: "flex", alignItems: "center", justifyContent: "center", color: "#07080a", ...css(r.ring) }}></span>
                        <b style={{ fontWeight: 500, textWrap: "pretty" }}>
                          {r.text}
                        </b>
                      </button>
                    </Fragment>
                  ))}
                </div>
              </>
            )}
          </section>
          <section style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div aria-hidden="true" style={{ display: "flex", alignItems: "center", gap: 0, height: 12 }}>
                <span style={{ flex: "none", width: 12, height: 12, borderRadius: 99, background: "#dce8ef" }}></span>
                <span className="ln" style={{ flex: 1, height: 2, background: `${v.cur.afterLine}` }}></span>
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
                  What happened
                </h3>
                <span className="c-m">
                  {v.cur.latest}
                </span>
              </div>
            </div>
            {!!v.cur.hasRuns && (
              <>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {!!v.moreRuns && (
                    <>
                      <button className="c-gho" type="button" onClick={v.showRuns} style={{ alignSelf: "flex-start", marginLeft: -10, padding: "0 10px", fontSize: 13 }}>
                        {v.moreRunsText}
                      </button>
                    </>
                  )}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                    {v.cur.runs.map((r: any, iR: number) => (
                      <Fragment key={r?.id ?? iR}>
                        <button type="button" onClick={r.pick} title={r.label} aria-label={r.label} style={{ minWidth: 36, height: 36, padding: "0 8px", border: 0, borderRadius: 9, fontSize: 13, fontWeight: 500, fontVariantNumeric: "tabular-nums", ...css(r.look) }}>
                          {r.d}
                        </button>
                      </Fragment>
                    ))}
                  </div>
                  {!!v.runPicked && (
                    <>
                      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0 4px" }}>
                        <span style={{ flex: "1 1 160px", fontSize: 13, fontWeight: 500 }}>
                          {v.runText}
                        </span>
                        <button className="c-gho" type="button" onClick={v.runDrop} style={{ padding: "0 10px", fontSize: 13, color: "#ff8c8f" }}>
                          Remove run
                        </button>
                        <button className="c-gho" type="button" onClick={v.runShut} style={{ padding: "0 10px", fontSize: 13 }}>
                          Close
                        </button>
                      </div>
                    </>
                  )}
                  <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "4px 12px" }}>
                    <p className="c-m">
                      {v.cur.runNote}
                    </p>
                    {!!v.canPast && (
                      <>
                        <button className="c-sec" type="button" onClick={v.pastOpen}>
                          {v.pastLabel}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </>
            )}
            {!!v.cur.hasPanel && (
              <>
                <div style={{ borderRadius: 14, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 12, ...css(v.cur.pLook) }}>
                  <p style={{ margin: 0, textWrap: "pretty" }}>
                    {v.cur.pText}
                  </p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {v.cur.pActs.map((x: any, iX: number) => (
                      <Fragment key={x?.id ?? iX}>
                        {!!x.pri && (
                          <>
                            <button className="c-pri" type="button" onClick={x.go} style={{ padding: "0 16px" }}>
                              {x.label}
                            </button>
                          </>
                        )}
                        {!!x.sec && (
                          <>
                            <button className="c-sec" type="button" onClick={x.go}>
                              {x.label}
                            </button>
                          </>
                        )}
                      </Fragment>
                    ))}
                  </div>
                </div>
              </>
            )}
            {!!v.cur.hasAsk && (
              <>
                <form onSubmit={v.cur.aq.send} style={{ borderRadius: 14, padding: 16, display: "flex", flexDirection: "column", gap: 14, background: "rgba(220,232,239,0.04)", boxShadow: "inset 0 0 0 1px rgba(220,232,239,0.28)" }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 8, fontWeight: 500 }}>
                    {v.cur.aq.title}
                    <input className="c-fld" value={v.cur.aq.text} onChange={v.cur.aq.set} placeholder={v.cur.aq.ph} style={{ width: "100%", height: 46, padding: "0 14px", fontSize: 15, fontWeight: 400 }} />
                  </label>
                  {!!v.cur.aq.hasPicks && (
                    <>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: -6 }}>
                        {v.cur.aq.picks.map((x: any, iX: number) => (
                          <Fragment key={x?.id ?? iX}>
                            <button className="c-gho" type="button" onClick={x.go} aria-pressed={x.on} style={{ ...css(x.look) }}>
                              {x.x}
                            </button>
                          </Fragment>
                        ))}
                      </div>
                    </>
                  )}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
                    {v.cur.aq.sels.map((f: any, iF: number) => (
                      <Fragment key={f?.id ?? iF}>
                        <Field f={f} />
                      </Fragment>
                    ))}
                  </div>
                  <p className="c-m">
                    {v.cur.aq.note}
                  </p>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button className="c-pri" type="submit">
                      {v.cur.aq.btn}
                    </button>
                    <button className="c-gho" type="button" onClick={v.cur.aq.stop}>
                      Cancel
                    </button>
                  </div>
                </form>
              </>
            )}
            <form onSubmit={v.send} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", gap: 6 }}>
                <input className="c-fld" aria-label="Add an update" value={v.draft} onChange={v.setDraft} placeholder="Sent to Nitin, chase Mon" style={{ flex: 1, minWidth: 0, height: 48, padding: "0 16px", fontSize: 15 }} />
                <button className="c-sec" type="submit" style={{ height: 48 }}>
                  Log
                </button>
              </div>
              {!!v.reads && (
                <>
                  <p style={{ margin: 0, paddingLeft: 16, fontSize: 13, color: "#e9c38a" }}>
                    {v.reads}
                  </p>
                </>
              )}
            </form>
            <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column" }}>
              {v.cur.log.map((m: any, iM: number) => (
                <Fragment key={m?.id ?? iM}>
                  <li style={{ display: "grid", gridTemplateColumns: "56px minmax(0, 1fr)", gap: 12, padding: "11px 0", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
                    <span style={{ fontSize: 13, color: "#aeb5bc", paddingTop: 1, fontVariantNumeric: "tabular-nums" }}>
                      {m.when}
                    </span>
                    <div>
                      <p style={{ margin: 0, textWrap: "pretty" }}>
                        {m.text}
                      </p>
                      <p className="c-m">
                        {m.who}
                        {" "}
                        <span style={{ color: `${m.tagColor}`, marginLeft: 6 }}>
                          {m.tag}
                        </span>
                      </p>
                    </div>
                  </li>
                </Fragment>
              ))}
            </ol>
          </section>
          <section style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div aria-hidden="true" style={{ display: "flex", alignItems: "center", gap: 0, height: 12 }}>
                <span style={{ flex: "none", width: 12, height: 12, borderRadius: 99, ...css(v.cur.afterDot) }}></span>
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>
                  After
                </h3>
                <span className="c-m"></span>
              </div>
            </div>
            {!!v.cur.impact && (
              <>
                <p style={{ margin: 0, fontSize: 18, lineHeight: 1.45, letterSpacing: "-0.01em", textWrap: "pretty", paddingTop: 6 }}>
                  {v.cur.impact}
                </p>
              </>
            )}
            {!!v.cur.hasDelta && (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 20, fontWeight: 600, letterSpacing: "-0.02em" }}>
                  <span style={{ color: "#aeb5bc" }}>
                    {v.cur.dFrom}
                  </span>
                  <span aria-label="to" style={{ color: "#9dd3c8", display: "flex" }}>
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
                      <path d="M3 9h12M10.5 4.5 15 9l-4.5 4.5" />
                    </svg></span>
                  <span style={{ color: "#9dd3c8" }}>
                    {v.cur.dTo}
                  </span>
                </div>
              </>
            )}
            {!!v.cur.deltaOne && (
              <>
                <p style={{ margin: 0, fontSize: 20, fontWeight: 600, letterSpacing: "-0.02em", color: "#9dd3c8" }}>
                  {v.cur.deltaOne}
                </p>
              </>
            )}
            {!!v.cur.noImpact && (
              <>
                <p style={{ margin: 0, paddingTop: 6, color: "#aeb5bc", textWrap: "pretty" }}>
                  {v.cur.wait}
                </p>
              </>
            )}
            {!!v.cur.canWrite && (
              <>
                <button className="c-gho" type="button" onClick={v.cur.write} style={{ alignSelf: "flex-start", marginLeft: -12, fontSize: 13 }}>
                  {v.cur.writeLabel}
                </button>
              </>
            )}
            {!!v.closing && (
              <>
                <form onSubmit={v.save} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 8, fontWeight: 500 }}>
                    What is different now?
                    <textarea className="c-fld" value={v.iText} onChange={v.setI} rows={3} placeholder="One line, in plain words" style={{ padding: "12px 14px", fontSize: 15, lineHeight: 1.45, resize: "none", fontWeight: 400, boxShadow: "inset 0 0 0 1.5px rgba(157,211,200,0.55)" }}>
                    </textarea>
                  </label>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, color: "#aeb5bc" }}>
                      From, if any
                      <input className="c-fld" value={v.iFrom} onChange={v.setF} placeholder="7 days" style={{ width: "100%", padding: "0 14px", height: 44, fontSize: 14 }} />
                    </label>
                    <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, color: "#aeb5bc" }}>
                      To
                      <input className="c-fld" value={v.iTo} onChange={v.setT} placeholder="1 click" style={{ width: "100%", padding: "0 14px", height: 44, fontSize: 14 }} />
                    </label>
                  </div>
                  {!!v.askDone && (
                    <>
                      <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, color: "#aeb5bc" }}>
                        Done on
                        <input className="c-fld" type="date" max={v.today} value={v.iDone} onChange={v.setID} style={{ width: "100%", padding: "0 14px", height: 44, fontSize: 14 }} />
                      </label>
                    </>
                  )}
                  <button className="c-pri" type="submit">
                    Save impact
                  </button>
                  {!!v.canLater && (
                    <>
                      <button className="c-gho" type="button" onClick={v.later}>
                        {v.laterText}
                      </button>
                    </>
                  )}
                  <button className="c-gho" type="button" onClick={v.notYet}>
                    Cancel
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
