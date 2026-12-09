"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { activateOccurrence, deliverOccurrence } from "./recurring";
import { redirect } from "next/navigation";
import { addDaysISO, istToday, parseQuickAdd, todayISO, istDate } from "@/lib/format";

export async function quickAddTask(formData: FormData) {
  const raw = String(formData.get("text") || "").trim();
  if (!raw) return;

  const supabase = createClient();
  const { data: people } = await supabase.from("person").select("id,name,is_me").eq("active", true);
  const parsed = parseQuickAdd(raw, (people || []).map((p) => p.name));

  const doer = (people || []).find(
    (p) => p.name.toLowerCase() === (parsed.doerName || "").toLowerCase()
  );
  // Match by the is_me flag, not a literal "Me" string — the self person's
  // display name can be anything (e.g. renamed to "Yash"), and "Me:" should
  // still work as shorthand for whoever that is.
  const me = (people || []).find((p) => p.is_me);

  let categoryId: string | null = null;
  if (parsed.categoryName) {
    const { data: cat } = await supabase
      .from("category")
      .select("id")
      .ilike("name", `${parsed.categoryName}%`)
      .limit(1)
      .maybeSingle();
    categoryId = cat?.id || null;
  }

  const title = parsed.title || raw;

  const assignedId = doer?.id || me?.id || null;

  const { data: task, error } = await supabase
    .from("task")
    .insert({
      title: title.charAt(0).toUpperCase() + title.slice(1),
      doer_id: assignedId,
      category_id: categoryId,
      priority: parsed.priority,
      due_date: parsed.dueDate,
      status: "planned"
    })
    .select("id")
    .single();

  if (error) throw new Error(error.message);

  if (assignedId) {
    await supabase.from("task_assignee").insert({ task_id: task.id, person_id: assignedId });
  }

  await supabase.from("entry").insert({
    task_id: task.id,
    kind: "system",
    body: "Task created with Quick add."
  });

  revalidatePath("/work");
  revalidatePath("/today");
}

export async function addCapture(formData: FormData) {
  const text = String(formData.get("text") || "").trim();
  if (!text) return;

  const supabase = createClient();
  await supabase.from("capture").insert({ text });

  revalidatePath("/today");
}

