"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import TaskRow, { RowTask } from "@/components/TaskRow";
import { STATUS_META, STATUS_ORDER, FLAG_META, recurLabel } from "@/lib/format";
import { changeStatus } from "@/app/actions/tasks";
import QuickEdit from "@/components/QuickEdit";
import ReviewDialog, { ReviewMove, needsReviewDialog } from "@/components/ReviewDialog";

const COLUMN_CAP = 5;
const LIST_CAP = 8;

const FLAG_TABS: { key: "all" | "follow_up" | "update"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "follow_up", label: FLAG_META.follow_up.label },
  { key: "update", label: FLAG_META.update.label }
];

function StatusGroup({ meta, items }: { meta: { label: string; className: string }; items: RowTask[] }) {
  const [tab, setTab] = useState<"all" | "follow_up" | "update">("all");

  const counts = {
    all: items.length,
    follow_up: items.filter((t) => t.flag_type === "follow_up").length,
    update: items.filter((t) => t.flag_type === "update").length
  };
  const flaggedCount = counts.follow_up + counts.update;
  const [more, setMore] = useState(false);
  const filtered = tab === "all" ? items : items.filter((t) => t.flag_type === tab);
  const sorted = meta.label === "Done" ? filtered.slice().sort((a, b) => (b.completed_at || "").localeCompare(a.completed_at || "")) : filtered;
  const shown = more ? sorted : sorted.slice(0, LIST_CAP);

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className="font-semibold">{meta.label}</span>
        <span className="text-ink3">{items.length}</span>
      </div>
      {flaggedCount > 0 && (
        <div className="flex gap-1.5">
          {FLAG_TABS.filter((f) => f.key === "all" || counts[f.key] > 0).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setTab(f.key)}
              className={`h-6 rounded-full border px-2.5 text-[11.5px] font-semibold ${
                tab === f.key ? "border-transparent bg-ink text-bg" : "border-line2 text-ink2 hover:bg-hover"
              }`}
            >
              {f.label} {f.key !== "all" && counts[f.key]}
            </button>
          ))}
        </div>
      )}
      <div className="card overflow-hidden">
        {shown.map((t) => (
          <TaskRow key={t.id} t={t} />
        ))}
        {shown.length === 0 && <div className="p-5 text-center text-ink3">Nothing with this flag.</div>}
        {sorted.length > LIST_CAP && (
          <button
            type="button"
            onClick={() => setMore(!more)}
            className="w-full border-t border-line py-2.5 text-[12.5px] font-medium text-ink2 hover:text-white"
          >
            {more ? "Show less" : `+${sorted.length - LIST_CAP} more`}
          </button>
        )}
      </div>
    </section>
  );
}

