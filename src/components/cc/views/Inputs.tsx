"use client";

import { useEffect, useRef, useState } from "react";

const LABEL = { display: "flex", flexDirection: "column", gap: 6, fontSize: 13, color: "#aeb5bc", minWidth: 0 } as const;
const BOX = { width: "100%", minWidth: 0, height: 44, padding: "0 12px", fontSize: 14 } as const;

// One labelled control. "many" picks several, shown as chips.
export function Field({ f }: { f: any }) {
  if (f.type === "many") {
    const name = (v: string) => f.options.find((o: any) => o.v === v)?.l || "Someone";
    const left = f.options.filter((o: any) => !f.values.includes(o.v));
    return (
      <div role="group" aria-label={f.label || f.none} style={LABEL}>
        {f.label && <span>{f.label}</span>}
        {f.values.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {f.values.map((v: string) => (
              <span key={v} className="chipx">
                {name(v)}
                <button type="button" aria-label={`Remove ${name(v)}`} onClick={() => f.set(f.values.filter((x: string) => x !== v))}>
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        <select className="c-fld" aria-label={f.label ? `Add to ${f.label}` : f.none} value="" onChange={(e) => e.target.value && f.set([...f.values, e.target.value])} style={BOX}>
          <option value="">{f.values.length ? "Add another" : f.none}</option>
          {left.map((o: any) => (
            <option key={o.v} value={o.v}>
              {o.l}
            </option>
          ))}
        </select>
      </div>
    );
  }
  return (
    <label style={LABEL}>
      {f.label}
      {f.type === "select" ? (
        <select className="c-fld" value={f.value} onChange={(e) => f.set(e.target.value)} style={BOX}>
          {f.options.map((o: any) => (
            <option key={o.v} value={o.v}>
              {o.l}
            </option>
          ))}
        </select>
      ) : f.type === "date" ? (
        <DateBox f={f} />
      ) : (
        <TextBox value={String(f.value ?? "")} onSave={f.set} live={!f.num} num={f.num} />
      )}
    </label>
  );
}

// A date typed on the keyboard passes through half-finished years (0002-01-05); only pass on real ones.
function DateBox({ f }: { f: any }) {
  const [v, setV] = useState(f.value || "");
  useEffect(() => setV(f.value || ""), [f.value]);
  return (
    <input
      type="date"
      className="c-fld"
      min={f.min || undefined}
      max={f.max || undefined}
      value={v}
      onChange={(e) => {
        const x = e.target.value;
        setV(x);
        if (x > "2000" && !(f.max && x > f.max)) f.set(x);
      }}
      onBlur={() => {
        if (!v && f.value) f.set("");
        else if (f.max && v > f.max) setV(f.value || "");
      }}
      style={BOX}
    />
  );
}

export function TextBox({ value, onSave, label, live, num, bold, ph }: { value: string; onSave: (v: string) => void; label?: string; live?: boolean; num?: boolean; bold?: boolean; ph?: string }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <input
      className="c-fld"
      aria-label={label}
      placeholder={ph}
      inputMode={num ? "decimal" : undefined}
      value={v}
      onChange={(e) => {
        setV(e.target.value);
        if (live) onSave(e.target.value);
      }}
      onBlur={() => !live && v !== value && onSave(v)}
      onKeyDown={(e) => e.key === "Enter" && !live && (e.target as HTMLInputElement).blur()}
      style={{ ...BOX, fontWeight: bold ? 600 : 400 }}
    />
  );
}

// Text you edit in place: saves when you leave it, or a moment after you stop typing.
function InPlace({ value, onSave, label, ph, style, oneLine }: { value: string; onSave: (v: string) => void; label: string; ph: string; style: any; oneLine?: boolean }) {
  const [v, setV] = useState(value);
  const ref = useRef<HTMLTextAreaElement>(null);
  const now = useRef({ v: value, saved: value, onSave });
  now.current.onSave = onSave;
  now.current.v = v;
  const push = () => {
    const n = now.current;
    if (n.v === n.saved) return;
    n.saved = n.v;
    n.onSave(n.v);
  };
  const fit = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = el.scrollHeight + "px";
  };
  useEffect(() => {
    if (value !== now.current.saved) {
      now.current.saved = value;
      setV(value);
    }
  }, [value]);
  useEffect(fit, [v]);
  useEffect(() => {
    const ro = new ResizeObserver(fit);
    if (ref.current?.parentElement) ro.observe(ref.current.parentElement);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const t = setTimeout(push, 900);
    return () => clearTimeout(t);
  }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => push, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <textarea
      ref={ref}
      className="ed"
      rows={1}
      aria-label={label}
      placeholder={ph}
      value={v}
      onChange={(e) => setV(oneLine ? e.target.value.replace(/\n/g, " ") : e.target.value)}
      onBlur={() => {
        if (oneLine && !v.trim()) setV(now.current.saved);
        else push();
      }}
      onKeyDown={(e) => {
        if (oneLine && e.key === "Enter") {
          e.preventDefault();
          (e.target as HTMLTextAreaElement).blur();
        }
      }}
      style={style}
    />
  );
}
export function TitleEdit({ v }: { v: any }) {
  return <InPlace key={v.cur.id} oneLine value={v.cur.title} onSave={v.cur.saveTitle} label="Task title" ph="Task title" style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.03em", lineHeight: 1.2, padding: "2px 10px" }} />;
}
export function ProblemEdit({ v }: { v: any }) {
  return <InPlace key={v.cur.id} value={v.cur.problem} onSave={v.cur.saveProblem} label="The problem before this task" ph="What was the problem? One line." style={{ fontSize: v.cur.problem.length > 260 ? 15 : 18, lineHeight: 1.45, letterSpacing: "-0.01em" }} />;
}

export function LinkChip({ k }: { k: any }) {
  return (
    <span className="chipx" style={{ height: 44, borderRadius: 12 }}>
      <a href={k.url} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "none", fontSize: 14, fontWeight: 500 }}>
        {k.l}
      </a>
      <button type="button" aria-label={`Remove link ${k.l}`} onClick={k.drop} style={{ height: 44 }}>
        ×
      </button>
    </span>
  );
}
