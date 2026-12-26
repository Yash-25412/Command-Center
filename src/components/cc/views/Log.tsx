"use client";

import { Fragment } from "react";
import { css } from "../css";

export function Log({ v }: { v: any }) {
  return (
    <>
      <div className="c-sf" style={{ padding: "22px 28px", display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12 }}>
          <div className="c-seg" role="group" aria-label="Whose updates" style={{ flexWrap: "wrap" }}>
            {v.logWhos.map((v: any, iV: number) => (
              <Fragment key={v?.id ?? iV}>
                <button className="c-si" type="button" onClick={v.pick} aria-pressed={v.on} style={{ ...css(v.look) }}>
                  {v.label}
                </button>
              </Fragment>
            ))}
          </div>
          <input className="c-fld" type="search" aria-label="Find an update" value={v.logFind} onChange={v.setLF} placeholder="Find an update" style={{ flex: "0 1 260px", minWidth: 0, height: 50, padding: "0 14px" }} />
        </div>
        {v.lgDays.map((g: any, iG: number) => (
          <Fragment key={g?.id ?? iG}>
            <div style={{ display: "grid", gridTemplateColumns: "72px minmax(0, 1fr)", gap: 20, padding: "16px 0", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
              <span style={{ fontWeight: 600 }}>
                {g.d}
              </span>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {g.items.map((l: any, iL: number) => (
                  <Fragment key={l?.id ?? iL}>
                    <div>
                      <p style={{ margin: 0, textWrap: "pretty" }}>
                        {l.text}
                      </p>
                      <p className="c-m">
                        {l.sub}
                        {!!l.dec && (
                          <>
                            <span style={{ color: "#9dd3c8", marginLeft: 8 }}>
                              Decision
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </Fragment>
                ))}
              </div>
            </div>
          </Fragment>
        ))}
        {!!v.noLg && (
          <>
            <p className="c-m">
              No update matches that.
            </p>
          </>
        )}
      </div>
    </>
  );
}
