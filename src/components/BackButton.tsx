"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

// In-app back navigation that follows your click journey.
// NavTracker (mounted once in the app shell) keeps a short trail of the pages
// you visited this session; BackButton returns to the previous one with
// router.back(), so the page comes back as you left it. With no in-app history
// (opened in a new tab, or from a link elsewhere) it goes to a sensible fallback.

const KEY = "cc-nav-trail";
const read = (): string[] => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
};
const write = (t: string[]) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(t.slice(-50)));
  } catch {}
};

export function NavTracker() {
  const pathname = usePathname();
  const sp = useSearchParams();
  useEffect(() => {
    const url = pathname + (sp && sp.toString() ? `?${sp.toString()}` : "");
    const t = read();
    if (t.length >= 2 && t[t.length - 2] === url) t.pop(); // went back
    else if (t[t.length - 1] !== url) t.push(url);
    write(t);
  }, [pathname, sp]);
  return null;
}

const TABS: Record<string, string> = { review: "Weekly review", journal: "Journal", team: "Team", report: "CA report" };
export function labelFor(url: string): string {
  const [path, q = ""] = url.split("?");
  if (path.startsWith("/today")) return "Cockpit";
  if (path.startsWith("/work")) return "All work";
  if (path === "/projects") return "Projects";
  if (path.startsWith("/project/")) return path === "/project/adhoc" ? "Ad Hoc" : "Project";
  if (path.startsWith("/task/")) return "Task";
  if (path.startsWith("/dashboard")) {
    const tab = new URLSearchParams(q).get("tab");
    return tab && TABS[tab] ? TABS[tab] : "Dashboard";
  }
  if (path.startsWith("/mastery")) return "Life";
  if (path.startsWith("/athlete")) return "Athlete";
  return "Back";
}

export default function BackButton({ fallback, fallbackLabel }: { fallback: string; fallbackLabel: string }) {
  const router = useRouter();
  const [prev, setPrev] = useState<string | null>(null);
  useEffect(() => {
    // The shell's tracker may not have recorded this page yet (child effects run first).
    const cur = window.location.pathname + window.location.search;
    const t = read();
    const trail = t[t.length - 1] === cur ? t.slice(0, -1) : t;
    setPrev(trail.length ? trail[trail.length - 1] : null);
  }, []);
  const label = prev ? labelFor(prev) : fallbackLabel;
  return (
    <button
      type="button"
      onClick={() => (prev ? router.back() : router.push(fallback))}
      className="inline-flex w-fit items-center gap-1.5 font-medium text-ink2 hover:text-ink"
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
        <path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Back to {label}
    </button>
  );
}
