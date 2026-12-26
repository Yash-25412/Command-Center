"use client";

import { Fragment } from "react";
import { css } from "../css";
import { Notes, Reminders, WaitingOn } from "./Panels";
import { Rows } from "./Rows";
import { Dock } from "./Shell";

export function Cockpit({ v }: { v: any }) {
  return (
    <>
      <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 22 }}>
        <div aria-hidden="true" style={{ position: "absolute", left: "50%", top: 40, width: "min(1100px, 100%)", height: 520, transform: "translateX(-50%)", pointerEvents: "none", background: "radial-gradient(50% 50% at 50% 50%, rgba(233,217,195,0.17), transparent)", opacity: `${v.warm}`, transition: "opacity 0.9s ease-out" }}>
        </div>
        <header style={{ position: "relative", display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: "14px 32px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <h1 className="c-h1" aria-live="polite">
              {v.heading}
            </h1>
            <p style={{ margin: 0, color: "#aeb5bc", fontSize: 15 }}>
              {v.sub}
            </p>
          </div>
        </header>
        <section className="dk" data-deck data-w="420" aria-label="Your days, from the vault to January" style={{ position: "relative", height: `${v.deckH}`, margin: "0 calc(-1 * clamp(16px, 3vw, 40px))", perspective: 1500, perspectiveOrigin: "50% 42%" }}>
          {v.days.map((d: any, iD: number) => (
            <Fragment key={d?.id ?? iD}>
              <article data-card style={{ position: "absolute", left: "50%", top: 0, height: "100%", borderRadius: 24, background: "#0f1114", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.08)" }}>
                <div data-lit aria-hidden="true" style={{ position: "absolute", inset: 0, borderRadius: 24, background: "linear-gradient(170deg, rgba(207,224,234,0.09), rgba(18,20,24,0.6))", boxShadow: "inset 0 0 0 1px rgba(220,232,239,0.35)", opacity: 0 }}>
                </div>
                <div aria-hidden="true" style={{ position: "absolute", inset: 0, borderRadius: 24, ...css(d.tint) }}>
                </div>
                <div style={{ position: "relative", height: "100%", display: "flex", flexDirection: "column" }}>
                  <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, padding: "24px 24px 16px" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                      <h2 style={{ margin: 0, fontSize: 26, fontWeight: 600, letterSpacing: "-0.03em", lineHeight: 1.15 }}>
                        {d.title}
                      </h2>
                      <p className="c-m">
                        {d.sub}
                      </p>
                    </div>
                    <span style={{ fontSize: 26, fontWeight: 500, letterSpacing: "-0.03em", lineHeight: 1.15, fontVariantNumeric: "tabular-nums", color: `${d.countColor}` }}>
                      {d.count}
                    </span>
                  </header>
                  <div className="sq" data-list style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0 12px 22px", display: "flex", flexDirection: "column", gap: 2 }}>
                    <Rows items={d.items} />
                    {!!d.none && (
                      <>
                        <div style={{ padding: "10px 12px" }}>
                          <p style={{ margin: 0, fontSize: 15, fontWeight: 500 }}>
                            {d.noneText}
                          </p>
                          <p className="c-m">
                            {d.noneSub}
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                  <footer style={{ position: "relative", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 12px 6px 24px", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                    <span aria-hidden="true" style={{ position: "absolute", left: 1, right: 1, bottom: "100%", height: 24, pointerEvents: "none", background: "linear-gradient(180deg, rgba(17,19,23,0), #111317)" }}></span>
                    <span className="c-m">
                      {d.foot}
                    </span>
                    <span style={{ display: "flex" }}>
                      {!!d.many && (
                        <>
                          <button className="c-gho" type="button" onClick={d.all} style={{ color: "#dce8ef" }}>
                            {d.allLabel}
                          </button>
                        </>
                      )}
                      <button className="c-gho" type="button" onClick={d.add} aria-label={d.addLabel} style={{ gap: 7 }}>
                        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
                          <path d="M9 3.5v11M3.5 9h11" />
                        </svg>
                        Add
                      </button></span>
                  </footer>
                </div>
                <div data-veil aria-hidden="true" style={{ position: "absolute", inset: 0, borderRadius: 24, background: "#07080a", opacity: 0, pointerEvents: "none" }}>
                </div>
                {!!d.away && (
                  <>
                    <button type="button" onClick={d.go} aria-label={d.goLabel} style={{ position: "absolute", inset: 0, border: 0, padding: 0, background: "transparent", borderRadius: 24 }}>
                    </button>
                  </>
                )}
              </article>
            </Fragment>
          ))}
        </section>
        {!!v.wide && (
          <>
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 6, maxWidth: 860, width: "100%", margin: "0 auto" }}>
              <button className="c-gho" type="button" onClick={v.prev} disabled={v.noPrev} aria-label="Earlier" style={{ flex: "none", width: 44, padding: 0 }}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
                  <path d="M11 3.5 5.5 9l5.5 5.5" />
                </svg>
              </button>
              <div style={{ position: "relative", flex: 1, minWidth: 0, display: "grid", gridTemplateColumns: `repeat(${v.nDays}, minmax(0, 1fr))` }}>
                <span data-cursor aria-hidden="true" style={{ position: "absolute", left: 0, bottom: 0, height: 2, width: "12.5%" }}>
                  <span style={{ position: "absolute", inset: "0 22%", borderRadius: 2, background: "#dce8ef" }}></span>
                </span>
                {v.days.map((d: any, iD: number) => (
                  <Fragment key={d?.id ?? iD}>
                    <button type="button" onClick={d.go} aria-label={d.goLabel} aria-current={d.cur} style={{ height: 44, minWidth: 0, padding: 0, border: 0, background: "transparent", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 13, fontWeight: 500, whiteSpace: "nowrap", color: `${d.tabColor}` }}>
                      {!!v.wide && (
                        <>
                          <span>
                            {d.short}
                          </span>
                        </>
                      )}
                      <span style={{ fontVariantNumeric: "tabular-nums", opacity: 0.75 }}>
                        {d.n}
                      </span>
                    </button>
                  </Fragment>
                ))}
              </div>
              <button className="c-gho" type="button" onClick={v.next} disabled={v.noNext} aria-label="Later" style={{ flex: "none", width: 44, padding: 0 }}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
                  <path d="M7 3.5 12.5 9 7 14.5" />
                </svg>
              </button>
            </div>
          </>
        )}
        {!!v.narrow && (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <button className="c-gho" type="button" onClick={v.prev} disabled={v.noPrev} aria-label="Earlier" style={{ flex: "none", width: 44, padding: 0 }}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
                  <path d="M11 3.5 5.5 9l5.5 5.5" />
                </svg>
              </button>
              <span style={{ fontWeight: 600 }}>
                {v.dayName}
              </span>
              <button className="c-gho" type="button" onClick={v.next} disabled={v.noNext} aria-label="Later" style={{ flex: "none", width: 44, padding: 0 }}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
                  <path d="M7 3.5 12.5 9 7 14.5" />
                </svg>
              </button>
            </div>
          </>
        )}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "stretch", gap: 20, paddingTop: 10 }}>
          <Reminders v={v} />
          <Notes v={v} />
          <WaitingOn v={v} />
        </div>
        <Dock v={v} />
      </div>
    </>
  );
}
