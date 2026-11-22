"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { updateTaskField } from "@/app/actions/tasks";

// Click the title (or the pencil) to rename a task in place. Enter saves,
// Escape cancels; an empty title is never saved.
export default function TaskTitleEditor({ taskId, title }: { taskId: string; title: string }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(title);
  const [shown, setShown] = useState(title);
  const [, start] = useTransition();
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setShown(title);
    setValue(title);
  }, [title]);
  useEffect(() => {
    if (editing) ref.current?.select();
  }, [editing]);

  function save() {
    const v = value.trim();
    setEditing(false);
    if (!v || v === shown) {
      setValue(shown);
      return;
    }
    setShown(v);
    const fd = new FormData();
    fd.set("taskId", taskId);
    fd.set("field", "title");
    fd.set("value", v);
    start(() => {
      updateTaskField(fd);
    });
  }

  if (editing) {
    return (
      <input
        ref={ref}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") save();
          if (e.key === "Escape") {
            setValue(shown);
            setEditing(false);
          }
        }}
        aria-label="Task title"
        className="field h-auto py-2 text-[clamp(24px,2.6vw,32px)] font-light leading-tight tracking-[-0.02em]"
      />
    );
  }

  return (
    <h1 className="group flex items-start gap-3 text-[clamp(24px,2.6vw,32px)] font-light leading-tight tracking-[-0.02em]">
      <button type="button" onClick={() => setEditing(true)} className="text-left hover:text-white" title="Click to rename">
        {shown}
      </button>
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label="Rename task"
        className="mt-2 flex h-7 w-7 flex-none items-center justify-center rounded-full border border-[var(--glass-line2)] text-ink3 opacity-60 transition-opacity hover:text-white group-hover:opacity-100"
      >
        <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      </button>
    </h1>
  );
}