export default function WorkView({ initialView, rows }: { initialView: "list" | "board"; rows: RowTask[] }) {
  // List <-> Board is purely a different arrangement of data already on the
  // page, so switching never needs to touch the network.
  const [view, setView] = useState<"list" | "board">(initialView);
  // Keep List/Board in the URL so coming back to All work restores the same view.
  function chooseView(v: "list" | "board") {
    setView(v);
    const url = new URL(window.location.href);
    if (v === "board") url.searchParams.set("view", "board");
    else url.searchParams.delete("view");
    window.history.replaceState(window.history.state, "", url.pathname + url.search);
  }

  // Mirrored locally so dragging a card between columns can repaint
  // instantly, instead of waiting on a full page round-trip. Re-syncs
  // whenever the server sends fresh rows (new filter, revalidation, etc).
  const [localRows, setLocalRows] = useState(rows);
  useEffect(() => setLocalRows(rows), [rows]);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  // Auto-scroll while dragging a card: browsers barely scroll during native
  // drag-and-drop (and the floating nav covers the top edge), so hovering near
  // the top/bottom of the window scrolls the page, and near the board's
  // left/right edges scrolls the columns. Speed grows closer to the edge.
  useEffect(() => {
    if (!draggingId) return;
    let x = -1, y = -1, raf = 0;
    const onOver = (e: DragEvent) => {
      x = e.clientX;
      y = e.clientY;
    };
    const tick = () => {
      if (y >= 0) {
        const top = 150, bottom = 110, max = 22;
        if (y < top) window.scrollBy(0, -Math.ceil(max * ((top - y) / top)));
        else if (y > window.innerHeight - bottom) window.scrollBy(0, Math.ceil(max * ((y - (window.innerHeight - bottom)) / bottom)));
        const b = boardRef.current;
        if (b && b.scrollWidth > b.clientWidth) {
          const r = b.getBoundingClientRect(), zone = 90;
          if (x < r.left + zone) b.scrollLeft -= Math.ceil(max * ((r.left + zone - x) / zone));
          else if (x > r.right - zone) b.scrollLeft += Math.ceil(max * ((x - (r.right - zone)) / zone));
        }
      }
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener("dragover", onOver);
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("dragover", onOver);
      cancelAnimationFrame(raf);
    };
  }, [draggingId]);
  // Board columns show COLUMN_CAP cards; "+N more" opens that column only.
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [overColumn, setOverColumn] = useState<string | null>(null);
  const [reviewMove, setReviewMove] = useState<ReviewMove | null>(null);
  const [, startTransition] = useTransition();

  function handleDrop(newStatus: string) {
    setOverColumn(null);
    const id = draggingId;
    setDraggingId(null);
    if (!id) return;
    const task = localRows.find((r) => r.id === id);
    if (!task || task.status === newStatus) return;

    const from = task.status;
    // Into or out of Review asks for delivery / new-due details first.
    if (needsReviewDialog(from, newStatus)) {
      setReviewMove({ taskId: id, title: task.title, from, to: newStatus, due: task.due_date });
      return;
    }
    setLocalRows((rs) => rs.map((r) => (r.id === id ? { ...r, status: newStatus } : r)));
    const fd = new FormData();
    fd.set("taskId", id);
    fd.set("from", from);
    fd.set("to", newStatus);
    startTransition(() => {
      changeStatus(fd);
    });
  }

  const groups = STATUS_ORDER.map((key) => ({
    key,
    meta: STATUS_META[key],
    items: localRows.filter((r) => r.status === key)
  })).filter((g) => g.items.length > 0);

  return (
    <div className="flex flex-col gap-5">
      {reviewMove && (
        <ReviewDialog
          move={reviewMove}
          onCancel={() => setReviewMove(null)}
          onDone={() => {
            const m = reviewMove;
            setLocalRows((rs) => rs.map((r) => (r.id === m.taskId ? { ...r, status: m.to } : r)));
            setReviewMove(null);
          }}
        />
      )}
      <div className="inline-flex w-fit gap-0.5 rounded-[10px] bg-sunk p-[3px]">
        <button
          type="button"
          onClick={() => chooseView("list")}
          className={`h-7 rounded-[7px] px-3 text-[13px] font-medium ${view === "list" ? "bg-surface text-ink shadow-sm" : "text-ink2"}`}
        >
          List
        </button>
        <button
          type="button"
          onClick={() => chooseView("board")}
          className={`h-7 rounded-[7px] px-3 text-[13px] font-medium ${view === "board" ? "bg-surface text-ink shadow-sm" : "text-ink2"}`}
        >
          Board
        </button>
      </div>

      {view === "list" ? (
        <div className="flex flex-col gap-5">
          {groups.map((g) => (
            <StatusGroup key={g.key} meta={g.meta} items={g.items} />
          ))}
          {localRows.length === 0 && (
            <div className="card p-10 text-center text-ink2">Nothing matches these filters.</div>
          )}
        </div>
      ) : (
        <div ref={boardRef} className="overflow-x-auto pb-2">
        <div className="grid min-w-[1180px] grid-cols-7 items-start gap-3">
          {STATUS_ORDER.map((key) => {
            const meta = STATUS_META[key];
            const all = localRows.filter((r) => r.status === key);
            // Done: most recently finished first, so the cap shows what just happened.
            if (key === "done") all.sort((a, b) => (b.completed_at || "").localeCompare(a.completed_at || ""));
            const isOpenCol = !!expanded[key];
            const items = isOpenCol ? all : all.slice(0, COLUMN_CAP);
            const hidden = all.length - items.length;
            return (
              <div
                key={key}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (overColumn !== key) setOverColumn(key);
                }}
                onDragLeave={() => setOverColumn((c) => (c === key ? null : c))}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDrop(key);
                }}
                className={`flex min-w-0 flex-col gap-2 p-1.5 ${overColumn === key ? "kanban-column-over" : ""}`}
              >
                <div className="flex items-center gap-1.5">
                  <span className={`chip ${meta.className}`}>{meta.label}</span>
                  <span className="text-xs text-ink3">{all.length}</span>
                </div>
                <div className="flex flex-col gap-2">
                  {items.map((t) => (
                    <Link
                      key={t.id}
                      href={`/task/${t.id}`}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = "move";
                        setDraggingId(t.id);
                      }}
                      onDragEnd={() => {
                        setDraggingId(null);
                        setOverColumn(null);
                      }}
                      className={`card lift kanban-card relative flex flex-col gap-1.5 p-3 pr-9 hover:border-line2 ${
                        draggingId === t.id ? "kanban-card-dragging" : ""
                      }`}
                    >
                      <div className="absolute right-1.5 top-1.5">
                        <QuickEdit t={{ id: t.id, title: t.title, due_date: t.due_date, flag_type: t.flag_type, flag_date: t.flag_date }} />
                      </div>
                      <span className="line-clamp-2 pr-1 text-[13.5px] font-medium leading-snug">{t.title}</span>
                      <div className="flex items-center justify-between text-xs text-ink3">
                        <span className="truncate">
                          {t.projectName || (t.assignees.length ? t.assignees.map((a) => a.name).join(", ") : "Unassigned")}
                        </span>
                        {t.priority === "high" && <span className="chip chip-red flex-none">High</span>}
                      </div>
                      {t.flag_type && (
                        <span className={`chip w-fit ${FLAG_META[t.flag_type].cls}`}>{FLAG_META[t.flag_type].label}</span>
                      )}
                      {t.recur_every && (
                        <span className="chip chip-recur w-fit">↻ {recurLabel(t.recur_every)}{t.due_date ? ` · next ${t.due_date.slice(5)}` : ""}</span>
                      )}
                    </Link>
                  ))}
                  {all.length === 0 && (
                    <div className="card p-3 text-center text-xs text-ink3">
                      {overColumn === key ? "Drop here" : "Empty"}
                    </div>
                  )}
                  {hidden > 0 && (
                    <button
                      type="button"
                      onClick={() => setExpanded((x) => ({ ...x, [key]: true }))}
                      className="rounded-[14px] border border-dashed border-[var(--glass-line2)] py-2.5 text-[12.5px] font-medium text-ink2 hover:border-[var(--accent)] hover:text-white"
                    >
                      +{hidden} more
                    </button>
                  )}
                  {isOpenCol && all.length > COLUMN_CAP && (
                    <button
                      type="button"
                      onClick={() => setExpanded((x) => ({ ...x, [key]: false }))}
                      className="py-1.5 text-[12px] text-ink3 hover:text-white"
                    >
                      Show less
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        </div>
      )}
    </div>
  );
}
