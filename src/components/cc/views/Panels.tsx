"use client";

import { Fragment } from "react";
import { css } from "../css";

export function Reminders({ v }: { v: any }) {
  return (
    <>
      <section className="c-sf" style={{ flex: "1 1 320px", minWidth: 0, boxSizing: "border-box", padding: "20px 12px 0", display: "flex", flexDirection: "column", gap: 12, ...css(v.panelS) }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, padding: "0 12px" }}>
          <h2 className="c-h2">
            Reminders
          </h2>
          <span className="c-m">
            {v.remCount}
          </span>
        </header>
        <form onSubmit={v.addR} style={{ display: "flex", gap: 6, padding: "0 12px" }}>
          <input className="c-fld" aria-label="Add a reminder" value={v.rText} onChange={v.setR} placeholder="Ask Vinay for the format on Mon" style={{ flex: 1, minWidth: 0, height: 44, padding: "0 14px" }} />
          <button className="c-sec" type="submit" aria-label="Add a reminder" style={{ width: 44, padding: 0 }}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
              <path d="M9 3.5v11M3.5 9h11" />
            </svg>
          </button>
        </form>
        <div className="sq" data-list style={{ flex: 1, minHeight: 0, overflowY: "auto", marginRight: -8, padding: "0 8px 16px 0", display: "flex", flexDirection: "column", gap: 8 }}>
          {v.remGroups.map((g: any, iG: number) => (
            <Fragment key={g?.id ?? iG}>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <h3 className="c-h3" style={{ padding: "4px 12px 2px", color: `${g.color}` }}>
                  {g.label}
                </h3>
                {g.items.map((r: any, iR: number) => (
                  <Fragment key={r?.id ?? iR}>
                    <div className="hv" style={{ display: "flex", alignItems: "center", borderRadius: 12 }}>
                      <button className="tk" type="button" onClick={r.tick} aria-label={r.label} aria-pressed={r.done} style={{ flex: "none", width: 44, height: 48, padding: 0, border: 0, background: "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <span style={{ width: 20, height: 20, boxSizing: "border-box", borderRadius: 99, border: "1.6px solid #7f8992", display: "flex", alignItems: "center", justifyContent: "center", color: "#07080a", ...css(r.ring) }}></span>
                      </button>
                      <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", padding: "7px 0" }}>
                        <span style={{ fontWeight: 500, color: `${r.color}`, textDecoration: `${r.deco}`, textWrap: "pretty" }}>
                          {r.text}
                        </span>
                        {!!r.link && (
                          <>
                            <span className="c-m">
                              {r.link}
                            </span>
                          </>
                        )}
                      </span>
                      <span style={{ flex: "none", fontSize: 13, color: "#aeb5bc", padding: "0 12px" }}>
                        {r.date}
                      </span>
                      {!!r.canPush && (
                        <>
                          <button className="c-gho" type="button" onClick={r.push} style={{ padding: "0 10px", fontSize: 13 }}>
                            +1 day
                          </button>
                        </>
                      )}
                      <button className="c-gho" type="button" onClick={r.drop} aria-label={r.dropLabel} title="Remove" style={{ width: 36, padding: 0 }}>
                        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
                          <path d="M4.5 4.5l9 9M13.5 4.5l-9 9" />
                        </svg>
                      </button>
                    </div>
                  </Fragment>
                ))}
              </div>
            </Fragment>
          ))}
        </div>
      </section>
    </>
  );
}

export function Notes({ v }: { v: any }) {
  return (
    <>
      <section className="c-sf" style={{ flex: "1 1 320px", minWidth: 0, boxSizing: "border-box", padding: "20px 12px 0", display: "flex", flexDirection: "column", gap: 12, ...css(v.panelS) }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, padding: "0 12px" }}>
          <h2 className="c-h2">
            Inbox
          </h2>
          <span className="c-m">
            {v.noteCount}
          </span>
        </header>
        <form onSubmit={v.addN} style={{ display: "flex", gap: 6, padding: "0 12px" }}>
          <input className="c-fld" aria-label="Add a note" value={v.nText} onChange={v.setN} placeholder="Note anything, sort it later" style={{ flex: 1, minWidth: 0, height: 44, padding: "0 14px" }} />
          <button className="c-sec" type="submit" aria-label="Add a note" style={{ width: 44, padding: 0 }}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
              <path d="M9 3.5v11M3.5 9h11" />
            </svg>
          </button>
        </form>
        <div className="sq" data-list style={{ flex: 1, minHeight: 0, overflowY: "auto", marginRight: -8, padding: "0 8px 16px 0", display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {v.noteRows.map((n: any, iN: number) => (
              <Fragment key={n?.id ?? iN}>
                <div className="hv" style={{ borderRadius: 12, padding: "10px 12px 4px" }}>
                  <p style={{ margin: 0, fontWeight: 500, textWrap: "pretty" }}>
                    {n.text}
                  </p>
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0 2px", marginLeft: -10 }}>
                    <button className="c-gho" type="button" onClick={n.task} style={{ padding: "0 10px", fontSize: 13, color: "#dce8ef" }}>
                      Make it a task
                    </button>
                    <button className="c-gho" type="button" onClick={n.remind} style={{ padding: "0 10px", fontSize: 13 }}>
                      Remind me
                    </button>
                    <button className="c-gho" type="button" onClick={n.drop} style={{ padding: "0 10px", fontSize: 13 }}>
                      Drop
                    </button>
                    <span style={{ marginLeft: "auto", fontSize: 13, color: "#aeb5bc" }}>
                      {n.when}
                    </span>
                  </div>
                </div>
              </Fragment>
            ))}
            {!!v.noNotes && (
              <>
                <p className="c-m" style={{ padding: "8px 12px" }}>
                  Nothing waiting. Everything has a home.
                </p>
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

export function WaitingOn({ v }: { v: any }) {
  return (
    <>
      <section className="c-sf" style={{ flex: "1 1 260px", minWidth: 0, boxSizing: "border-box", padding: "20px 12px 0", display: "flex", flexDirection: "column", gap: 12, ...css(v.panelS) }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, padding: "0 12px" }}>
          <h2 className="c-h2">
            Waiting on
          </h2>
          <span className="c-m">
            {v.waitCount}
          </span>
        </header>
        <div className="sq" data-list style={{ flex: 1, minHeight: 0, overflowY: "auto", marginRight: -8, padding: "0 8px 16px 0", display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {v.waiting.map((w: any, iW: number) => (
              <Fragment key={w?.id ?? iW}>
                <button className="hv" type="button" onClick={w.open} style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, textAlign: "left", border: 0, background: "transparent", borderRadius: 12, padding: "10px 12px" }}>
                  <span style={{ minWidth: 0, display: "flex", flexDirection: "column" }}>
                    <span style={{ fontWeight: 500 }}>
                      {w.title}
                    </span>
                    <span className="c-m">
                      {w.sub}
                    </span></span>
                  <span style={{ flex: "none", fontSize: 13, color: `${w.color}`, paddingTop: 1 }}>
                    {w.date}
                  </span>
                </button>
              </Fragment>
            ))}
            {!!v.noWait && (
              <>
                <p className="c-m" style={{ padding: "8px 12px" }}>
                  Nobody owes you anything.
                </p>
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
