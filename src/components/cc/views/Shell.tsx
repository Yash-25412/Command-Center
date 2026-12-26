"use client";

import { Fragment } from "react";
import TransitionLink from "@/components/TransitionLink";
import { css, inert } from "../css";
import { TaskSheet } from "./TaskSheet";

export function TopBar({ v }: { v: any }) {
  return (
    <>
      <header {...inert(v.behind)} style={{ position: "sticky", top: 14, zIndex: 50, alignSelf: "center", display: "flex", alignItems: "center", gap: 6, padding: 5, borderRadius: 99, isolation: "isolate", boxShadow: "0 24px 60px -18px rgba(0,0,0,0.9)" }}>
        <span className="gh" aria-hidden="true"></span>
        <span className="gl" aria-hidden="true"></span>
        <button type="button" onClick={v.goHome} aria-label="Command Center, go to the Cockpit" style={{ flex: "none", width: 44, height: 44, padding: 0, border: 0, borderRadius: 99, background: "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span aria-hidden="true" style={{ width: 36, height: 36, borderRadius: 99, background: "conic-gradient(from 210deg, #f4f7f9, #9db7c6, #e9d9c3, #f4f7f9)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ width: 28, height: 28, borderRadius: 99, background: "#0c0d10" }}></span>
          </span>
        </button>
        <div role="group" aria-label="Section" style={{ display: "flex", gap: 2, padding: 2, borderRadius: 99, boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.09)" }}>
          <button type="button" onClick={v.goHome} aria-current="true" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 40, padding: "0 14px", borderRadius: 99, fontWeight: 500, whiteSpace: "nowrap", textDecoration: "none", border: 0, color: "#07080a", background: "linear-gradient(135deg, #f4f7f9, #c9dae4)", boxShadow: "0 0 22px -6px rgba(220,232,239,0.45)" }}>
            Work
          </button>
          <TransitionLink href="/mastery" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 40, padding: "0 14px", borderRadius: 99, fontWeight: 500, whiteSpace: "nowrap", textDecoration: "none", color: "#aeb5bc" }}>
            Life
          </TransitionLink>
          <TransitionLink href="/athlete" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 40, padding: "0 14px", borderRadius: 99, fontWeight: 500, whiteSpace: "nowrap", textDecoration: "none", color: "#aeb5bc" }}>
            Athlete
          </TransitionLink>
        </div>
        <nav aria-label="Command Center" style={{ display: "flex", gap: 2 }}>
          {v.tabs.map((v: any, iV: number) => (
            <Fragment key={v?.id ?? iV}>
              <button className="c-si" type="button" onClick={v.go} aria-current={v.cur} style={{ borderRadius: 99, ...css(v.look) }}>
                {v.label}
                {!!v.n && (
                  <>
                    <span style={{ minWidth: 20, height: 20, boxSizing: "border-box", padding: "0 6px", borderRadius: 99, ...css(v.nl), fontSize: 12, fontWeight: 700, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                      {v.n}
                    </span>
                  </>
                )}
              </button>
            </Fragment>
          ))}
        </nav>
        <button type="button" onClick={v.goSetup} aria-label="Setup" title="Setup" style={{ flex: "none", width: 44, height: 44, padding: 0, border: 0, borderRadius: 99, background: "transparent", display: "flex", alignItems: "center", justifyContent: "center", color: `${v.setupColor}` }}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
            <path d="M2.5 5h6M12.5 5h3M2.5 13h3M9.5 13h6M10.5 3v4M7.5 11v4" />
          </svg>
        </button>
        <button className="c-sec" type="button" onClick={v.startAdd} aria-label="Add something, Command K" style={{ borderRadius: 99, gap: 8, padding: "0 16px 0 14px" }}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
            <path d="M9 3.5v11M3.5 9h11" />
          </svg>
          <span style={{ fontSize: 13, color: "#aeb5bc" }}>
            ⌘K
          </span>
        </button>
      </header>
    </>
  );
}

export function PhoneTopBar({ v }: { v: any }) {
  return (
    <>
      <header {...inert(v.behind)} style={{ position: "sticky", top: 14, zIndex: 50, alignSelf: "center", display: "flex", alignItems: "center", padding: 5, borderRadius: 99, isolation: "isolate", boxShadow: "0 24px 60px -18px rgba(0,0,0,0.9)", gap: 2 }}>
        <span className="gh" aria-hidden="true"></span>
        <span className="gl" aria-hidden="true"></span>
        <button type="button" onClick={v.goHome} aria-label="Command Center, go to the Cockpit" style={{ flex: "none", width: 44, height: 44, padding: 0, border: 0, borderRadius: 99, background: "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span aria-hidden="true" style={{ width: 36, height: 36, borderRadius: 99, background: "conic-gradient(from 210deg, #f4f7f9, #9db7c6, #e9d9c3, #f4f7f9)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ width: 28, height: 28, borderRadius: 99, background: "#0c0d10" }}></span>
          </span>
        </button>
        <div role="group" aria-label="Section" style={{ display: "flex", gap: 2, padding: 2, borderRadius: 99, boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.09)" }}>
          <button type="button" onClick={v.goHome} aria-current="true" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 40, padding: "0 14px", borderRadius: 99, fontWeight: 500, whiteSpace: "nowrap", textDecoration: "none", border: 0, color: "#07080a", background: "linear-gradient(135deg, #f4f7f9, #c9dae4)", boxShadow: "0 0 22px -6px rgba(220,232,239,0.45)" }}>
            Work
          </button>
          <TransitionLink href="/mastery" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 40, padding: "0 14px", borderRadius: 99, fontWeight: 500, whiteSpace: "nowrap", textDecoration: "none", color: "#aeb5bc" }}>
            Life
          </TransitionLink>
          <TransitionLink href="/athlete" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: 40, padding: "0 14px", borderRadius: 99, fontWeight: 500, whiteSpace: "nowrap", textDecoration: "none", color: "#aeb5bc" }}>
            Athlete
          </TransitionLink>
        </div>
        <button type="button" onClick={v.goSetup} aria-label="Setup" title="Setup" style={{ flex: "none", width: 44, height: 44, padding: 0, border: 0, borderRadius: 99, background: "transparent", display: "flex", alignItems: "center", justifyContent: "center", color: `${v.setupColor}` }}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
            <path d="M2.5 5h6M12.5 5h3M2.5 13h3M9.5 13h6M10.5 3v4M7.5 11v4" />
          </svg>
        </button>
        <button className="c-sec" type="button" onClick={v.startAdd} aria-label="Add something, Command K" style={{ borderRadius: 99, gap: 8, width: 44, padding: 0 }}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}>
            <path d="M9 3.5v11M3.5 9h11" />
          </svg>
        </button>
      </header>
    </>
  );
}

