import { NextResponse } from "next/server";
import { save } from "@/app/actions/cc";
import { loadSnapshot } from "@/lib/cc/load";
import { applyWrites } from "@/lib/cc/model";
import { athlete, cockpit, quest, questOp, workOp, type WOp } from "@/lib/cc/widget";
import { istToday } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

// The phone widget's only door. Sign-in is checked in middleware (401 when
// signed out), with the same session cookie the app itself uses.
export const dynamic = "force-dynamic";
export const maxDuration = 30;

async function loadQuest() {
  const db = await createClient();
  const { data, error } = await db.from("athlete_state").select("data").eq("id", "singleton").maybeSingle();
  // Never treat a failed read as an empty store: the next save would wipe the season.
  if (error) throw new Error(error.message);
  return quest(data?.data);
}
const fail = (e: unknown) => {
  console.error("widget", e);
  return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
};

export async function GET() {
  try {
    const [s, q] = await Promise.all([loadSnapshot(), loadQuest()]);
    return NextResponse.json({ ok: true, today: s.today, cockpit: cockpit(s), athlete: athlete(q, s.today) });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(request: Request) {
  // A custom header can't be sent from another site's page without permission, so only the app can post.
  if (!request.headers.get("x-command-center")) return NextResponse.json({ ok: false, error: "bad-request" }, { status: 400 });
  const body = await request.json().catch(() => null);
  const ops: WOp[] = Array.isArray(body?.ops) ? body.ops.slice(0, 50) : [];
  try {
    let [s, q] = await Promise.all([loadSnapshot(), loadQuest()]);
    const errors: { key: string; error: string }[] = [];
    for (const op of ops) {
      try {
        if (!/^[0-9a-f-]{36}$/.test(op?.key || "")) throw new Error("No key.");
        if (op.do === "step" || op.do === "food") {
          const next = questOp(q, op);
          if (!next) continue;
          const db = await createClient();
          const { error } = await db.from("athlete_state").upsert({ id: "singleton", data: next, updated_at: new Date().toISOString() });
          if (error) return fail(error.message);
          q = next;
        } else {
          const writes = workOp(s, op);
          if (!writes.length) continue;
          const r = await save(writes);
          if (!r.ok) return fail(r.error); // the phone keeps its list and tries again
          s = applyWrites(s, writes);
        }
      } catch (e) {
        errors.push({ key: op?.key || "", error: e instanceof Error ? e.message : "Could not be saved." });
      }
    }
    return NextResponse.json({ ok: true, errors, today: istToday(), cockpit: cockpit(s), athlete: athlete(q, istToday()) });
  } catch (e) {
    return fail(e);
  }
}
