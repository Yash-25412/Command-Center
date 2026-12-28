"use client";

import { Fragment } from "react";
import { css } from "../css";
import { DoneList, Rows } from "./Rows";

export function Projects({ v }: { v: any }) {
  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <header style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <h1 className="c-h1">
            Projects
          </h1>
          <button className="c-sec" type="button" onClick={v.goSetup}>
            Add a project
          </button>
        </header>
        <section className="dk" data-deck data-edge data-w="400" aria-label="Projects" style={{ position: "relative", height: 236, margin: "0 calc(-1 * clamp(16px, 3vw, 40px))", perspective: 1500, perspectiveOrigin: "50% 42%" }}>
          {v.projs.map((d: any, iD: number) => (
            <Fragment key={d?.id ?? iD}>
              <article data-card style={{ position: "absolute", left: "50%", top: 0, height: 236, borderRadius: 24, background: "#0f1114", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.08)" }}>
                <div data-lit aria-hidden="true" style={{ position: "absolute", inset: 0, borderRadius: 24, background: "linear-gradient(170deg, rgba(207,224,234,0.09), rgba(18,20,24,0.6))", boxShadow: "inset 0 0 0 1px rgba(220,232,239,0.35)", opacity: 0 }}>
                </div>
                <div style={{ position: "relative", height: "100%", boxSizing: "border-box", padding: "22px 24px", display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
                    <h2 className="c-h2" style={{ fontSize: 20, letterSpacing: "-0.02em" }}>
                      {d.name}
                    </h2>
                    <span style={{ flex: "none", fontSize: 13, fontWeight: 500, color: `${d.sc}` }}>
                      {d.state}
                    </span>
                  </div>
                  <p style={{ margin: 0, color: "#aeb5bc", textWrap: "pretty" }}>
                    {d.goal}
                  </p>
                  <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                      <span style={{ fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {d.next}
                      </span>
                      <span style={{ flex: "none", color: "#aeb5bc" }}>
                        {d.nextDate}
                      </span>
                    </div>
                    <div aria-hidden="true" style={{ height: 4, borderRadius: 4, background: "rgba(255,255,255,0.09)" }}>
                      <div style={{ height: 4, borderRadius: 4, background: "#dce8ef", width: `${d.pct}` }}>
                      </div>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#aeb5bc" }}>
                      <span>
                        {d.ms}
                      </span>
                      <span>
                        {d.open}
                      </span>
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
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <h2 style={{ margin: 0, fontSize: 26, fontWeight: 600, letterSpacing: "-0.03em" }}>
              {v.P.name}
            </h2>
            <p className="c-m">
              {v.P.meta}
            </p>
          </div>
          {!!v.P.hasMs && (
            <>
              <div style={{ display: "grid", gridAutoFlow: "column", gridAutoColumns: "minmax(170px, 1fr)", overflowX: "auto" }}>
                {v.P.ms.map((m: any, iM: number) => (
                  <Fragment key={m?.id ?? iM}>
                    <button type="button" onClick={m.tick} aria-label={m.label} style={{ border: 0, padding: 0, background: "transparent", textAlign: "left", display: "flex", flexDirection: "column", gap: 9 }}>
                      <span aria-hidden="true" style={{ display: "flex", alignItems: "center", height: 12 }}>
                        <span style={{ flex: "none", width: 12, height: 12, borderRadius: 99, ...css(m.dot) }}></span>
                        <span style={{ flex: 1, height: 2, background: `${m.line}` }}></span>
                      </span>
                      <span style={{ paddingRight: 16, fontWeight: 500, color: `${m.color}` }}>
                        {m.name}
                      </span>
                      <span className="c-m">
                        {m.date}
                      </span>
                    </button>
                  </Fragment>
                ))}
              </div>
            </>
          )}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "stretch", gap: 20 }}>
          <section className="bx c-sf" style={{ flex: "1 1 340px", minWidth: 0, boxSizing: "border-box", ...css(v.boxH), display: "flex", flexDirection: "column", padding: "20px 14px 0 24px" }}>
            <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, padding: "0 10px 10px 0" }}>
              <h3 className="c-h2" style={{ fontSize: 16 }}>
                Open tasks
              </h3>
              <span className="c-m" style={{ fontVariantNumeric: "tabular-nums" }}>
                {v.P.nOpen}
              </span>
            </header>
            <div className="sq" data-box style={{ flex: v.P.openFlex, minHeight: 0, overflowX: "hidden", overflowY: "auto", padding: v.P.hasDone ? "0 10px 8px 0" : "0 10px 18px 0" }}>
              <div style={{ margin: "0 -10px 0 -12px" }}>
                <Rows items={v.P.open} />
              </div>
              {!!v.P.noOpen && (
                <>
                  <p className="c-m">
                    Nothing open.
                  </p>
                </>
              )}
            </div>
            <DoneList d={v.P} />
          </section>
          <section className="bx c-sf" style={{ flex: "1 1 340px", minWidth: 0, boxSizing: "border-box", ...css(v.boxH), display: "flex", flexDirection: "column", padding: "20px 14px 0 24px" }}>
            <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, padding: "0 10px 10px 0" }}>
              <h3 className="c-h2" style={{ fontSize: 16 }}>
                What it has changed
              </h3>
              <span className="c-m" style={{ fontVariantNumeric: "tabular-nums" }}>
                {v.P.nWon}
              </span>
            </header>
            <div className="sq" data-box style={{ flex: 1, minHeight: 0, overflowX: "hidden", overflowY: "auto", padding: "0 10px 18px 0" }}>
              {v.P.won.map((w: any, iW: number) => (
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
              {!!v.P.noWon && (
                <>
                  <p className="c-m">
                    No impact written yet.
                  </p>
                </>
              )}
            </div>
          </section>
          <section className="bx c-sf" style={{ flex: "1 1 340px", minWidth: 0, boxSizing: "border-box", ...css(v.boxH), display: "flex", flexDirection: "column", padding: "20px 14px 0 24px" }}>
            <header style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, padding: "0 10px 10px 0" }}>
              <h3 className="c-h2" style={{ fontSize: 16 }}>
                Latest updates
              </h3>
              <span className="c-m" style={{ fontVariantNumeric: "tabular-nums" }}>
                {v.P.nLog}
              </span>
            </header>
            <div className="sq" data-box style={{ flex: 1, minHeight: 0, overflowX: "hidden", overflowY: "auto", padding: "0 10px 18px 0" }}>
              {v.P.log.map((l: any, iL: number) => (
                <Fragment key={l?.id ?? iL}>
                  <div style={{ display: "grid", gridTemplateColumns: "52px minmax(0, 1fr)", gap: 12, padding: "9px 0", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
                    <span className="c-m" style={{ paddingTop: 1 }}>
                      {l.when}
                    </span>
                    <div>
                      <p style={{ margin: 0, textWrap: "pretty" }}>
                        {l.text}
                      </p>
                      <p className="c-m">
                        {l.sub}
                      </p>
                    </div>
                  </div>
                </Fragment>
              ))}
            </div>
          </section>
        </div>
        {!!v.P.hasDec && (
          <>
            <div className="c-sf" style={{ padding: "20px 28px 22px", display: "flex", flexDirection: "column", gap: 8 }}>
              <h3 className="c-h2" style={{ fontSize: 16 }}>
                Decisions
              </h3>
              {v.P.dec.map((x: any, iX: number) => (
                <Fragment key={x?.id ?? iX}>
                  <p style={{ margin: 0, textWrap: "pretty" }}>
                    <span style={{ color: "#aeb5bc", marginRight: 12 }}>
                      {x.date}
                    </span>
                    {x.what}
                    {" "}
                    <span style={{ color: "#9dd3c8" }}>
                      {x.why}
                    </span>
                  </p>
                </Fragment>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
