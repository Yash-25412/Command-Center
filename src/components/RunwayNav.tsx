"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { getSnapshot } from "@/app/actions/cc";
import type { Snapshot } from "@/lib/cc/model";
import { CaptureOnly } from "./cc/CommandCenter";
import TransitionLink from "./TransitionLink";

// The top bar on Life (/mastery) and Athlete (/athlete), which are
// self-contained pages with their own tabs. The work side has its own bar with
// its tabs in it (cc/views/Shell.tsx). The + opens the same add form as there.
const MODES = [
  { id: "work", label: "Work", href: "/today" },
  { id: "life", label: "Life", href: "/mastery" },
  { id: "athlete", label: "Athlete", href: "/athlete" }
] as const;

export default function RunwayNav() {
  const pathname = usePathname() || "";
  const mode = pathname.startsWith("/athlete") ? "athlete" : "life";
  const [data, setData] = useState<Snapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const open = useCallback(async () => {
    setBusy(true);
    try {
      setData(await getSnapshot());
    } catch {
      window.alert("Could not open the form. Check your connection and try again.");
    }
    setBusy(false);
  }, []);
  const close = useCallback(() => setData(null), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!data && !busy) open();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, data, busy]);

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
          <button type="button" onClick={open} disabled={busy} className="btn h-11 gap-2" aria-label="Add something (Command K)">
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span className="font-mono text-[11.5px] text-ink2">⌘K</span>
          </button>
        </div>
      </header>
      {data && <CaptureOnly data={data} phone={false} onClose={close} />}
    </>
  );
}
