"use client";

import { useTransition } from "react";
import { setRecurrence, activateOccurrence } from "@/app/actions/recurring";
import { RECUR_OPTIONS, fmtDateWeekday } from "@/lib/format";

// Sidebar control on the task page: pick a cadence (or none). While the task is
// parked in Recurring, "Start this occurrence" stamps activated_at and makes it
// Active; finishing it (tick / Done) stamps delivered_at and schedules the next.
export default function RecurrencePanel({
  taskId,
  every,
  status,
  due
}: {
  taskId: string;
  every: string | null;
  status: string;
  due: string | null;
}) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-[13px] text-ink3">Repeats</span>
      <select
        aria-label="Repeats"
        className="field h-9 py-0 text-[13px]"
        value={every || ""}
        disabled={pending}
        onChange={(e) => {
          const fd = new FormData();
          fd.set("taskId", taskId);
          fd.set("every", e.target.value);
          start(() => {
            setRecurrence(fd);
          });
        }}
      >
        <option value="">Doesn’t repeat</option>
        {RECUR_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {every && (
        <>
          <span className="text-[12.5px] text-ink3">
            {status === "recurring" ? "Next occurrence" : "This occurrence due"} ·{" "}
            <span className="font-mono text-ink">{due ? fmtDateWeekday(due) : "—"}</span>
          </span>
          {status === "recurring" ? (
            <button
              type="button"
              disabled={pending}
              className="btn btn-pri btn-sm justify-center"
              onClick={() =>
                start(() => {
                  activateOccurrence(taskId);
                })
              }
            >
              Start this occurrence
            </button>
          ) : (
            <span className="text-[12px] leading-snug text-ink3">
              In progress. Mark it Done (or tick it) to log delivery and schedule the next one.
            </span>
          )}
        </>
      )}
    </div>
  );
}
