"use client";

import { openCapture } from "@/components/RunwayNav";

// Opens Capture's task form with "Happened earlier?" open, for work that was
// missed when it happened and is being logged with its real dates.
export default function LogMissedButton() {
  return (
    <button type="button" className="btn btn-sm" onClick={() => openCapture("task", undefined, true)}>
      Log a missed task
    </button>
  );
}