export function PhoneTabs({ v }: { v: any }) {
  return (
    <>
      <nav aria-label="Command Center" {...inert(v.behind)} style={{ position: "fixed", zIndex: 60, left: 0, right: 0, bottom: 0, display: "flex", padding: "6px 6px 18px", background: "#0b0c0f", boxShadow: "0 -1px 0 rgba(255,255,255,0.08)" }}>
        {v.tabs.map((v: any, iV: number) => (
          <Fragment key={v?.id ?? iV}>
            <button type="button" onClick={v.go} aria-current={v.cur} style={{ flex: 1, minWidth: 0, height: 48, padding: 0, border: 0, background: "transparent", fontSize: 12, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", gap: 3, ...css(v.look2) }}>
              {v.label}
              <span style={{ color: "#dce8ef" }}>
                {v.n}
              </span>
            </button>
          </Fragment>
        ))}
      </nav>
    </>
  );
}

export function Dock({ v }: { v: any }) {
  return (
    <>
      <div style={{ position: "sticky", bottom: `${v.dockB}`, zIndex: 40, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
        <div role="group" aria-label="Today and quick add" style={{ pointerEvents: "auto", display: "flex", alignItems: "center", gap: `${v.dockG}`, padding: "8px 14px 8px 10px", borderRadius: 99, position: "relative", isolation: "isolate", boxShadow: "0 24px 60px -18px rgba(0,0,0,0.9)" }}>
          <span className="gh" aria-hidden="true"></span>
          <span className="gl" aria-hidden="true"></span>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <svg role="img" aria-label={v.prog} width="38" height="38" viewBox="0 0 38 38" style={{ flex: "none" }}>
              <circle cx="19" cy="19" r="15.5" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="3.4" />
              <circle cx="19" cy="19" r="15.5" fill="none" stroke="#dce8ef" strokeWidth="3.4" strokeLinecap="round" pathLength="100" strokeDasharray={v.dash} transform="rotate(-90 19 19)" style={{ transition: "stroke-dasharray 0.6s cubic-bezier(0.16,1,0.3,1)" }} />
            </svg>
            <span style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
              {v.frac}
              {!!v.wide && (
                <>
                  {" due"}
                </>
              )}
            </span>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button className="c-pri" type="button" onClick={v.addRemK} aria-label="Add a reminder now" style={{ height: 44, padding: `0 ${v.dockP}`, borderRadius: 99 }}>
              + Reminder
            </button>
            <button className="c-sec" type="button" onClick={v.addTaskK} aria-label="Add a task now" style={{ height: 44, padding: `0 ${v.dockP}`, borderRadius: 99 }}>
              + Task
            </button>
            <button className="c-sec" type="button" onClick={v.addNoteK} aria-label="Add to the inbox now" style={{ height: 44, padding: `0 ${v.dockP}`, borderRadius: 99 }}>
              + Inbox
            </button>
          </div>
          {!!v.wide && (
            <>
              <span title={`Days cleared in a row. Best is ${v.best}.`} style={{ display: "flex", alignItems: "center", gap: 6, height: 28, paddingLeft: 14, boxShadow: "inset 1px 0 0 rgba(255,255,255,0.12)", color: "#e9d9c3", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3c2 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5z" />
                </svg>
                {v.flame}
              </span>
            </>
          )}
        </div>
      </div>
    </>
  );
}

export function TaskModal({ v }: { v: any }) {
  return (
    <>
      <div style={{ position: "fixed", inset: 0, zIndex: 80, display: "flex", alignItems: "center", justifyContent: "center", padding: 14, boxSizing: "border-box", background: "rgba(7,8,10,0.74)" }}>
        <section className="pop c-sf" role="dialog" tabIndex={-1} aria-modal="true" aria-label={v.cur.title} style={{ outline: "none", background: "#0e1013", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.18), 0 40px 100px rgba(0,0,0,0.6)", width: "100%", maxWidth: 1180, height: "min(720px, 100%)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <TaskSheet v={v} />
        </section>
      </div>
    </>
  );
}
