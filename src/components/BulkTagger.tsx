"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { bulkSetReporting } from "@/app/actions/reporting";
import ReportingFields from "@/components/ReportingFields";
import { EFFORT_MODES, WORK_TYPES, spocLabel, workTypeLabel, type Spoc } from "@/lib/reporting-shared";
import type { TagRow } from "@/lib/reporting";

// CA report backfill: filter this FY's tasks (missing tags / all, project,
// owner, work type, text), tick many (or "select all shown"), and apply work
// type, effort and SPOCs to all of them at once. Each row also keeps its own
// pickers for one-off fixes.
export default function BulkTagger({ rows, spocs }: { rows: TagRow[]; spocs: Spoc[] }) {
  const router = useRouter();
  const [show, setShow] = useState<"missing" | "all">("missing");
  const [project, setProject] = useState("");
  const [owner, setOwner] = useState("");
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [wt, setWt] = useState("");
  const [effort, setEffort] = useState("");
  const [addSpocs, setAddSpocs] = useState<string[]>([]);
  const [spocMode, setSpocMode] = useState<"add" | "replace">("add");
  const [msg, setMsg] = useState("");
  const [limit, setLimit] = useState(80);
  const [pending, start] = useTransition();

  const projects = useMemo(() => Array.from(new Set(rows.map((r) => r.project))).sort(), [rows]);
  const owners = useMemo(() => Array.from(new Set(rows.flatMap((r) => r.owner.split(", ")).filter((x) => x && x !== "—"))).sort(), [rows]);
  const shown = rows.filter(
    (r) =>
      (show === "all" || r.missing) &&
      (!project || r.project === project) &&
      (!owner || r.owner.split(", ").includes(owner)) &&
      (!type || (r.work_type || r.derivedType) === type) &&
      (!q || r.title.toLowerCase().includes(q.toLowerCase()))
  );
  const visible = shown.slice(0, limit);
  const allShownSelected = shown.length > 0 && shown.every((r) => sel.has(r.id));
  const toggle = (id: string) =>
    setSel((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const nothingToApply = !wt && !effort && !addSpocs.length;

  function apply() {
    const ids = Array.from(sel);
    start(() => {
      bulkSetReporting({ ids, work_type: wt || undefined, effort_mode: effort || undefined, spocIds: addSpocs, spocMode }).then((r) => {
        setMsg(r.ok ? `Updated ${r.count} task${r.count === 1 ? "" : "s"}.` : "Couldn't save: run supabase/migration-reporting.sql first.");
        if (r.ok) {
          setSel(new Set());
          router.refresh();
        }
      });
    });
  }

  const f = "field h-8 py-0 text-[12.5px]";
  return (
    <div className="flex flex-col gap-3">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex gap-1">
          <button type="button" className={`pill ${show === "missing" ? "pill-on" : ""}`} onClick={() => setShow("missing")}>
            Missing tags · {rows.filter((r) => r.missing).length}
          </button>
          <button type="button" className={`pill ${show === "all" ? "pill-on" : ""}`} onClick={() => setShow("all")}>
            All this FY · {rows.length}
          </button>
        </div>
        <select className={f} value={project} onChange={(e) => setProject(e.target.value)} aria-label="Project">
          <option value="">All projects</option>
          {projects.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <select className={f} value={owner} onChange={(e) => setOwner(e.target.value)} aria-label="Owner">
          <option value="">All owners</option>
          {owners.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <select className={f} value={type} onChange={(e) => setType(e.target.value)} aria-label="Work type">
          <option value="">All work types</option>
          {WORK_TYPES.map((w) => (
            <option key={w.value} value={w.value}>
              {w.label}
            </option>
          ))}
        </select>
        <input className={`${f} w-[170px]`} placeholder="Search title…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {/* Bulk bar */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-[14px] border border-[var(--glass-line2)] bg-[rgba(255,255,255,0.02)] p-2.5">
        <label className="flex items-center gap-2 text-[12.5px] text-ink2">
          <input
            type="checkbox"
            checked={allShownSelected}
            onChange={() => setSel(allShownSelected ? new Set() : new Set(shown.map((r) => r.id)))}
          />
          Select all {shown.length} shown
        </label>
        <span className="mx-1 font-mono text-[11.5px] text-ink3">{sel.size} selected →</span>
        <select className={f} value={wt} onChange={(e) => setWt(e.target.value)} aria-label="Set work type">
          <option value="">Work type: keep</option>
          <option value="auto">Auto (derived)</option>
          {WORK_TYPES.map((w) => (
            <option key={w.value} value={w.value}>
              {w.label}
            </option>
          ))}
        </select>
        <select className={f} value={effort} onChange={(e) => setEffort(e.target.value)} aria-label="Set effort">
          <option value="">Effort: keep</option>
          {EFFORT_MODES.map((w) => (
            <option key={w.value} value={w.value}>
              {w.label}
            </option>
          ))}
        </select>
        <select className={f} value="" onChange={(e) => e.target.value && setAddSpocs((a) => [...a, e.target.value])} aria-label="Add SPOC">
          <option value="">{spocs.length ? "+ SPOC" : "No SPOCs yet"}</option>
          {spocs
            .filter((s) => s.active && !addSpocs.includes(s.id))
            .map((s) => (
              <option key={s.id} value={s.id}>
                {spocLabel(s)}
              </option>
            ))}
        </select>
        {addSpocs.map((id) => (
          <span key={id} className="chip chip-accent inline-flex items-center gap-1">
            {spocs.find((s) => s.id === id)?.name}
            <button type="button" onClick={() => setAddSpocs((a) => a.filter((x) => x !== id))} aria-label="Remove">
              ×
            </button>
          </span>
        ))}
        {addSpocs.length > 0 && (
          <select className={f} value={spocMode} onChange={(e) => setSpocMode(e.target.value as "add" | "replace")} aria-label="SPOC mode">
            <option value="add">add to existing SPOCs</option>
            <option value="replace">replace existing SPOCs</option>
          </select>
        )}
        <button type="button" className="btn btn-pri btn-sm ml-auto" disabled={pending || !sel.size || nothingToApply} onClick={apply}>
          {pending ? "Applying…" : `Apply to ${sel.size}`}
        </button>
        {msg && <span className="w-full text-[12.5px] text-ink3">{msg}</span>}
      </div>

      {/* Rows */}
      <div className="flex flex-col">
        {visible.map((t) => (
          <div key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[var(--glass-line)] py-2.5 first:border-t-0">
            <input type="checkbox" checked={sel.has(t.id)} onChange={() => toggle(t.id)} aria-label={`Select ${t.title}`} />
            <Link href={`/task/${t.id}`} className="min-w-[200px] flex-1">
              <span className="block text-[13.5px] font-medium">{t.title}</span>
              <span className="block text-[12px] text-ink3">
                {t.owner} · {t.project} · {workTypeLabel(t.work_type || t.derivedType)}
                {t.created ? ` · ${t.created}` : ""}
              </span>
            </Link>
            <ReportingFields
              row
              taskId={t.id}
              spocs={spocs}
              derivedType={t.derivedType}
              initial={{ work_type: t.work_type, spoc_id: t.spoc_id, spoc_ids: t.spoc_ids, effort_mode: t.effort_mode, hours_saved: t.hours_saved }}
            />
          </div>
        ))}
        {shown.length === 0 && <p className="py-3 text-[13px] text-ink3">Nothing matches these filters{show === "missing" ? " — everything here is tagged" : ""}.</p>}
        {shown.length > limit && (
          <button type="button" className="btn btn-sm mt-2 self-start" onClick={() => setLimit((l) => l + 80)}>
            Show more ({shown.length - limit} left)
          </button>
        )}
      </div>
    </div>
  );
}
