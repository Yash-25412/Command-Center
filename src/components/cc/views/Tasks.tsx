"use client";

import { Fragment } from "react";
import { css } from "../css";
import { Rows } from "./Rows";
import { TaskSheet } from "./TaskSheet";

export function Tasks({ v }: { v: any }) {
  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-start" }}>
        {!!v.showList && (
          <>
            <section className="c-sf" aria-label="Your tasks" style={{ flex: "1 1 340px", maxWidth: "100%", minWidth: 0, boxSizing: "border-box", display: "flex", flexDirection: "column", overflow: "hidden", height: `${v.paneH}` }}>
              <div style={{ padding: "16px 16px 10px", display: "flex", flexDirection: "column", gap: 10 }}>
                <div className="c-seg" role="group" aria-label="Show">
                  {v.spans.map((v: any, iV: number) => (
                    <Fragment key={v?.id ?? iV}>
                      <button className="c-si" type="button" onClick={v.pick} aria-pressed={v.on} style={{ flex: 1, ...css(v.look) }}>
                        {v.label}
                      </button>
                    </Fragment>
                  ))}
                </div>
                <input className="c-fld" type="search" aria-label="Find a task, person or project" value={v.find} onChange={v.setFind} placeholder="Find a task, person or project" style={{ width: "100%", height: 44, padding: "0 14px" }} />
                {!!v.isStat && (
                  <>
                    <div role="group" aria-label="Status" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 4 }}>
                      {v.stats.map((x: any, iX: number) => (
                        <Fragment key={x?.id ?? iX}>
                          <button className="hv" type="button" onClick={x.pick} aria-pressed={x.on} aria-label={x.aria} style={{ minWidth: 0, height: 52, padding: "0 4px", border: 0, borderRadius: 12, background: "transparent", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1, ...css(x.look) }}>
                            <b style={{ fontSize: 16, fontWeight: 600, lineHeight: 1.2, fontVariantNumeric: "tabular-nums", color: `${x.nc}` }}>
                              {x.n}
                            </b>
                            <i style={{ fontStyle: "normal", fontSize: 12, fontWeight: 500, whiteSpace: "nowrap" }}>
                              {x.label}
                            </i>
                          </button>
                        </Fragment>
                      ))}
                    </div>
                  </>
                )}
              </div>
              <div className="sc" style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0 8px 24px" }}>
                {v.groups.map((g: any, iG: number) => (
                  <Fragment key={g?.id ?? iG}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 1, paddingTop: 10 }}>
                      <h2 className="c-h3" style={{ padding: "2px 12px 4px", color: `${g.color}` }}>
                        {g.label}
                      </h2>
                      <Rows items={g.items} />
                      {!!g.more && (
                        <>
                          <button className="c-gho" type="button" onClick={g.showMore} style={{ fontSize: 13 }}>
                            {g.more}
                          </button>
                        </>
                      )}
                    </div>
                  </Fragment>
                ))}
                {!!v.noHits && (
                  <>
                    <p className="c-m" style={{ padding: "16px 12px" }}>
                      {v.noHitText}
                    </p>
                  </>
                )}
              </div>
            </section>
          </>
        )}
        {!!v.showSheet && (
          <>
            <div style={{ flex: "999 1 620px", minWidth: 0, display: "flex", flexDirection: "column", gap: 10 }}>
              {!!v.narrow && (
                <>
                  <button className="c-gho" type="button" onClick={v.backToList} style={{ alignSelf: "flex-start", paddingLeft: 0, gap: 6 }}>
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
                      <path d="M11 3.5 5.5 9l5.5 5.5" />
                    </svg>
                    All tasks
                  </button>
                </>
              )}
              <section className="c-sf" aria-label="Task" style={{ boxSizing: "border-box", display: "flex", flexDirection: "column", overflow: "hidden", height: `${v.paneH}` }}>
                <TaskSheet v={v} />
              </section>
            </div>
          </>
        )}
      </div>
    </>
  );
}
