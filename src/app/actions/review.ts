"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { istToday } from "@/lib/format";

// Review hand-over. Moving a task into Review means it was delivered: the
// deadline clock stops (no Vault, no overdue, no breach) and a chase date is
// set so the reviewer doesn't sit on it. If the reviewer asks for changes the
// task goes back with a NEW due date; the earlier on-time delivery stands.
//
// delivered_at / review_with come from supabase/migration-review.sql. Until it
// has run, every write here retries without those columns so the status change
// still happens.

function revalidateTask(taskId: string) {
  revalidatePath(`/task/${taskId}`);
  revalidatePath("/work");
  revalidatePath("/today");
  revalidatePath("/dashboard");
}

// A date-only "delivered on" becomes a timestamp: now if it's today, else noon IST that day.
function deliveredTs(day: string | null): string {
  if (!day || day >= istToday()) return new Date().toISOString();
  return new Date(`${day}T12:00:00+05:30`).toISOString();
}

async function updateTolerant(taskId: string, patch: Record<string, unknown>, newCols: string[]) {
  const supabase = createClient();
  const { error } = await supabase.from("task").update(patch).eq("id", taskId);
  if (error) {
    const rest = { ...patch };
    newCols.forEach((c) => delete rest[c]);
    await supabase.from("task").update(rest).eq("id", taskId);
  }
}

export async function sendToReview(input: { taskId: string; from: string; reviewer: string; chaseOn: string | null; deliveredOn: string | null }) {
  const { taskId, from } = input;
  // "With Atif and team" -> "Atif and team" (the journey already says "with").
  const reviewer = input.reviewer.trim().replace(/^with\s+/i, "") || "reviewer";
  const now = new Date().toISOString();
  await updateTolerant(
    taskId,
    {
      status: "review",
      delivered_at: deliveredTs(input.deliveredOn),
      review_with: reviewer,
      follow_up_on: input.chaseOn || null,
      waiting_on: null,
      waiting_since: null,
      expected_by: null,
      last_activity_at: now
    },
    ["delivered_at", "review_with"]
  );
  const supabase = createClient();
  if (from !== "review") {
    await supabase.from("entry").insert({ task_id: taskId, kind: "status", body: "", status_from: from, status_to: "review" });
  }
  await supabase.from("entry").insert({
    task_id: taskId,
    kind: "update",
    body: `Delivered for review${input.deliveredOn ? ` on ${input.deliveredOn}` : ""}, with ${reviewer}.${input.chaseOn ? ` Chase on ${input.chaseOn}.` : ""}`
  });
  revalidateTask(taskId);
}

// Reviewer asked for changes: back to `to` (usually Active) with a new due date.
export async function sendBackFromReview(input: { taskId: string; to: string; dueDate: string | null; note: string }) {
  const { taskId, to } = input;
  const supabase = createClient();
  const { data: cur } = await supabase.from("task").select("*").eq("id", taskId).maybeSingle();
  const reviewer = (cur as any)?.review_with || "the reviewer";
  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { status: to, follow_up_on: null, review_with: null, last_activity_at: now };
  if (input.dueDate) patch.due_date = input.dueDate;
  if (to === "waiting") {
    patch.waiting_on = reviewer === "the reviewer" ? "someone" : reviewer;
    patch.waiting_since = istToday();
  }
  await updateTolerant(taskId, patch, ["review_with"]);
  await supabase.from("entry").insert({ task_id: taskId, kind: "status", body: "", status_from: "review", status_to: to });
  const note = input.note.trim();
  await supabase.from("entry").insert({
    task_id: taskId,
    kind: "update",
    body: `Changes requested by ${reviewer}.${input.dueDate ? ` New due date ${input.dueDate}${cur?.due_date && cur.due_date !== input.dueDate ? ` (was ${cur.due_date})` : ""}.` : ""}${note ? ` ${note}` : ""}`
  });
  revalidateTask(taskId);
}

// Chased the reviewer: push the chase date out by N days (IST).
export async function chaseReview(formData: FormData) {
  const taskId = String(formData.get("taskId"));
  const d = new Date(istToday() + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 2);
  const next = d.toISOString().slice(0, 10);
  const supabase = createClient();
  await supabase.from("task").update({ follow_up_on: next, last_activity_at: new Date().toISOString() }).eq("id", taskId);
  revalidateTask(taskId);
}
