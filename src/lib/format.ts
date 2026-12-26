export function fmtDate(d: string | null | undefined): string {
  if (!d) return "";
  const date = new Date(d + (d.length === 10 ? "T00:00:00" : ""));
  return date.toLocaleDateString("en-US", { day: "numeric", month: "short" });
}

export function fmtDateWeekday(d: string | null | undefined): string {
  if (!d) return "";
  const date = new Date(d + (d.length === 10 ? "T00:00:00" : ""));
  return date.toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short" });
}

export function daysBetween(a: Date, b: Date): number {
  const ms = new Date(a.toDateString()).getTime() - new Date(b.toDateString()).getTime();
  return Math.round(ms / 86400000);
}

// The app's "day" is an Indian Standard Time day. Servers run in UTC, so
// without this the cockpit would flip to tomorrow at 5:30am IST and a task
// ticked off at 1am IST would count for the wrong day.
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
export function istToday(): string {
  return new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);
}
export function istDate(ts: string | null | undefined): string | null {
  if (!ts) return null;
  if (ts.length === 10) return ts;
  return new Date(new Date(ts).getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}
export function addDaysISO(d: string, n: number): string {
  const x = new Date(d + "T00:00:00Z");
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}
export function diffDaysISO(a: string, b: string): number {
  return Math.round((new Date(a + "T00:00:00Z").getTime() - new Date(b + "T00:00:00Z").getTime()) / 86400000);
}

export function dueLabel(due: string | null): { label: string; overdue: boolean; cls: string } {
  if (!due) return { label: "No date", overdue: false, cls: "chip-gray" };
  const today = new Date();
  const d = new Date(due + "T00:00:00");
  const diff = daysBetween(d, today);
  if (diff < 0) return { label: `${-diff}d late`, overdue: true, cls: "chip-red" };
  if (diff === 0) return { label: "Today", overdue: false, cls: "chip-amber" };
  if (diff === 1) return { label: "Tomorrow", overdue: false, cls: "chip-amber" };
  return { label: fmtDateWeekday(due), overdue: false, cls: "chip-gray" };
}

// Status-aware version of dueLabel — the "3d late" countdown only makes
// sense while a task is still actively being worked. Once it's Done or
// Blocked, the clock stops: Done shows a plain "Done" chip, Blocked shows
// the due date without an escalating lateness count.
// A task in Review was delivered: the deadline clock stops at delivered_at.
export function taskDueLabel(status: string, due: string | null, delivered?: string | null): { label: string; overdue: boolean; cls: string } {
  if (status === "review") {
    const d = istDate(delivered || null);
    return { label: d ? `Delivered ${fmtDateWeekday(d)}` : "In review", overdue: false, cls: "chip-teal" };
  }
  if (status === "done") return { label: "Done", overdue: false, cls: "chip-green" };
  if (status === "cancelled") return { label: "Cancelled", overdue: false, cls: "chip-gray" };
  if (status === "blocked") {
    if (!due) return { label: "No date", overdue: false, cls: "chip-red" };
    return { label: fmtDateWeekday(due), overdue: false, cls: "chip-red" };
  }
  return dueLabel(due);
}

// ---- Recurring tasks ----
export const RECUR_OPTIONS: { value: string; label: string }[] = [
  { value: "daily", label: "Daily" },
  { value: "weekdays", label: "Weekdays" },
  { value: "weekly", label: "Weekly" },
  { value: "fortnightly", label: "Fortnightly" },
  { value: "monthly", label: "Monthly" },
  // Longer cadences need migration-reporting.sql (the check constraint).
  { value: "quarterly", label: "Quarterly" },
  { value: "halfyearly", label: "Half-yearly" },
  { value: "annual", label: "Annual" },
  // No fixed schedule: comes back whenever requested (migration-asneeded.sql).
  { value: "asneeded", label: "As needed" }
];
export function recurLabel(every: string | null | undefined): string {
  return RECUR_OPTIONS.find((o) => o.value === every)?.label || "";
}
// The next occurrence after `from` (YYYY-MM-DD) for a cadence.
export function stepRecurrence(from: string, every: string): string {
  if (every === "asneeded") return from; // no schedule; callers must not loop on it
  if (every === "daily") return addDaysISO(from, 1);
  if (every === "weekly") return addDaysISO(from, 7);
  if (every === "fortnightly") return addDaysISO(from, 14);
  if (every === "weekdays") {
    let d = addDaysISO(from, 1);
    while ([0, 6].includes(new Date(d + "T00:00:00Z").getUTCDay())) d = addDaysISO(d, 1);
    return d;
  }
  // monthly / quarterly / half-yearly / annual: same day N months later,
  // clamped to that month's last day
  const step = every === "quarterly" ? 3 : every === "halfyearly" ? 6 : every === "annual" ? 12 : 1;
  const [y, m, day] = from.split("-").map(Number);
  const idx = m - 1 + step;
  const ny = y + Math.floor(idx / 12);
  const nm = (idx % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${String(nm).padStart(2, "0")}-${String(Math.min(day, last)).padStart(2, "0")}`;
}
// Next due date after delivering the occurrence due on `due` (or today if the
// task had no date). Missed occurrences don't stack up: it steps forward until
// it reaches today or later.
export function nextRecurrence(due: string | null, every: string, today: string): string {
  if (every === "asneeded") return today; // unused: as-needed tasks park with no due date
  let d = stepRecurrence(due || today, every);
  let guard = 0;
  while (d < today && guard++ < 400) d = stepRecurrence(d, every);
  return d;
}
