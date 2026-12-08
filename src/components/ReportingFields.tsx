"use client";

import { useEffect, useState, useTransition } from "react";
import { setTaskReporting, setTaskSpocs } from "@/app/actions/reporting";
import { EFFORT_MODES, WORK_TYPES, spocLabel, workTypeLabel, type Spoc } from "@/lib/reporting-shared";

// A task's reporting tags (CA report): work type, consumer/SPOC, effort and,
// for automation, hours saved per month. Each change saves on its own.
// `row` = the compact one-line layout used in the report's tagging list.
export default function ReportingFields({
  taskId,
  spocs,
  derivedType,
  initial,
  row = false
}: {
  taskId: string;
  spocs: Spoc[];
  derivedType: string;
  initial: { work_type: string | null; spoc_id: string | null; spoc_ids?: string[]; effort_mode: string | null; hours_saved: number | null };
  row?: boolean;
}) {
  const [v, setV] = useState(initial);
  // Primary (task.spoc_id) first, then the rest.
  const initIds = Array.from(new Set([initial.spoc_id, ...(initial.spoc_ids || [])].filter(Boolean) as string[]));
  const [ids, setIds] = useState<string[]>(initIds);
  useEffect(() => setIds(initIds), [initIds.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  // Several consumers per task; the first one is the primary.
  function saveSpocs(next: string[]) {
    setIds(next);
    start(() => {
      setTaskSpocs(taskId, next).then((r) =>
        setErr(!r.ok ? "Couldn't save: run supabase/migration-reporting.sql first." : !r.multi && next.length > 1 ? "Only the first SPOC was saved: run supabase/migration-task-spocs.sql." : "")
      );
    });
  }
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  useEffect(() => setV(initial), [initial.work_type, initial.spoc_id, initial.effort_mode, initial.hours_saved]); // eslint-disable-line react-hooks/exhaustive-deps

  function save(patch: Partial<typeof v>) {
    setV((x) => ({ ...x, ...patch }));
    start(() => {
      setTaskReporting({ taskId, ...patch }).then((ok) => setErr(ok ? "" : "Couldn't save: run supabase/migration-reporting.sql first."));
    });
  }
  const type = v.work_type || derivedType;
  const sel = `field ${row ? "h-8 text-[12.5px]" : "h-9 text-[13px]"} py-0`;

  const fields = (
    <>
      <select aria-label="Work type" className={sel} value={v.work_type || ""} disabled={pending} onChange={(e) => save({ work_type: e.target.value || null })}>
        <option value="">{`Auto · ${workTypeLabel(derivedType)}`}</option>
        {WORK_TYPES.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <div className={`flex flex-wrap items-center gap-1 ${row ? "" : "w-full"}`}>
        {ids.map((id, n) => {
          const sp = spocs.find((s) => s.id === id);
          return (
            <span key={id} className={`chip ${n === 0 ? "chip-accent" : "chip-gray"} inline-flex items-center gap-1`} title={n === 0 ? "Primary consumer" : "Also consumes this"}>
              {sp ? spocLabel(sp) : "Unknown SPOC"}
              <button type="button" aria-label={`Remove ${sp?.name || "SPOC"}`} disabled={pending} onClick={() => saveSpocs(ids.filter((x) => x !== id))} className="opacity-70 hover:opacity-100">
                ×
              </button>
            </span>
          );
        })}
        <select
          aria-label="Add consumer / SPOC"
          className={`${sel} ${row ? "" : "w-full"}`}
          value=""
          disabled={pending}
          onChange={(e) => e.target.value && saveSpocs([...ids, e.target.value])}
        >
          <option value="">{spocs.length ? (ids.length ? "+ Add another SPOC" : "Consumer / SPOC…") : "No SPOCs yet (Team tab)"}</option>
          {spocs
            .filter((s) => s.active && !ids.includes(s.id))
            .map((s) => (
              <option key={s.id} value={s.id}>
                {spocLabel(s)}
              </option>
            ))}
        </select>
      </div>
      <select aria-label="Effort" className={sel} value={v.effort_mode || ""} disabled={pending} onChange={(e) => save({ effort_mode: e.target.value || null })}>
        <option value="">Effort…</option>
        {EFFORT_MODES.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {type === "automation" && (
        <input
          type="number"
          min="0"
          step="0.5"
          aria-label="Hours saved per month"
          placeholder="Hrs saved / month"
          defaultValue={v.hours_saved ?? ""}
          className={`${sel} ${row ? "w-[130px]" : ""}`}
          onBlur={(e) => {
            const n = e.target.value === "" ? null : Number(e.target.value);
            if (n !== v.hours_saved) save({ hours_saved: n });
          }}
        />
      )}
    </>
  );

  if (row)
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {fields}
        {err && <span className="text-[12px] text-amber">{err}</span>}
      </div>
    );
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] text-ink3">Reporting</span>
      {fields}
      {err && <span className="text-[12px] text-amber">{err}</span>}
    </div>
  );
}
