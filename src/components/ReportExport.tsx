"use client";

import { useState } from "react";
import type { ReportSection } from "@/lib/reporting";

// Download the CA report: Excel (one sheet per section, via SheetJS loaded on
// demand) or Word (an HTML document Word opens natively).
export default function ReportExport({ sections, title, fileBase }: { sections: ReportSection[]; title: string; fileBase: string }) {
  const [busy, setBusy] = useState(false);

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

  async function excel() {
    setBusy(true);
    try {
      const XLSX: any = await import("xlsx");
      const wb = XLSX.utils.book_new();
      sections.forEach((s) => {
        const aoa = [[s.title], ...(s.note ? [[s.note]] : []), [], s.columns, ...s.rows];
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        ws["!cols"] = s.columns.map((c, i) => ({ wch: Math.min(60, Math.max(c.length, ...s.rows.map((r) => (r[i] || "").length)) + 2) }));
        const name = s.title.replace(/^\d+\.\s*/, "").replace(/[\\/?*[\]:]/g, "").slice(0, 31);
        XLSX.utils.book_append_sheet(wb, ws, name);
      });
      const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
      download(new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${fileBase}.xlsx`);
    } finally {
      setBusy(false);
    }
  }

  function word() {
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const body = sections
      .map(
        (s) =>
          `<h2>${esc(s.title)}</h2>${s.note ? `<p><i>${esc(s.note)}</i></p>` : ""}` +
          (s.rows.length
            ? `<table><tr>${s.columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr>${s.rows
                .map((r) => `<tr>${r.map((c) => `<td>${esc(c || "")}</td>`).join("")}</tr>`)
                .join("")}</table>`
            : `<p>Nothing recorded for this period.</p>`)
      )
      .join("");
    const html = `<html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
      body{font-family:Calibri,Arial,sans-serif;font-size:10.5pt} h1{font-size:18pt} h2{font-size:13pt;margin-top:18pt}
      table{border-collapse:collapse;width:100%} th,td{border:1px solid #999;padding:4px 6px;vertical-align:top;text-align:left} th{background:#eee}
    </style></head><body><h1>${esc(title)}</h1>${body}</body></html>`;
    download(new Blob(["﻿", html], { type: "application/msword" }), `${fileBase}.doc`);
  }

  return (
    <div className="flex gap-2">
      <button type="button" className="btn btn-sm" onClick={excel} disabled={busy}>
        {busy ? "Preparing…" : "Download Excel"}
      </button>
      <button type="button" className="btn btn-sm" onClick={word}>
        Download Word
      </button>
    </div>
  );
}
