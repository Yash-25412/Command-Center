"use client";

import { Fragment } from "react";
import { css } from "../css";
import { DoneList, Rows } from "./Rows";

export function Team({ v }: { v: any }) {
  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <header style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <h1 className="c-h1">
            Team
          </h1>
          <p className="c-m">
            Last 12 weeks
          </p>
        </header>
        <section className="dk" data-deck data-edge data-w="400" aria-label="Your team" style={{ position: "relative", height: 190, margin: "0 calc(-1 * clamp(16px, 3vw, 40px))", perspective: 1500, perspectiveOrigin: "50% 42%" }}>
          {v.people.map((d: any, iD: number) => (
            <Fragment key={d?.id ?? iD}>
              <article data-card style={{ position: "absolute", left: "50%", top: 0, height: 190, borderRadius: 24, background: "#0f1114", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.08)" }}>
                <div data-lit aria-hidden="true" style={{ position: "absolute", inset: 0, borderRadius: 24, background: "linear-gradient(170deg, rgba(207,224,234,0.09), rgba(18,20,24,0.6))", boxShadow: "inset 0 0 0 1px rgba(220,232,239,0.35)", opacity: 0 }}>
                </div>
                <div style={{ position: "relative", height: "100%", boxSizing: "border-box", padding: "22px 24px", display: "flex", flexDirection: "column", gap: 14 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <span aria-hidden="true" style={{ flex: "none", width: 46, height: 46, borderRadius: 14, background: "rgba(220,232,239,0.12)", color: "#dce8ef", fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {d.ini}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h2 className="c-h2" style={{ fontSize: 20, letterSpacing: "-0.02em" }}>
                        {d.name}
                      </h2>
                      <p className="c-m" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {d.scope}
                      </p>
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 500, color: "#ff8c8f" }}>
                      {d.late}
                    </span>
                  </div>
                  <div style={{ marginTop: "auto", display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 18 }}>
                    <div style={{ display: "flex", gap: 22 }}>
                      <div style={{ display: "flex", flexDirection: "column" }}>
                        <span style={{ fontSize: 22, fontWeight: 500, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums" }}>
                          {d.open}
                        </span>
                        <span className="c-m">
                          open
                        </span>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column" }}>
                        <span style={{ fontSize: 22, fontWeight: 500, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums" }}>
                          {d.ot}
                        </span>
                        <span className="c-m">
                          on time
                        </span>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column" }}>
                        <span style={{ fontSize: 22, fontWeight: 500, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums" }}>
                          {d.tat}
                        </span>
                        <span className="c-m">
                          days each
                        </span>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column" }}>
                        <span style={{ fontSize: 22, fontWeight: 500, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums" }}>
                          {d.stuck}
                        </span>
                        <span className="c-m">
                          waiting
                        </span>
                      </div>
                    </div>
                  </div>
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
        <div className="c-sf" style={{ padding: "24px 28px", display: "flex", flexDirection: "column", gap: 26 }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "20px 40px" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <h2 style={{ margin: 0, fontSize: 26, fontWeight: 600, letterSpacing: "-0.03em" }}>
                {v.M.name}
              </h2>
              <p className="c-m">
                {v.M.spocs}
              </p>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "16px 40px" }}>
              {v.M.nums.map((n: any, iN: number) => (
                <Fragment key={n?.id ?? iN}>
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    <span className="c-num" style={{ fontSize: 26 }}>
                      {n.v}
                    </span>
                    <span className="c-m">
                      {n.l}
                    </span>
                  </div>
                </Fragment>
              ))}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "stretch", gap: 20 }}>
          <section className="bx c-sf" style={{ flex: "1 1 340px", minWidth: 0, boxSizing: "border-box", ...css(v.boxH), display: "flex", flexDirection: "column", padding: "20px 14px 0 24px" }}>
            <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, padding: "0 10px 10px 0" }}>
              <h3 className="c-h2" style={{ fontSize: 16 }}>
                On now
              </h3>
              <span className="c-m" style={{ fontVariantNumeric: "tabular-nums" }}>
                {v.M.nOpen}
              </span>
            </header>
            <div className="sq" data-box style={{ flex: v.M.openFlex, minHeight: 0, overflowX: "hidden", overflowY: "auto", padding: v.M.hasDone ? "0 10px 8px 0" : "0 10px 18px 0" }}>
              <div style={{ margin: "0 -10px 0 -12px" }}>
                <Rows items={v.M.open} />
              </div>
              {!!v.M.noOpen && (
                <>
                  <p className="c-m">
                    Nothing open.
                  </p>
                </>
              )}
            </div>
            <DoneList d={v.M} />
          </section>
          <section className="bx c-sf" style={{ flex: "1 1 340px", minWidth: 0, boxSizing: "border-box", ...css(v.boxH), display: "flex", flexDirection: "column", padding: "20px 14px 0 24px" }}>
            <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, padding: "0 10px 10px 0" }}>
              <h3 className="c-h2" style={{ fontSize: 16 }}>
                Where the days go
              </h3>
              <span className="c-m" style={{ fontVariantNumeric: "tabular-nums" }}>
                {v.M.tatText}
              </span>
            </header>
            <div className="sq" data-box style={{ flex: 1, minHeight: 0, overflowX: "hidden", overflowY: "auto", padding: "0 10px 18px 0" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <p style={{ margin: 0, textWrap: "pretty", fontWeight: 500 }}>
                  {v.M.flowText}
                </p>
                {!!v.M.hasFlow && (
                  <>
                    <div role="img" aria-label={v.M.flowLabel} style={{ display: "flex", gap: 2, height: 14 }}>
                      {v.M.flow.map((f: any, iF: number) => (
                        <Fragment key={f?.id ?? iF}>
                          <span style={{ flex: `${f.n} 1 0`, minWidth: 4, borderRadius: 4, background: `${f.c}` }}></span>
                        </Fragment>
                      ))}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      {v.M.flow.map((f: any, iF: number) => (
                        <Fragment key={f?.id ?? iF}>
                          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "5px 0" }}>
                            <span aria-hidden="true" style={{ flex: "none", width: 10, height: 10, borderRadius: 3, background: `${f.c}` }}></span>
                            <span style={{ flex: 1, minWidth: 0 }}>
                              {f.l}
                            </span>
                            <span style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                              {f.d}
                            </span>
                          </div>
                        </Fragment>
                      ))}
                      {!!v.M.rev && (
                        <>
                          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "5px 0", color: "#aeb5bc" }}>
                            <span style={{ flex: "none", width: 10 }}></span>
                            <span style={{ flex: 1, minWidth: 0 }}>
                              Then in review, not counted
                            </span>
                            <span style={{ fontVariantNumeric: "tabular-nums" }}>
                              {v.M.rev}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
              <div style={{ display: "flex", flexDirection: "column", marginTop: 12, paddingTop: 14, borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                <h4 className="c-h3">
                  {v.M.lateHead}
                </h4>
                <p className="c-m" style={{ padding: "1px 0 4px" }}>
                  {v.M.noDue}
                </p>
                {v.M.lates.map((x: any, iX: number) => (
                  <Fragment key={x?.id ?? iX}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, padding: "7px 0" }}>
                      <span style={{ minWidth: 0, display: "flex", flexDirection: "column" }}>
                        <span style={{ fontWeight: 500 }}>
                          {x.t}
                        </span>
                        <span className="c-m">
                          {x.why}
                        </span></span>
                      <span style={{ flex: "none", fontSize: 13, fontWeight: 500, color: "#e9c38a", paddingTop: 2 }}>
                        {x.d}
                      </span>
                    </div>
                  </Fragment>
                ))}
              </div>
            </div>
          </section>
          <section className="bx c-sf" style={{ flex: "1 1 340px", minWidth: 0, boxSizing: "border-box", ...css(v.boxH), display: "flex", flexDirection: "column", padding: "20px 14px 0 24px" }}>
            <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, padding: "0 10px 10px 0" }}>
              <h3 className="c-h2" style={{ fontSize: 16 }}>
                What changed because of them
              </h3>
              <span className="c-m" style={{ fontVariantNumeric: "tabular-nums" }}>
                {v.M.nWon}
              </span>
            </header>
            <div className="sq" data-box style={{ flex: 1, minHeight: 0, overflowX: "hidden", overflowY: "auto", padding: "0 10px 18px 0" }}>
              {v.M.won.map((w: any, iW: number) => (
                <Fragment key={w?.id ?? iW}>
                  <div style={{ padding: "10px 0", borderBottom: "1px solid rgba(255,255,255,0.08)", display: "flex", flexDirection: "column", gap: 2 }}>
                    <p style={{ margin: 0, textWrap: "pretty", fontWeight: 500 }}>
                      {w.after}
                    </p>
                    <p className="c-m">
                      {"Before: "}
                      {w.before}
                    </p>
                    {!!w.delta && (
                      <>
                        <p style={{ margin: "2px 0 0", fontSize: 13, fontWeight: 600, color: "#9dd3c8" }}>
                          {w.delta}
                        </p>
                      </>
                    )}
                  </div>
                </Fragment>
              ))}
              {!!v.M.noWon && (
                <>
                  <p className="c-m">
                    No impact written yet.
                  </p>
                </>
              )}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