export async function convertCapture(formData: FormData) {
  const captureId = String(formData.get("captureId"));
  const text = String(formData.get("text") || "");
  const supabase = createClient();

  const { data: people } = await supabase.from("person").select("id,name,is_me").eq("active", true);
  const parsed = parseQuickAdd(text, (people || []).map((p) => p.name));
  const doer = (people || []).find(
    (p) => p.name.toLowerCase() === (parsed.doerName || "").toLowerCase()
  );
  const me = (people || []).find((p) => p.is_me);
  const title = parsed.title || text;

  const { data: task, error } = await supabase
    .from("task")
    .insert({
      title: title.charAt(0).toUpperCase() + title.slice(1),
      doer_id: doer?.id || me?.id || null,
      priority: parsed.priority,
      due_date: parsed.dueDate,
      status: "planned"
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  await supabase.from("entry").insert({
    task_id: task.id,
    kind: "system",
    body: "Task created from an inbox capture."
  });
  await supabase.from("capture").delete().eq("id", captureId);

  revalidatePath("/today");
}

export async function dismissCapture(formData: FormData) {
  const captureId = String(formData.get("captureId"));
  const supabase = createClient();
  await supabase.from("capture").delete().eq("id", captureId);
  revalidatePath("/today");
}

export async function addEntry(formData: FormData) {
  const taskId = String(formData.get("taskId"));
  const kind = String(formData.get("kind") || "update") as
    | "update"
    | "meeting"
    | "decision";
  const body = String(formData.get("body") || "").trim();
  const reason = String(formData.get("reason") || "").trim();
  if (!body) return;

  const supabase = createClient();
  await supabase.from("entry").insert({
    task_id: taskId,
    kind,
    body,
    reason: reason || null
  });
  await supabase.from("task").update({ last_activity_at: new Date().toISOString() }).eq("id", taskId);

  revalidatePath(`/task/${taskId}`);
}

export async function changeStatus(formData: FormData) {
  const taskId = String(formData.get("taskId"));
  const from = String(formData.get("from"));
  const to = String(formData.get("to"));
  if (from === to) return;

  // Recurring tasks never sit in Done: finishing one delivers the current
  // occurrence and schedules the next; starting one opens an occurrence.
  if (to === "done" || (from === "recurring" && to === "active")) {
    const { data: rt } = await createClient().from("task").select("recur_every").eq("id", taskId).maybeSingle();
    if (rt?.recur_every) {
      if (to === "done") await deliverOccurrence(taskId, from);
      else await activateOccurrence(taskId, from);
      return;
    }
  }

  const supabase = createClient();
  const patch: Record<string, unknown> = { status: to, last_activity_at: new Date().toISOString() };
  if (to === "done") patch.completed_at = new Date().toISOString();
  if (to !== "waiting") {
    patch.waiting_on = null;
    patch.waiting_since = null;
    patch.expected_by = null;
    if (to !== "review") patch.follow_up_on = null;
  }
  if (to === "waiting") {
    const { data: current } = await supabase.from("task").select("waiting_on").eq("id", taskId).single();
    if (!current?.waiting_on) {
      patch.waiting_on = "someone";
      patch.waiting_since = todayISO();
    }
  }

  await supabase.from("task").update(patch).eq("id", taskId);
  await stampHandover(taskId, from, to);
  await supabase.from("entry").insert({
    task_id: taskId,
    kind: "status",
    body: "",
    status_from: from,
    status_to: to
  });

  revalidatePath(`/task/${taskId}`);
  revalidatePath("/work");
  revalidatePath("/today");
  revalidatePath("/dashboard");
}

// Review hand-over bookkeeping (migration-review.sql columns; a missing
// column just makes this a no-op). delivered_at = the latest hand-over:
// moving into Review, or Done straight from any other status. Approving
// (Review -> Done) keeps the delivery date, so the deadline is judged on it.
async function stampHandover(taskId: string, from: string, to: string) {
  const supabase = createClient();
  const now = new Date().toISOString();
  if (to === "review" && from !== "review") await supabase.from("task").update({ delivered_at: now }).eq("id", taskId);
  else if (to === "done" && from !== "review") await supabase.from("task").update({ delivered_at: now, review_with: null }).eq("id", taskId);
  else if (to === "done") await supabase.from("task").update({ review_with: null }).eq("id", taskId);
  else if (from === "review") await supabase.from("task").update({ review_with: null }).eq("id", taskId);
}

export async function followUp(formData: FormData) {
  const taskId = String(formData.get("taskId"));
  const who = String(formData.get("who") || "them");
  const supabase = createClient();
  const d = new Date();
  d.setDate(d.getDate() + 2);
  const next = d.toISOString().slice(0, 10);

  await supabase.from("task").update({ follow_up_on: next, last_activity_at: new Date().toISOString() }).eq("id", taskId);
  await supabase.from("entry").insert({
    task_id: taskId,
    kind: "update",
    body: `Followed up with ${who}. Next follow-up ${next}.`
  });

  revalidatePath(`/task/${taskId}`);
  revalidatePath("/work");
  revalidatePath("/today");
}

export async function addLink(formData: FormData) {
  const taskId = String(formData.get("taskId"));
  const url = String(formData.get("url") || "").trim();
  const title = String(formData.get("title") || "").trim();
  const type = String(formData.get("type") || "Link").trim();
  if (!url) return;

  const supabase = createClient();
  await supabase.from("link").insert({
    task_id: taskId,
    url,
    title: title || url,
    type: type || "Link"
  });

  revalidatePath(`/task/${taskId}`);
}

const EDITABLE_FIELDS = new Set([
  "title",
  "description",
  "doer_id",
  "category_id",
  "priority",
  "due_date",
  "next_action",
  "created_at",
  "flag_type",
  "flag_date",
  "flag_note"
]);

export async function updateTaskField(formData: FormData) {
  const taskId = String(formData.get("taskId"));
  const field = String(formData.get("field") || "");
  // Completion dates (task page "Done on" / "Delivered on"): for work that was
  // finished earlier than it was ticked here, e.g. backfilled tasks.
  if (field === "done_on" || field === "delivered_on") {
    const day = String(formData.get("value") ?? "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    const today = istToday();
    const ts = day >= today ? new Date().toISOString() : new Date(`${day}T12:00:00+05:30`).toISOString();
    const supabase = createClient();
    const { data: cur } = await supabase.from("task").select("*").eq("id", taskId).maybeSingle();
    if (!cur) return;
    if (field === "done_on") {
      await supabase.from("task").update({ completed_at: ts }).eq("id", taskId);
      // Done straight away (no separate review hand-over): delivery = completion.
      const sameDay = !(cur as any).delivered_at || istDate((cur as any).delivered_at) === istDate(cur.completed_at);
      if (sameDay) await supabase.from("task").update({ delivered_at: ts }).eq("id", taskId); // no-op before migration-review
    } else {
      await supabase.from("task").update({ delivered_at: ts }).eq("id", taskId);
    }
    await supabase.from("entry").insert({
      task_id: taskId,
      kind: "update",
      body: `${field === "done_on" ? "Done" : "Delivered"} date set to ${day}.`
    });
    revalidatePath(`/task/${taskId}`);
    revalidatePath("/work");
    revalidatePath("/today");
    revalidatePath("/dashboard");
    return;
  }
  if (!EDITABLE_FIELDS.has(field)) return;

  let value: string | null = String(formData.get("value") ?? "").trim();
  if (value === "") value = null;

  // Don't let the "Created" date or the title be cleared out entirely.
  if ((field === "created_at" || field === "title") && !value) return;

  const supabase = createClient();
  await supabase
    .from("task")
    .update({ [field]: value, last_activity_at: new Date().toISOString() })
    .eq("id", taskId);

  revalidatePath(`/task/${taskId}`);
  revalidatePath("/work");
  revalidatePath("/today");
}

export async function setTaskFlag(formData: FormData) {
  const taskId = String(formData.get("taskId"));
  const flagType = String(formData.get("flagType") || "") || null;
  const flagDate = String(formData.get("flagDate") || "") || null;
  const flagNote = String(formData.get("flagNote") || "").trim() || null;
  if (!taskId || !flagType) return;

  const supabase = createClient();
  await supabase
    .from("task")
    .update({ flag_type: flagType, flag_date: flagDate, flag_note: flagNote, last_activity_at: new Date().toISOString() })
    .eq("id", taskId);

  revalidatePath(`/task/${taskId}`);
  revalidatePath("/work");
  revalidatePath("/today");
}

export async function clearTaskFlag(formData: FormData) {
  const taskId = String(formData.get("taskId"));
  if (!taskId) return;

  const supabase = createClient();
  await supabase.from("task").update({ flag_type: null, flag_date: null, flag_note: null }).eq("id", taskId);

  revalidatePath(`/task/${taskId}`);
  revalidatePath("/today");
  revalidatePath("/work");
  revalidatePath("/today");
}

// Powers the "quick update" popover available right on task rows/cards (Today,
// Work list, Work board) — lets due date, flag+date, and a quick note all be
// changed in one go without opening the task detail page. Only touches the
// fields actually present in the form, so it's safe to call with just one of
// them set.
export async function quickUpdate(formData: FormData) {
  const taskId = String(formData.get("taskId") || "");
  if (!taskId) return;

  const supabase = createClient();
  const patch: Record<string, unknown> = { last_activity_at: new Date().toISOString() };

  const newTitle = String(formData.get("title") || "").trim();
  if (newTitle) patch.title = newTitle;

  if (formData.has("due_date")) {
    patch.due_date = String(formData.get("due_date") || "").trim() || null;
  }

  if (formData.has("flag_type")) {
    const flagType = String(formData.get("flag_type") || "").trim();
    if (flagType) {
      patch.flag_type = flagType;
      patch.flag_date = String(formData.get("flag_date") || "").trim() || null;
    } else {
      patch.flag_type = null;
      patch.flag_date = null;
      patch.flag_note = null;
    }
  }

  const note = String(formData.get("note") || "").trim();
  if (note) patch.next_action = note;

  await supabase.from("task").update(patch).eq("id", taskId);

  if (note) {
    await supabase.from("entry").insert({ task_id: taskId, kind: "update", body: note });
  }

  revalidatePath(`/task/${taskId}`);
  revalidatePath("/work");
  revalidatePath("/today");
}

export async function setTaskAssignees(formData: FormData) {
  const taskId = String(formData.get("taskId"));
  const personIds = formData.getAll("personIds").map(String).filter(Boolean);
  const supabase = createClient();

  await supabase.from("task_assignee").delete().eq("task_id", taskId);
  if (personIds.length > 0) {
    await supabase.from("task_assignee").insert(personIds.map((personId) => ({ task_id: taskId, person_id: personId })));
  }

  // Keep doer_id in sync as the first assignee, for any older code path that still reads it.
  await supabase
    .from("task")
    .update({ doer_id: personIds[0] || null, last_activity_at: new Date().toISOString() })
    .eq("id", taskId);

  revalidatePath(`/task/${taskId}`);
  revalidatePath("/work");
  revalidatePath("/today");
  revalidatePath("/people");
  revalidatePath("/projects");
}

export async function deleteTask(formData: FormData) {
  const taskId = String(formData.get("taskId"));
  const supabase = createClient();
  await supabase.from("task").delete().eq("id", taskId);
  revalidatePath("/work");
  revalidatePath("/today");
  redirect("/work");
}

export async function quickAddStructured(formData: FormData) {
  const title = String(formData.get("title") || "").trim();
  if (!title) return;

  const personIds = formData.getAll("personIds").map(String).filter(Boolean);
  const categoryId = String(formData.get("categoryId") || "") || null;
  const priority = String(formData.get("priority") || "med") as "high" | "med" | "low";
  const dueDate = String(formData.get("dueDate") || "") || null;
  const projectId = String(formData.get("projectId") || "") || null;
  const description = String(formData.get("description") || "").trim() || null;
  const captureId = String(formData.get("captureId") || "") || null;

  // Backdating ("Happened earlier?"): a task that was missed when it happened,
  // logged now with its real dates so TAT, on-time and history are right.
  //   assignedOn -> created_at; outcome open | done (doneOn) | review (deliveredOn, reviewer)
  const today = istToday();
  const clampDay = (v: FormDataEntryValue | null) => {
    const d = String(v || "");
    return /^\d{4}-\d{2}-\d{2}$/.test(d) ? (d > today ? today : d) : null;
  };
  const assignedOn = clampDay(formData.get("assignedOn"));
  const outcome = assignedOn ? String(formData.get("outcome") || "open") : null;
  const atDay = (d: string) => (d >= today ? new Date().toISOString() : new Date(`${d}T12:00:00+05:30`).toISOString());
  const notBefore = (d: string | null) => (d && assignedOn && d < assignedOn ? assignedOn : d) || today;
  const doneOn = outcome === "done" ? notBefore(clampDay(formData.get("doneOn"))) : null;
  const deliveredOn = outcome === "review" ? notBefore(clampDay(formData.get("deliveredOn"))) : null;
  const reviewer = String(formData.get("reviewer") || "").trim() || "reviewer";

  const row: Record<string, unknown> = {
    title: title.charAt(0).toUpperCase() + title.slice(1),
    doer_id: personIds[0] || null,
    category_id: categoryId,
    priority,
    due_date: dueDate,
    project_id: projectId,
    description,
    status: "planned"
  };
  if (assignedOn) {
    row.created_at = atDay(assignedOn);
    row.status = outcome === "done" ? "done" : outcome === "review" ? "review" : "active";
    if (doneOn) {
      row.completed_at = atDay(doneOn);
      row.last_activity_at = row.completed_at;
    }
    if (deliveredOn) row.follow_up_on = addDaysISO(today, 2);
  }

  const supabase = createClient();
  const { data: task, error } = await supabase.from("task").insert(row).select("id").single();

  if (error) throw new Error(error.message);

  // Reporting tags from Capture (migration-reporting.sql); a no-op if it hasn't run.
  const reporting: Record<string, string> = {};
  [["workType", "work_type"], ["spocId", "spoc_id"], ["effortMode", "effort_mode"]].forEach(([f, col]) => {
    const v = String(formData.get(f) || "");
    if (v) reporting[col] = v;
  });
  if (Object.keys(reporting).length) await supabase.from("task").update(reporting).eq("id", task.id);

  // Hand-over columns (migration-review.sql); a no-op if it hasn't run.
  if (doneOn) await supabase.from("task").update({ delivered_at: row.completed_at }).eq("id", task.id);
  if (deliveredOn) await supabase.from("task").update({ delivered_at: atDay(deliveredOn), review_with: reviewer }).eq("id", task.id);

  if (personIds.length > 0) {
    await supabase.from("task_assignee").insert(personIds.map((personId) => ({ task_id: task.id, person_id: personId })));
  }

  await supabase.from("entry").insert({
    task_id: task.id,
    kind: "system",
    body: captureId ? "Task created from an inbox capture." : "Task created with Quick add."
  });
  if (assignedOn) {
    await supabase.from("entry").insert({
      task_id: task.id,
      kind: "update",
      body: `Logged later: assigned on ${assignedOn}${doneOn ? `, done on ${doneOn}` : deliveredOn ? `, delivered for review on ${deliveredOn}, with ${reviewer}` : ", still open"}.`
    });
  }
  if (captureId) await supabase.from("capture").delete().eq("id", captureId);

  revalidatePath("/work");
  revalidatePath("/today");
  revalidatePath("/dashboard");
}

export async function resumeFromWaiting(formData: FormData) {
  const taskId = String(formData.get("taskId"));
  const who = String(formData.get("who") || "them");
  const supabase = createClient();

  await supabase
    .from("task")
    .update({
      status: "active",
      waiting_on: null,
      waiting_since: null,
      expected_by: null,
      follow_up_on: null,
      last_activity_at: new Date().toISOString()
    })
    .eq("id", taskId);
  await supabase.from("entry").insert([
    { task_id: taskId, kind: "update", body: `Got it from ${who}. Work resumes.` },
    { task_id: taskId, kind: "status", body: "", status_from: "Waiting", status_to: "Active" }
  ]);

  revalidatePath(`/task/${taskId}`);
  revalidatePath("/work");
  revalidatePath("/today");
}

// One-tap check from the Cockpit / All work. Ticking marks Done (and logs it,
// same as a status change); unticking puts the task back to Active.
export async function setTaskDone(taskId: string, done: boolean, from: string) {
  const supabase = createClient();
  const to = done ? "done" : "active";
  if (from === to) return;

  // Recurring tasks never sit in Done: finishing one delivers the current
  // occurrence and schedules the next; starting one opens an occurrence.
  if (to === "done" || (from === "recurring" && to === "active")) {
    const { data: rt } = await createClient().from("task").select("recur_every").eq("id", taskId).maybeSingle();
    if (rt?.recur_every) {
      if (to === "done") await deliverOccurrence(taskId, from);
      else await activateOccurrence(taskId, from);
      return;
    }
  }
  const now = new Date().toISOString();
  await supabase
    .from("task")
    .update({ status: to, completed_at: done ? now : null, last_activity_at: now })
    .eq("id", taskId);
  await stampHandover(taskId, from, to);
  await supabase.from("entry").insert({ task_id: taskId, kind: "status", body: "", status_from: from, status_to: to });
  revalidatePath("/today");
  revalidatePath("/work");
  revalidatePath("/today");
  revalidatePath("/dashboard");
  revalidatePath(`/task/${taskId}`);
}
