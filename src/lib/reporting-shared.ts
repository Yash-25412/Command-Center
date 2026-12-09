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

/* ---------- Brief CA report ----------
   A crisp version of the six detailed sections (same data, fewer columns,
   shortened text, SPOC names only), built from the detailed sections so the
   two downloads always agree. Pure: runs on the client for export. */
type Sec = { key: string; title: string; note?: string; columns: string[]; rows: string[][] };

const clip = (s: string, n: number) => (s && s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s || "—");
// "Ayush Satyam · ECOM Business Team; Org Wide · Organisation-wide" -> "Ayush Satyam, Org Wide"
const names = (s: string, max = 2) => {
  if (!s || s === "—") return "—";
  const all = s.split(";").map((x) => x.split(" · ")[0].trim()).filter(Boolean);
  return all.slice(0, max).join(", ") + (all.length > max ? ` +${all.length - max}` : "");
};
const count = (s: string) => (!s || s === "—" ? "0" : String(s.split(";").filter((x) => x.trim()).length));

export function briefSections(sections: Sec[], fyName: string): { summary: string; sections: Sec[] } {
  const by = (k: string) => sections.find((s) => s.key === k);
  const pick = (s: Sec | undefined, cols: [string, string, (v: string) => string][], extra?: Partial<Sec>): Sec | null => {
    if (!s) return null;
    const idx = cols.map(([src]) => s.columns.indexOf(src));
    return {
      key: s.key,
      title: s.title,
      note: s.note,
      columns: cols.map(([, label]) => label),
      rows: s.rows.map((r) => cols.map(([, , f], i) => f(idx[i] >= 0 ? r[idx[i]] || "" : ""))),
      ...extra
    };
  };
  const id = (v: string) => v || "—";
  const out = [
    pick(by("members"), [
      ["Member", "Member", id],
      ["Role", "Role", id],
      ["Operating scope", "Scope", (v) => clip(v, 90)],
      ["Business SPOCs", "Key SPOCs", (v) => names(v, 3)],
      ["Regular deliverables", "Deliverables", count],
      ["Delivered (FY)", "Delivered FY", id],
      ["On time", "On time", id],
      ["Impact stories", "Impact stories", count]
    ]),
    pick(by("activities"), [
      ["Frequency", "Frequency", id],
      ["Deliverable", "Deliverable", (v) => clip(v, 60)],
      ["Owner", "Owner", id],
      ["Consumer / SPOC", "SPOC", (v) => names(v)],
      ["Effort", "Effort", id],
      ["Delivered (FY)", "Runs FY", id]
    ]),
    pick(by("impact"), [
      ["FY", "FY", id],
      ["Story", "Story", (v) => clip(v, 70)],
      ["CA team", "CA team", id],
      ["Delta", "Impact", (v) => clip(v, 120)],
      ["SPOC", "SPOC", (v) => names(v)]
    ]),
    pick(by("adhoc"), [
      ["Activity", "Activity", (v) => clip(v, 60)],
      ["Purpose", "Purpose", (v) => clip(v, 80)],
      ["Consumer / SPOC", "Requested by", (v) => names(v)],
      ["Owner", "Owner", id],
      ["Status", "Status", id]
    ]),
    pick(by("proactive"), [
      ["Project", "Project", (v) => clip(v, 60)],
      ["Function / SPOC", "For", (v) => names(v)],
      ["Owner", "Owner", id],
      ["Status", "Status", id],
      ["Tasks done", "Tasks done", id]
    ]),
    pick(by("month"), [
      ["Task", "Task", (v) => clip(v, 60)],
      ["Type", "Type", id],
      ["Owner", "Owner", id],
      ["Delivered", "Delivered", id]
    ])
  ].filter(Boolean) as Sec[];

  const act = by("activities");
  const effortIdx = act ? act.columns.indexOf("Effort") : -1;
  const automated = act ? act.rows.filter((r) => /automated/i.test(r[effortIdx] || "") && !/semi/i.test(r[effortIdx] || "")).length : 0;
  const summary = [
    fyName,
    `${by("members")?.rows.length || 0} members`,
    `${act?.rows.length || 0} deliverables (${automated} fully automated)`,
    `${by("impact")?.rows.length || 0} impact stories`,
    `${by("adhoc")?.rows.length || 0} ad-hoc requests`,
    `${by("proactive")?.rows.length || 0} proactive initiatives`,
    by("month")?.note ? `This month: ${by("month")!.note}` : ""
  ]
    .filter(Boolean)
    .join(" · ");
  return { summary, sections: out };
}
