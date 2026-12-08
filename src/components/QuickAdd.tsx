"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { quickAddTask, quickAddStructured, addCapture } from "@/app/actions/tasks";
import { addReminder } from "@/app/actions/reminders";
import { parseQuickAdd, fmtDateWeekday, istToday } from "@/lib/format";
import { EFFORT_MODES, WORK_TYPES } from "@/lib/reporting-shared";

type Person = { id: string; name: string; is_me: boolean };
type Category = { id: string; name: string };
type Project = { id: string; name: string };
export type CaptureTab = "task" | "reminder" | "inbox";
// An inbox capture being turned into a task: its text and id.
export type CapturePrefill = { captureId: string; text: string };

// Capture (⌘K): one door for everything that enters the system.
//   Task     — natural language ("Rahul: reconcile March revenue by fri #revenue !high") or a form.
//   Reminder — a dated nudge for yourself, ad hoc or tied to a project / person.
//   Inbox    — half-formed thoughts to sort later.
// Tasks created without a project land in Ad Hoc.
export default function QuickAdd({
  open,
  tab: initialTab,
  prefill,
  backdate: startBackdated = false,
  onClose,
  people,
  categories,
  projects,
  spocs = []
}: {
  open: boolean;
  tab: CaptureTab;
  prefill?: CapturePrefill;
  backdate?: boolean;
  onClose: () => void;
  people: Person[];
  categories: Category[];
  projects: Project[];
  spocs?: { id: string; name: string; function: string | null }[];
}) {
  const [tab, setTab] = useState<CaptureTab>(initialTab);
  const [mode, setMode] = useState<"text" | "form">("text");
  const [text, setText] = useState("");
  const [when, setWhen] = useState("today");
  // "Happened earlier?": log a missed task with its real (past) dates.
  const [backdate, setBackdate] = useState(false);
  const [outcome, setOutcome] = useState<"open" | "done" | "review">("done");
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setMode(prefill || startBackdated ? "form" : "text");
      setBackdate(startBackdated);
      setOutcome("done");
      setText("");
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open, initialTab, prefill, startBackdated]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const parsed = useMemo(
    () => (tab === "task" && mode === "text" && text.trim() ? parseQuickAdd(text, people.map((p) => p.name)) : null),
    [tab, mode, text, people]
  );

  const pre = useMemo(() => {
    if (!prefill) return null;
    const p = parseQuickAdd(prefill.text, people.map((x) => x.name));
    const who = people.find((x) => x.name.toLowerCase() === (p.doerName || "").toLowerCase());
    const t = (p.title || prefill.text).trim();
    return { title: t.charAt(0).toUpperCase() + t.slice(1), due: p.dueDate || "", priority: p.priority || "med", personId: who?.id || people.find((x) => x.is_me)?.id || "", category: p.categoryName || "" };
  }, [prefill, people]);

  if (!open) return null;

  function submit(action: (fd: FormData) => Promise<void>) {
    return async (fd: FormData) => {
      await action(fd);
      setText("");
      onClose();
    };
  }

  const tabs: [CaptureTab, string][] = [
    ["task", "Task"],
    ["reminder", "Reminder"],
    ["inbox", "Inbox"]
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-[12vh] backdrop-blur-md" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Capture"
        className="rise glass w-full max-w-[640px] rounded-[24px] p-5 shadow-[0_40px_120px_-30px_rgba(0,0,0,0.85)]"
        style={{ background: "rgba(14,16,19,0.92)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center gap-2">
          <div className="inline-flex gap-0.5 rounded-full border border-[var(--glass-line)] p-[3px]">
            {tabs.map(([k, l]) => (
              <button key={k} type="button" onClick={() => setTab(k)} className={`seg ${tab === k ? "seg-on" : ""}`}>
                {l}
              </button>
            ))}
          </div>
          {tab === "task" && (
            <button type="button" onClick={() => setMode(mode === "text" ? "form" : "text")} className="pill ml-1">
              {mode === "text" ? "Use a form" : "Type it"}
            </button>
          )}
          <span className="ml-auto font-mono text-[11px] text-ink3">esc</span>
        </div>

        {tab === "task" && mode === "text" && (
          <form action={submit(quickAddTask)} className="flex flex-col gap-3">
            <input
              ref={inputRef}
              name="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Rahul: share demand model deck by tue #analysis !high"
              aria-label="Task"
              className="field h-[54px] text-[16px]"
            />
            {parsed && (
              <div className="rise flex flex-wrap gap-2">
                {[
                  ["Who", parsed.doerName || "Me"],
                  ["Due", parsed.dueDate ? fmtDateWeekday(parsed.dueDate) : "No date"],
                  ["Category", parsed.categoryName || "—"],
                  ["Priority", parsed.priority],
                  ["Project", "Ad Hoc"]
                ].map(([k, v]) => (
                  <span key={k} className="flex flex-col rounded-[12px] border border-[rgba(220,232,239,0.3)] bg-[var(--accent-bg)] px-3 py-1.5">
                    <span className="text-[10px] tracking-[0.14em] text-ink3">{k.toUpperCase()}</span>
                    <span className="text-[13px] text-white">{v}</span>
                  </span>
                ))}
              </div>
            )}
            <p className="rounded-[12px] bg-white/[0.03] px-3 py-2.5 text-[12.5px] leading-relaxed text-ink3">
              Format: <span className="font-mono text-ink2">Name: task by fri #category !priority</span> — every part optional.
              People: {people.map((p) => (p.is_me ? "Me" : p.name)).join(", ") || "none yet"}. No project means it lands in{" "}
              <span className="text-accent">Ad Hoc</span>.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-pri" disabled={pending}>
                {pending ? "Adding…" : "Add task"}
              </button>
            </div>
          </form>
        )}

        {tab === "task" && mode === "form" && (
          <form key={prefill?.captureId || "new"} action={submit(quickAddStructured)} className="flex flex-col gap-3">
            {prefill && (
              <div className="flex flex-col gap-1 rounded-[14px] border border-dashed border-[var(--glass-line2)] px-3.5 py-2.5">
                <span className="eyebrow">From your inbox</span>
                <span className="text-[13px] leading-snug text-ink2">{prefill.text}</span>
                <input type="hidden" name="captureId" value={prefill.captureId} />
              </div>
            )}
            <input ref={inputRef} name="title" required defaultValue={pre?.title || ""} placeholder="What needs to happen?" aria-label="Title" className="field h-12 text-[15px]" />
            <textarea name="description" rows={2} defaultValue={prefill ? prefill.text : ""} placeholder="Context (optional) — why it matters, links, details" aria-label="Context" className="field resize-none py-2.5 text-[13.5px]" />
            <div className="flex flex-col gap-1.5">
              <span className="eyebrow">Assign to</span>
              <div className="flex flex-wrap gap-x-4 gap-y-2 rounded-[12px] border border-[var(--glass-line)] p-3">
                {people.map((p) => (
                  <label key={p.id} className="flex items-center gap-1.5 text-[13.5px] font-medium">
                    <input type="checkbox" name="personIds" value={p.id} defaultChecked={!!pre && pre.personId === p.id} className="h-3.5 w-3.5 accent-[#dce8ef]" />
                    {p.is_me ? "Me" : p.name}
                  </label>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <select name="projectId" defaultValue="" aria-label="Project" className="field h-11 text-[13.5px]">
                <option value="">Ad Hoc</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select name="categoryId" defaultValue={(pre && categories.find((c) => c.name.toLowerCase() === pre.category.toLowerCase())?.id) || ""} aria-label="Category" className="field h-11 text-[13.5px]">
                <option value="">No category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select name="priority" defaultValue={pre?.priority || "med"} aria-label="Priority" className="field h-11 text-[13.5px]">
                <option value="high">High</option>
                <option value="med">Medium</option>
                <option value="low">Low</option>
              </select>
              <input type="date" name="dueDate" defaultValue={pre?.due || ""} aria-label="Due date" className="field h-11 text-[13.5px]" />
            </div>
            <details className="rounded-[14px] border border-[var(--glass-line)] px-3.5 py-2.5">
              <summary className="cursor-pointer text-[12.5px] text-ink3">Reporting · work type, consumer, effort (optional)</summary>
              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <select name="workType" aria-label="Work type" defaultValue="" className="field h-11 text-[13.5px]">
                  <option value="">Work type · auto</option>
                  {WORK_TYPES.map((w) => (
                    <option key={w.value} value={w.value}>
                      {w.label}
                    </option>
                  ))}
                </select>
                <select name="spocId" aria-label="Consumer / SPOC" defaultValue="" className="field h-11 text-[13.5px]">
                  <option value="">{spocs.length ? "Consumer / SPOC" : "No SPOCs yet"}</option>
                  {spocs.map((s) => (
                    <option key={s.id} value={s.id}>
                      {[s.name, s.function].filter(Boolean).join(" · ")}
                    </option>
                  ))}
                </select>
                <select name="effortMode" aria-label="Effort" defaultValue="" className="field h-11 text-[13.5px]">
                  <option value="">Effort</option>
                  {EFFORT_MODES.map((w) => (
                    <option key={w.value} value={w.value}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </div>
            </details>
            {!backdate ? (
              <button type="button" onClick={() => setBackdate(true)} className="self-start text-[12.5px] text-ink3 underline decoration-dotted underline-offset-4 hover:text-ink2">
                Happened earlier? Log it with past dates
              </button>
            ) : (
              <div className="flex flex-col gap-3 rounded-[14px] border border-dashed border-[var(--glass-line2)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">Logged later · real dates</span>
                  <button type="button" onClick={() => setBackdate(false)} className="text-[12px] text-ink3 hover:text-ink2">
                    Remove
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_auto]">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] text-ink3">Assigned on</span>
                    <input type="date" name="assignedOn" required max={istToday()} className="field h-11 text-[13.5px]" />
                  </label>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[12px] text-ink3">Where it stands</span>
                    <div className="flex gap-1">
                      {(
                        [
                          ["done", "Done"],
                          ["review", "In review"],
                          ["open", "Still open"]
                        ] as const
                      ).map(([v, l]) => (
                        <button key={v} type="button" onClick={() => setOutcome(v)} className={`pill h-11 ${outcome === v ? "pill-on" : ""}`}>
                          {l}
                        </button>
                      ))}
                    </div>
                    <input type="hidden" name="outcome" value={outcome} />
                  </div>
                </div>
                {outcome === "done" && (
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] text-ink3">Done on</span>
                    <input type="date" name="doneOn" required max={istToday()} className="field h-11 text-[13.5px]" />
                  </label>
                )}
                {outcome === "review" && (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-[12px] text-ink3">Delivered for review on</span>
                      <input type="date" name="deliveredOn" required max={istToday()} className="field h-11 text-[13.5px]" />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="text-[12px] text-ink3">Reviewed by</span>
                      <input name="reviewer" placeholder="e.g. Finance leadership" className="field h-11 text-[13.5px]" />
                    </label>
                  </div>
                )}
                <span className="text-[12px] leading-snug text-ink3">
                  {outcome === "open"
                    ? "It goes in as Active from that date; if the due date has passed it lands in the Vault."
                    : "TAT and on-time are worked out from these dates, so the team dashboard and your history stay accurate."}
                </span>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-pri" disabled={pending}>
                {pending ? "Adding…" : prefill ? "Create task" : "Add task"}
              </button>
            </div>
          </form>
        )}

        {tab === "reminder" && (
          <form action={submit(addReminder)} className="flex flex-col gap-3">
            <input
              ref={inputRef}
              name="title"
              required
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Follow up with Suyash on the GRN data"
              aria-label="Reminder"
              className="field h-[54px] text-[16px]"
            />
            <input type="hidden" name="when" value={when} />
            <div className="flex flex-wrap items-center gap-2">
              {[
                ["today", "Today"],
                ["tomorrow", "Tomorrow"],
                ["nextweek", "Next Mon"]
              ].map(([k, l]) => (
                <button key={k} type="button" onClick={() => setWhen(k)} className={`pill ${when === k ? "pill-on" : ""}`}>
                  {l}
                </button>
              ))}
              <input
                type="date"
                aria-label="Pick a date"
                onChange={(e) => e.target.value && setWhen(e.target.value)}
                className="field h-8 w-[150px] py-0 text-[12.5px]"
              />
              <select name="link" defaultValue="" aria-label="Link to" className="field h-8 min-w-[160px] flex-1 py-0 text-[12.5px]">
                <option value="">Ad hoc</option>
                <optgroup label="Project">
                  {projects.map((p) => (
                    <option key={p.id} value={`p:${p.id}`}>
                      {p.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Person">
                  {people
                    .filter((p) => !p.is_me)
                    .map((p) => (
                      <option key={p.id} value={`u:${p.id}`}>
                        {p.name}
                      </option>
                    ))}
                </optgroup>
              </select>
            </div>
            <p className="rounded-[12px] bg-white/[0.03] px-3 py-2.5 text-[12.5px] leading-relaxed text-ink3">
              A reminder shows on its date and rolls forward, glowing red, until you tick it.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-pri" disabled={pending}>
                {pending ? "Saving…" : "Set reminder"}
              </button>
            </div>
          </form>
        )}

        {tab === "inbox" && (
          <form action={submit(addCapture)} className="flex flex-col gap-3">
            <input
              ref={inputRef}
              name="text"
              required
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Anything — sort it out later"
              aria-label="Capture"
              className="field h-[54px] text-[16px]"
            />
            <div className="flex justify-end gap-2">
              <button type="button" className="btn" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-pri" disabled={pending}>
                Capture
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
