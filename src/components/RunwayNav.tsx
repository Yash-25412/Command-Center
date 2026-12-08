"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import QuickAdd, { CaptureTab, CapturePrefill } from "./QuickAdd";
import TransitionLink from "./TransitionLink";

const NAV = [
  { href: "/today", label: "Cockpit", match: ["/today"] },
  { href: "/work", label: "All work", match: ["/work", "/task"] },
  { href: "/projects", label: "Projects", match: ["/projects", "/project"] },
  { href: "/dashboard", label: "Dashboard", match: ["/dashboard"] }
];

const MODES = [
  { id: "work", label: "Work", href: "/today" },
  { id: "life", label: "Life", href: "/mastery" },
  { id: "athlete", label: "Athlete", href: "/athlete" }
] as const;

// Opens Capture from anywhere. With a prefill (an inbox capture), it opens the
// task form pre-filled from that note and removes the capture once saved.
// With backdate, it opens the task form with "Happened earlier?" already open.
export function openCapture(tab: CaptureTab = "task", prefill?: CapturePrefill, backdate = false) {
  window.dispatchEvent(new CustomEvent("cc:capture", { detail: { tab, prefill, backdate } }));
}

export default function RunwayNav({
  people,
  categories,
  projects,
  spocs = []
}: {
  people: { id: string; name: string; is_me: boolean }[];
  categories: { id: string; name: string }[];
  projects: { id: string; name: string }[];
  spocs?: { id: string; name: string; function: string | null }[];
}) {
  const pathname = usePathname() || "";
  // Three modes share the shell. Work shows the work nav; Life (/mastery) and
  // Athlete (/athlete) are self-contained pages with their own tabs.
  const mode: "work" | "life" | "athlete" = pathname.startsWith("/mastery") ? "life" : pathname.startsWith("/athlete") ? "athlete" : "work";
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<CaptureTab>("task");
  const [prefill, setPrefill] = useState<CapturePrefill | undefined>(undefined);
  const [backdate, setBackdate] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setTab("task");
        setPrefill(undefined);
        setBackdate(false);
        setOpen(true);
      }
    };
    const onCapture = (e: Event) => {
      const d = (e as CustomEvent).detail;
      const t: CaptureTab = typeof d === "string" ? (d as CaptureTab) : d?.tab || "task";
      setPrefill(typeof d === "object" && d ? d.prefill : undefined);
      setBackdate(!!(typeof d === "object" && d && d.backdate));
      setTab(t);
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("cc:capture", onCapture);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("cc:capture", onCapture);
    };
  }, []);

  return (
    <>
      <header className="sticky top-0 z-40 flex justify-center px-4 pt-5">
        <div className="glass flex flex-wrap items-center justify-center gap-1.5 rounded-full p-1.5 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)]" style={{ background: "rgba(18,20,24,0.62)" }}>
          <Link href="/today" aria-label="Command Center home" className="flex h-9 w-9 items-center justify-center rounded-full" style={{ background: "conic-gradient(from 210deg, #F4F7F9, #9DB7C6, #E9D9C3, #F4F7F9)" }}>
            <span className="h-7 w-7 rounded-full bg-[#0c0d10]" />
          </Link>
          <div className="flex gap-0.5 rounded-full border border-[var(--glass-line)] p-0.5">
            {MODES.map((m) =>
              m.id === mode ? (
                <span key={m.id} className="seg seg-on inline-flex items-center">
                  {m.label}
                </span>
              ) : (
                <TransitionLink key={m.id} href={m.href} className="seg inline-flex items-center">
                  {m.label}
                </TransitionLink>
              )
            )}
          </div>
          {mode === "work" && (
          <nav aria-label="Primary" className="flex flex-wrap gap-0.5">
            {NAV.map((n) => {
              const on = n.match.some((m) => pathname.startsWith(m));
              return (
                <Link key={n.href} href={n.href} className={`seg inline-flex h-11 items-center ${on ? "seg-on" : ""}`}>
                  {n.label}
                </Link>
              );
            })}
          </nav>
          )}
          <button
            type="button"
            onClick={() => {
              setTab("task");
              setPrefill(undefined);
              setOpen(true);
            }}
            className="btn h-11 gap-2"
            aria-label="Capture (Command K)"
          >
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span className="font-mono text-[11.5px] text-ink2">⌘K</span>
          </button>
        </div>
      </header>
      <QuickAdd open={open} tab={tab} prefill={prefill} backdate={backdate} onClose={close} people={people} categories={categories} projects={projects} spocs={spocs} />
    </>
  );
}
