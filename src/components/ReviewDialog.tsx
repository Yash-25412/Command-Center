"use client";

// The Review hand-over popup. Two moments need a few details, so a status
// change pauses here instead of saving straight away:
//   into Review   -> delivered on (default today), who reviews, chase date (+2 days)
//   out of Review -> changes requested: the new due date (and an optional note)
// Approving (Review -> Done) doesn't open this; it closes the task as usual.

import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { sendBackFromReview, sendToReview } from "@/app/actions/review";
import { addDaysISO, fmtDateWeekday, istToday } from "@/lib/format";

export type ReviewMove = { taskId: string; title: string; from: string; to: string; due: string | null };

export function needsReviewDialog(from: string, to: string) {
  if (from === to) return false;
  return to === "review" || (from === "review" && to !== "done");
}

export default function ReviewDialog({ move, onDone, onCancel }: { move: ReviewMove; onDone: () => void; onCancel: () => void }) {
  const today = istToday();
  const into = move.to === "review";
  const [deliveredOn, setDeliveredOn] = useState(today);
  const [reviewer, setReviewer] = useState("");
  const [chaseOn, setChaseOn] = useState(addDaysISO(today, 2));
  const [due, setDue] = useState(addDaysISO(today, 2));
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();
  const onTime = into && move.due ? deliveredOn <= move.due : null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(() => {
      (into
        ? sendToReview({ taskId: move.taskId, from: move.from, reviewer, chaseOn: chaseOn || null, deliveredOn: deliveredOn || null })
        : sendBackFromReview({ taskId: move.taskId, to: move.to, dueDate: due || null, note })
      )
        .then(onDone)
        .catch(onDone);
    });
  }

  // Rendered at page level (portal): inside a card, glass/animation styles
  // trap position:fixed and later cards would paint over the popup.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);
  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-start justify-center bg-black/50 px-4 pt-[14vh] backdrop-blur-md" onClick={onCancel}>
      <form
        role="dialog"
        aria-label={into ? "Deliver for review" : "Changes requested"}
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="rise glass flex w-full max-w-[480px] flex-col gap-4 rounded-[24px] p-5 shadow-[0_40px_120px_-30px_rgba(0,0,0,0.85)]"
        style={{ background: "rgba(14,16,19,0.94)" }}
      >
        <div className="flex flex-col gap-1">
          <span className="eyebrow text-teal">{into ? "Deliver for review" : "Changes requested"}</span>
          <span className="text-[17px] font-medium leading-snug">{move.title}</span>
          <span className="text-[12.5px] text-ink3">
            {into
              ? "The deadline clock stops at delivery. It won't sit in the Vault or count as a breach while it's with the reviewer."
              : `Back to ${move.to}. Your earlier delivery stands; set the date the changes are due.`}
          </span>
        </div>

        {into ? (
          <>
            <label className="flex flex-col gap-1.5">
              <span className="eyebrow">Reviewed by</span>
              <input autoFocus className="field" placeholder="e.g. Finance leadership, Category team" value={reviewer} onChange={(e) => setReviewer(e.target.value)} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="eyebrow">Delivered on</span>
                <input type="date" className="field" value={deliveredOn} max={today} onChange={(e) => setDeliveredOn(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="eyebrow">Chase reviewer on</span>
                <input type="date" className="field" value={chaseOn} min={today} onChange={(e) => setChaseOn(e.target.value)} />
              </label>
            </div>
            {onTime !== null && (
              <span className={`text-[12.5px] ${onTime ? "text-green" : "text-amber"}`}>
                {onTime ? `On time · due ${fmtDateWeekday(move.due)}` : `After the due date (${fmtDateWeekday(move.due)})`}
              </span>
            )}
          </>
        ) : (
          <>
            <label className="flex flex-col gap-1.5">
              <span className="eyebrow">New due date</span>
              <input autoFocus type="date" required className="field" value={due} min={today} onChange={(e) => setDue(e.target.value)} />
              {move.due && <span className="text-[12px] text-ink3">Was due {fmtDateWeekday(move.due)}</span>}
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="eyebrow">What changed (optional)</span>
              <input className="field" placeholder="e.g. add the Q3 split by channel" value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
          </>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn btn-pri" disabled={pending}>
            {pending ? "Saving…" : into ? "Deliver for review" : "Send back with new date"}
          </button>
        </div>
      </form>
    </div>
  , document.body);
}

// Cockpit button for a review that came back with changes (always back to Active).
export function ChangesRequestedButton({ taskId, title, due }: { taskId: string; title: string; due: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}>
        Changes requested
      </button>
      {open && <ReviewDialog move={{ taskId, title, from: "review", to: "active", due }} onDone={() => setOpen(false)} onCancel={() => setOpen(false)} />}
    </>
  );
}
