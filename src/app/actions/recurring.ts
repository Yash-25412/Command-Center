"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { istToday, nextRecurrence, recurLabel, RECUR_OPTIONS } from "@/lib/format";

function revalidateTask(taskId: string) {
  revalidatePath(`/task/${taskId}`);
  revalidatePath("/work");
  revalidatePath("/today");
  revalidatePath("/dashboard");
}

// Turn recurrence on/off or change the cadence. Turning it on parks the task in
// 'recurring' (unless it's mid-occurrence); turning it off returns it to Planned.
export async function setRecurrence(formData: FormData) {
  const taskId = String(formData.get("taskId"));
  const every = String(formData.get("every") || "");
  const valid = RECUR_OPTIONS.some((o) => o.value === every);
  const supabase = createClient();
  const { data: t } = await supabase.from("task").select("status,due_date").eq("id", taskId).single();
  if (!t) return;
  const now = new Date().toISOString();
  if (valid) {
    const patch: Record<string, unknown> = { recur_every: every, last_activity_at: now };
    const parking = ["planned", "done", "review", "recurring"].includes(t.status);
    if (parking) patch.status = "recurring";
    if (!t.due_date) patch.due_date = istToday();
    await supabase.from("task").update(patch).eq("id", taskId);
    if (parking && t.status !== "recurring") {
      await supabase.from("entry").insert({ task_id: taskId, kind: "status", body: "", status_from: t.status, status_to: "recurring" });
    }
    await supabase.from("entry").insert({ task_id: taskId, kind: "update", body: `Repeats ${recurLabel(every).toLowerCase()}.` });
  } else {
    const patch: Record<string, unknown> = { recur_every: null, last_activity_at: now };
    if (t.status === "recurring") patch.status = "planned";
    await supabase.from("task").update(patch).eq("id", taskId);
    await supabase.from("entry").insert({ task_id: taskId, kind: "update", body: "No longer recurring." });
  }
  revalidateTask(taskId);
}

// Start the current occurrence: stamp activated_at and make the task Active.
export async function activateOccurrence(taskId: string, from = "recurring") {
  const supabase = createClient();
  const { data: t } = await supabase.from("task").select("due_date").eq("id", taskId).single();
  const now = new Date().toISOString();
  await supabase.from("task_occurrence").insert({ task_id: taskId, due_on: t?.due_date || istToday(), activated_at: now });
  await supabase.from("task").update({ status: "active", last_activity_at: now }).eq("id", taskId);
  await supabase.from("entry").insert({ task_id: taskId, kind: "status", body: "", status_from: from, status_to: "active" });
  revalidateTask(taskId);
}

export async function activateOccurrenceForm(formData: FormData) {
  await activateOccurrence(String(formData.get("taskId")));
}

// Deliver the current occurrence: stamp delivered_at, roll due_date to the next
// occurrence and park the task back in 'recurring'.
export async function deliverOccurrence(taskId: string, from: string) {
  const supabase = createClient();
  const { data: t } = await supabase.from("task").select("due_date,recur_every").eq("id", taskId).single();
  if (!t?.recur_every) return;
  const now = new Date().toISOString();
  const today = istToday();
  // Approved after review: the occurrence was delivered when it went to review.
  let deliveredAt = now;
  if (from === "review") {
    const { data: dv } = await supabase.from("task").select("delivered_at").eq("id", taskId).maybeSingle();
    if ((dv as any)?.delivered_at) deliveredAt = (dv as any).delivered_at;
  }
  const { data: open } = await supabase
    .from("task_occurrence")
    .select("id")
    .eq("task_id", taskId)
    .is("delivered_at", null)
    .order("created_at", { ascending: false })
    .limit(1);
  if (open && open.length) {
    await supabase.from("task_occurrence").update({ delivered_at: deliveredAt }).eq("id", open[0].id);
  } else {
    // Ticked straight from Recurring without activating: record it as started and finished now.
    await supabase.from("task_occurrence").insert({ task_id: taskId, due_on: t.due_date || today, activated_at: now, delivered_at: now });
  }
  const next = nextRecurrence(t.due_date, t.recur_every, today);
  await supabase
    .from("task")
    .update({ status: "recurring", due_date: next, completed_at: now, last_activity_at: now, follow_up_on: null })
    .eq("id", taskId);
  // The next occurrence starts with a clean review state (no-op before migration-review.sql).
  await supabase.from("task").update({ delivered_at: null, review_with: null }).eq("id", taskId);
  await supabase.from("entry").insert({
    task_id: taskId,
    kind: "update",
    body: `Delivered${t.due_date ? ` (due ${t.due_date})` : ""}. Next occurrence ${next}.`
  });
  if (from !== "recurring") {
    await supabase.from("entry").insert({ task_id: taskId, kind: "status", body: "", status_from: from, status_to: "recurring" });
  }
  revalidateTask(taskId);
}

// Backfill: log deliveries of a recurring task that happened before it was
// tracked here (e.g. every past month). Each row becomes a delivered
// occurrence with its real dates; the task's own next due date is untouched.
// Dates are clamped to today, and "started on" can't be after "delivered on".
export async function logPastOccurrences(
  taskId: string,
  rows: { due_on: string; delivered_on: string; started_on?: string | null }[]
): Promise<{ ok: boolean; saved: number }> {
  const today = istToday();
  const at = (d: string) => (d >= today ? new Date().toISOString() : new Date(`${d}T12:00:00+05:30`).toISOString());
  const valid = rows.filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.due_on) && /^\d{4}-\d{2}-\d{2}$/.test(r.delivered_on) && r.delivered_on <= today);
  if (!valid.length) return { ok: true, saved: 0 };
  const supabase = createClient();
  const { error } = await supabase.from("task_occurrence").insert(
    valid.map((r) => {
      const started = r.started_on && /^\d{4}-\d{2}-\d{2}$/.test(r.started_on) ? (r.started_on > r.delivered_on ? r.delivered_on : r.started_on) : null;
      return {
        task_id: taskId,
        due_on: r.due_on,
        activated_at: started ? new Date(`${started}T10:00:00+05:30`).toISOString() : null,
        delivered_at: at(r.delivered_on)
      };
    })
  );
  if (error) return { ok: false, saved: 0 };
  const late = valid.filter((r) => r.delivered_on > r.due_on).length;
  await supabase.from("entry").insert({
    task_id: taskId,
    kind: "update",
    body: `Logged ${valid.length} past ${valid.length === 1 ? "delivery" : "deliveries"} (${valid[0].due_on} to ${valid[valid.length - 1].due_on})${late ? `, ${late} late` : ", all on time"}.`
  });
  revalidateTask(taskId);
  return { ok: true, saved: valid.length };
}

// Remove an occurrence logged by mistake.
export async function deleteOccurrence(formData: FormData) {
  const id = String(formData.get("occurrenceId") || "");
  const taskId = String(formData.get("taskId") || "");
  if (!id) return;
  const supabase = createClient();
  await supabase.from("task_occurrence").delete().eq("id", id).eq("task_id", taskId);
  revalidateTask(taskId);
}
