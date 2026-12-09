"use client";

import { useState } from "react";
import type { ReportSection } from "@/lib/reporting";
import { briefSections } from "@/lib/reporting-shared";

// Download the CA report in two depths:
//   Brief    - the six sections, crisp (fewer columns, short text, SPOC names),
//              Excel on ONE sheet, or PDF.
//   Detailed - every field word for word: Excel (one sheet per section), Word or PDF.
// Excel uses SheetJS, loaded on demand; PDF opens a print-ready page (Save as PDF).
export default function ReportExport({ sections, title, fileBase, fyName }: { sections: ReportSection[]; title: string; fileBase: string; fyName: string }) {
  const [busy, setBusy] = useState("");

  const esc = (s: string) => (s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  function download(blob: Blob, name: string) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 500);
  }
  const widths = (columns: string[], rows: string[][], cap = 60) =>
    columns.map((c, i) => ({ wch: Math.min(cap, Math.max(c.length, ...rows.map((r) => (r[i] || "").length)) + 2) }));

  async function detailedExcel() {
    setBusy("dx");
    try {
      const XLSX: any = await import("xlsx");
      const wb = XLSX.utils.book_new();
      sections.forEach((s) => {
        const ws = XLSX.utils.aoa_to_sheet([[s.title], ...(s.note ? [[s.note]] : []), [], s.columns, ...s.rows]);
        ws["!cols"] = widths(s.columns, s.rows);
        XLSX.utils.book_append_sheet(wb, ws, s.title.replace(/^\d+\.\s*/, "").replace(/[\\/?*[\]:]/g, "").slice(0, 31));
      });
      download(new Blob([XLSX.write(wb, { bookType: "xlsx", type: "array" })], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${fileBase}-detailed.xlsx`);
    } finally {
      setBusy("");
    }
  }

  // Brief Excel: everything stacked on one sheet, section by section.
  async function briefExcel() {
    setBusy("bx");
    try {
      const XLSX: any = await import("xlsx");
      const b = briefSections(sections, fyName);
      const aoa: string[][] = [[`${title} · Brief`], [b.summary], []];
      const maxCols = Math.max(...b.sections.map((s) => s.columns.length));
      const colW = Array.from({ length: maxCols }, () => 10);
      b.sections.forEach((s) => {
        aoa.push([s.title]);
        if (s.note) aoa.push([s.note]);
        aoa.push(s.columns);
        if (s.rows.length) s.rows.forEach((r) => aoa.push(r));
        else aoa.push(["Nothing recorded for this period."]);
        aoa.push([]);
        widths(s.columns, s.rows, 50).forEach((w, i) => (colW[i] = Math.max(colW[i], w.wch)));
      });
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws["!cols"] = colW.map((wch) => ({ wch }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "CA report (brief)");
      download(new Blob([XLSX.write(wb, { bookType: "xlsx", type: "array" })], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${fileBase}-brief.xlsx`);
    } finally {
      setBusy("");
    }
  }

  function html(secs: ReportSection[], heading: string, summary?: string, compact = false) {
    const body = secs
      .map(
        (s) =>
          `<h2>${esc(s.title)}</h2>${s.note ? `<p class="note">${esc(s.note)}</p>` : ""}` +
          (s.rows.length
            ? `<table><thead><tr>${s.columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${s.rows
                .map((r) => `<tr>${r.map((c) => `<td>${esc(c || "")}</td>`).join("")}</tr>`)
                .join("")}</tbody></table>`
            : `<p class="note">Nothing recorded for this period.</p>`)
      )
      .join("");
    return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(heading)}</title><style>
      @page{size:A4 landscape;margin:12mm}
      body{font-family:Calibri,Arial,sans-serif;font-size:${compact ? "9.5pt" : "9pt"};color:#111}
      h1{font-size:16pt;margin:0 0 4pt} h2{font-size:11.5pt;margin:14pt 0 4pt;break-after:avoid}
      .sum{font-size:10pt;color:#333;margin:0 0 6pt} .note{color:#555;margin:0 0 4pt}
      table{border-collapse:collapse;width:100%;page-break-inside:auto} tr{page-break-inside:avoid}
      th,td{border:1px solid #bbb;padding:3pt 5pt;vertical-align:top;text-align:left} th{background:#eee}
    </style></head><body><h1>${esc(heading)}</h1>${summary ? `<p class="sum">${esc(summary)}</p>` : ""}${body}</body></html>`;
  }
  function pdf(brief: boolean) {
    const b = brief ? briefSections(sections, fyName) : null;
    const doc = brief ? html(b!.sections as ReportSection[], `${title} · Brief`, b!.summary, true) : html(sections, title);
    const w = window.open("", "_blank");
    if (!w) {
      alert("Allow pop-ups for this site to save the PDF.");
      return;
    }
    w.document.write(doc);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 400); // choose "Save as PDF" in the print dialog
  }
  function detailedWord() {
    download(new Blob(["﻿", html(sections, title)], { type: "application/msword" }), `${fileBase}-detailed.doc`);
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="flex items-center gap-1.5">
        <span className="eyebrow mr-1">Brief</span>
        <button type="button" className="btn btn-pri btn-sm" onClick={briefExcel} disabled={!!busy}>
          {busy === "bx" ? "Preparing…" : "Excel"}
        </button>
        <button type="button" className="btn btn-pri btn-sm" onClick={() => pdf(true)}>
          PDF
        </button>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="eyebrow mr-1">Detailed</span>
        <button type="button" className="btn btn-sm" onClick={detailedExcel} disabled={!!busy}>
          {busy === "dx" ? "Preparing…" : "Excel"}
        </button>
        <button type="button" className="btn btn-sm" onClick={detailedWord}>
          Word
        </button>
        <button type="button" className="btn btn-sm" onClick={() => pdf(false)}>
          PDF
        </button>
      </div>
    </div>
  );
}
