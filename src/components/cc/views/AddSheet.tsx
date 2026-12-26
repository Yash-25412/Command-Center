"use client";

import { Fragment } from "react";
import { css } from "../css";
import { Field } from "./Inputs";

export function AddSheet({ v }: { v: any }) {
  return (
    <>
      <div style={{ position: "fixed", inset: 0, zIndex: 90, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "clamp(12px, 9vh, 90px) 14px 14px", boxSizing: "border-box", background: "rgba(7,8,10,0.74)" }}>
        <form className="pop c-sf" role="dialog" aria-modal="true" aria-label="Add something" onSubmit={v.create} style={{ background: "#0e1013", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.18), 0 40px 100px rgba(0,0,0,0.6)", width: "100%", maxWidth: 640, maxHeight: "100%", overflowY: "auto", boxSizing: "border-box", padding: "24px 26px", display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
            <div className="c-seg" role="group" aria-label="What is it">
              {v.kinds.map((v: any, iV: number) => (
                <Fragment key={v?.id ?? iV}>
                  <button className="c-si" type="button" onClick={v.pick} aria-pressed={v.on} style={{ ...css(v.look) }}>
                    {v.label}
                  </button>
                </Fragment>
              ))}
            </div>
            <button className="c-gho" type="button" onClick={v.stopAdd} aria-label="Close" style={{ width: 44, padding: 0 }}>
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
                <path d="M4.5 4.5l9 9M13.5 4.5l-9 9" />
              </svg>
            </button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 8, fontWeight: 500 }}>
              {v.aAsk}
              <input className="c-fld" value={v.aTitle} onChange={v.setA} placeholder={v.aHint} style={{ width: "100%", height: 54, padding: "0 16px", fontSize: 17, fontWeight: 400 }} />
            </label>
            <p className="c-m" style={{ paddingLeft: 16 }}>
              {v.aRead}
            </p>
          </div>
          {!!v.aTask && (
            <>
              <label style={{ display: "flex", flexDirection: "column", gap: 8, fontWeight: 500 }}>
                What is the problem today?
                <textarea className="c-fld" rows={2} value={v.aProblem} onChange={v.setAP} placeholder="What hurts, and for whom?" style={{ width: "100%", padding: "14px 16px", fontSize: 15, lineHeight: 1.45, resize: "none", fontWeight: 400 }}>
                </textarea>
              </label>
              {!!v.aMore && (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))", gap: 14 }}>
                    {v.aFields.map((f: any, iF: number) => (
                      <Fragment key={f?.id ?? iF}>
                        <Field f={f} />
                      </Fragment>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button className="c-pri" type="submit">
              {v.aBtn}
            </button>
            {!!v.aTask && (
              <>
                <button className="c-gho" type="button" onClick={v.toggleMore} aria-expanded={v.aMore}>
                  {v.aMoreLabel}
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </>
  );
}
