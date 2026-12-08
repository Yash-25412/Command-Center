// CA reporting vocabulary, shared by server and client. Financial year runs
// April to March (Indian FY); "FY 2026-27" = 1 Apr 2026 to 31 Mar 2027.

export type Spoc = { id: string; name: string; function: string | null; team: string | null; active: boolean };

export const WORK_TYPES: { value: string; label: string }[] = [
  { value: "deliverable", label: "Deliverable" },
  { value: "adhoc", label: "Ad-hoc request" },
  { value: "proactive", label: "Proactive" },
  { value: "automation", label: "Automation" },
  { value: "project", label: "Project work" }
];
export const EFFORT_MODES: { value: string; label: string }[] = [
  { value: "manual", label: "Manual" },
  { value: "semi", label: "Semi-automated" },
  { value: "automated", label: "Automated" }
];
export const workTypeLabel = (v: string | null | undefined) => WORK_TYPES.find((w) => w.value === v)?.label || "";
export const effortLabel = (v: string | null | undefined) => EFFORT_MODES.find((w) => w.value === v)?.label || "";

// The type used in reports: the explicit tag, else derived from how the task
// was set up (recurring -> deliverable, no project -> ad-hoc, a proactive
// project -> proactive, otherwise project work).
export function effectiveWorkType(
  t: { work_type?: string | null; recur_every?: string | null; project_id?: string | null },
  projectOrigin?: string | null
): string {
  if (t.work_type) return t.work_type;
  if (t.recur_every) return "deliverable";
  if (!t.project_id) return "adhoc";
  if (projectOrigin === "proactive") return "proactive";
  return "project";
}

// FY start year for a YYYY-MM-DD date (April onwards belongs to that year's FY).
export function fyStartOf(date: string): number {
  const [y, m] = date.split("-").map(Number);
  return m >= 4 ? y : y - 1;
}
export function fyRange(startYear: number): [string, string] {
  return [`${startYear}-04-01`, `${startYear + 1}-03-31`];
}
export const fyLabel = (startYear: number) => `FY ${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;

export function spocLabel(s: Spoc | null | undefined): string {
  if (!s) return "";
  return [s.name, s.function].filter(Boolean).join(" · ");
}

// Cadence buckets for the activity breakdown.
export const CADENCE_BUCKETS: { key: string; label: string; every: string[] }[] = [
  { key: "daily", label: "Daily", every: ["daily", "weekdays"] },
  { key: "weekly", label: "Weekly", every: ["weekly", "fortnightly"] },
  { key: "monthly", label: "Monthly", every: ["monthly"] },
  { key: "quarterly", label: "Quarterly", every: ["quarterly"] },
  { key: "annual", label: "Half-yearly & annual", every: ["halfyearly", "annual"] }
];
