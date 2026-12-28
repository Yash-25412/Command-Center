"use client";

import { Fragment } from "react";
import { css } from "../css";

export function Rows({ items }: { items: any[] }) {
  return (
    <>
      {items.map((t: any, iT: number) => (
        <Fragment key={t?.id ?? iT}>
          {!!t.plain && (
            <>
              <button className="hv" type="button" onClick={t.open} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", boxSizing: "border-box", textAlign: "left", border: 0, borderRadius: 12, background: "transparent", padding: "10px 12px", ...css(t.look) }}>
                <span aria-hidden="true" style={{ flex: "none", width: 32, height: 32, borderRadius: 10, background: "rgba(174,181,188,0.15)", color: "#c3c9cf", fontSize: 12, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {t.ini}
                </span>
                <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}>
                  <span style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
                    <span style={{ minWidth: 0, fontSize: 15, fontWeight: 600, letterSpacing: "-0.01em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {t.title}
                    </span>
                    <span style={{ flex: "none", fontSize: 13, fontWeight: 500, color: `${t.chipColor}` }}>
                      {t.chip}
                    </span></span>
                  <span style={{ fontSize: 13, color: `${t.lineColor}`, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {t.line}
                  </span></span>
              </button>
            </>
          )}
          {!!t.ticks && (
            <>
              <div className="hv" style={{ display: "flex", alignItems: "center", width: "100%", boxSizing: "border-box", textAlign: "left", border: 0, borderRadius: 12, background: "transparent", padding: 0, gap: 0, ...css(t.look) }}>
                <button className="tk" type="button" onClick={t.tick} aria-label={t.tickLabel} style={{ flex: "none", width: 56, height: 56, padding: 0, border: 0, background: "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <span style={{ width: 20, height: 20, boxSizing: "border-box", borderRadius: 99, border: "1.6px solid #7f8992" }}></span>
                </button>
                <button type="button" onClick={t.open} style={{ flex: 1, minWidth: 0, display: "flex", border: 0, background: "transparent", textAlign: "left", padding: "8px 12px 8px 0" }}>
                  <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}>
                    <span style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
                      <span style={{ minWidth: 0, fontSize: 15, fontWeight: 600, letterSpacing: "-0.01em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {t.title}
                      </span>
                      <span style={{ flex: "none", fontSize: 13, fontWeight: 500, color: `${t.chipColor}` }}>
                        {t.chip}
                      </span></span>
                    <span style={{ fontSize: 13, color: `${t.lineColor}`, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {t.line}
                    </span></span>
                </button>
              </div>
            </>
          )}
          {!!t.isDone && (
            <>
              <button className="hv" type="button" onClick={t.open} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", boxSizing: "border-box", textAlign: "left", border: 0, borderRadius: 12, background: "transparent", padding: "10px 12px", ...css(t.look) }}>
                <span aria-hidden="true" style={{ flex: "none", width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center", color: "#9dd3c8" }}>
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
                    <path d="M4 9.5 7.6 13 14 5.6" />
                  </svg></span>
                <span style={{ opacity: 0.86, flex: 1, minWidth: 0, display: "flex" }}>
                  <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}>
                    <span style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
                      <span style={{ minWidth: 0, fontSize: 15, fontWeight: 600, letterSpacing: "-0.01em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {t.title}
                      </span>
                      <span style={{ flex: "none", fontSize: 13, fontWeight: 500, color: `${t.chipColor}` }}>
                        {t.chip}
                      </span></span>
                    <span style={{ fontSize: 13, color: `${t.lineColor}`, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {t.line}
                    </span></span>
                </span>
              </button>
            </>
          )}
        </Fragment>
      ))}
    </>
  );
}

// Finished tasks, below the open ones in the same box. For a person or a project.
export function DoneList({ d }: { d: any }) {
  if (!d.hasDone) return null;
  return (
    <>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, margin: "0 10px 0 0", padding: "14px 0 8px", borderTop: "1px solid rgba(255,255,255,0.1)" }}>
        <h3 className="c-h2" style={{ fontSize: 16 }}>
          Done
        </h3>
        <span className="c-m" style={{ fontVariantNumeric: "tabular-nums" }}>
          {d.nDone}
        </span>
      </header>
      <div className="sq" data-box style={{ flex: d.doneFlex, minHeight: 0, overflowX: "hidden", overflowY: "auto", padding: "0 10px 18px 0" }}>
        <div style={{ margin: "0 -10px 0 -12px" }}>
          <Rows items={d.done} />
        </div>
        {!!d.moreDone && (
          <button type="button" className="c-gho" onClick={d.showDone} style={{ marginLeft: -12, fontSize: 13 }}>
            {d.moreDone}
          </button>
        )}
      </div>
    </>
  );
}
