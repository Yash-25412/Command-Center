"use server";

import { createClient } from "@/lib/supabase/server";
import { loadSnapshot } from "@/lib/cc/load";
import { loadReport } from "@/lib/reporting";
import { TABLES, type Row, type Snapshot, type Write } from "@/lib/cc/model";

// The one door for changes made on the work screens. The screen describes a
// change as a few table writes (src/lib/cc/ops.ts), shows it at once, and
// sends the same writes here.

export async function getSnapshot(): Promise<Snapshot> {
  return loadSnapshot();
}

export async function getReport(fy: number, month: string) {
  return loadReport(fy, month);
}
export type ReportData = Awaited<ReturnType<typeof loadReport>>;

export async function save(writes: Write[]): Promise<{ ok: boolean; error?: string }> {
  const db = await createClient();
  const { data } = await db.auth.getUser();
  if (!data.user) return { ok: false, error: "You are signed out. Sign in again to save." };

  for (const w of writes) {
    if (!(w.table in TABLES)) return { ok: false, error: "Unknown table." };
    // Never update or delete without saying which row.
    if (w.op !== "insert" && !Object.keys(w.match || {}).length) return { ok: false, error: "Nothing to change." };
    let row: Row = { ...w.row };
    for (let tries = 0; ; tries++) {
      const q = w.op === "insert" ? db.from(w.table).insert(row) : w.op === "update" ? db.from(w.table).update(row).match(w.match!) : db.from(w.table).delete().match(w.match!);
      const { error } = await q;
      if (!error) break;
      // A column from a migration that hasn't run: save the rest.
      const miss = error.message.match(/'([a-z_]+)' column|column "?(?:\w+\.)?([a-z_]+)"? (?:of relation )?.*does not exist/);
      const col = miss && (miss[1] || miss[2]);
      if (col && col in row && tries < 6) {
        delete row[col];
        if (Object.keys(row).length) continue;
        break;
      }
      console.error("save failed", w.table, w.op, error.message);
      return { ok: false, error: error.message };
    }
  }
  return { ok: true };
}
