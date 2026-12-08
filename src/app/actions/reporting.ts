"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { istToday } from "@/lib/format";

// Writes for CA reporting: the SPOC directory, member scope/SPOCs, task and
// project reporting tags, and impact stories. Tables/columns come from
// supabase/migration-reporting.sql; before it runs these writes fail quietly
// (and return false where the caller shows a message).

function refresh(taskId?: string, projectId?: string) {
  revalidatePath("/dashboard");
  revalidatePath("/work");
  revalidatePath("/today");
  if (taskId) revalidatePath(`/task/${taskId}`);
  if (projectId) revalidatePath(`/projects/${projectId}`);
}
const str = (fd: FormData, k: string) => String(fd.get(k) || "").trim();

export async function addSpoc(formData: FormData) {
  const name = str(formData, "name");
  if (!name) return;
  const supabase = createClient();
  await supabase.from("spoc").insert({ name, function: str(formData, "function"), team: str(formData, "team") });
  refresh();
}

export async function updateSpoc(formData: FormData) {
  const id = str(formData, "spocId");
  const name = str(formData, "name");
  if (!id || !name) return;
  const supabase = createClient();
  await supabase.from("spoc").update({ name, function: str(formData, "function"), team: str(formData, "team") }).eq("id", id);
  refresh();
}

export async function setSpocActive(formData: FormData) {
  const supabase = createClient();
  await supabase.from("spoc").update({ active: str(formData, "active") === "true" }).eq("id", str(formData, "spocId"));
  refresh();
}

// Operating scope + usual SPOCs for one team member.
export async function updatePersonReporting(formData: FormData) {
  const personId = str(formData, "personId");
  if (!personId) return;
  const spocIds = formData.getAll("spocIds").map(String).filter(Boolean);
  const supabase = createClient();
  await supabase.from("person").update({ scope: str(formData, "scope") }).eq("id", personId);
  await supabase.from("person_spoc").delete().eq("person_id", personId);
  if (spocIds.length) await supabase.from("person_spoc").insert(spocIds.map((spoc_id) => ({ person_id: personId, spoc_id })));
  refresh();
}

// Partial update of a task's reporting tags (from the task page, Capture or the tagging list).
export async function setTaskReporting(input: {
  taskId: string;
  work_type?: string | null;
  spoc_id?: string | null;
  effort_mode?: string | null;
  hours_saved?: number | null;
}): Promise<boolean> {
  const { taskId, ...rest } = input;
  const patch: Record<string, unknown> = {};
  (["work_type", "spoc_id", "effort_mode", "hours_saved"] as const).forEach((k) => {
    if (k in rest) patch[k] = (rest as any)[k] === "" ? null : (rest as any)[k];
  });
  if (!taskId || !Object.keys(patch).length) return true;
  const supabase = createClient();
  const { error } = await supabase.from("task").update(patch).eq("id", taskId);
  refresh(taskId);
  return !error;
}

// All consumers/SPOCs of a task. The first is the primary (task.spoc_id).
// Returns false if nothing could be saved; multi=false means only the primary
// was saved (migration-task-spocs.sql not run yet).
export async function setTaskSpocs(taskId: string, spocIds: string[]): Promise<{ ok: boolean; multi: boolean }> {
  const ids = Array.from(new Set(spocIds.filter(Boolean)));
  const supabase = createClient();
  const { error } = await supabase.from("task").update({ spoc_id: ids[0] || null }).eq("id", taskId);
  const del = await supabase.from("task_spoc").delete().eq("task_id", taskId);
  let multi = !del.error;
  if (multi && ids.length) {
    const ins = await supabase.from("task_spoc").insert(ids.map((spoc_id) => ({ task_id: taskId, spoc_id })));
    multi = !ins.error;
  }
  refresh(taskId);
  return { ok: !error, multi };
}

export async function setProjectReporting(formData: FormData) {
  const projectId = str(formData, "projectId");
  if (!projectId) return;
  const supabase = createClient();
  await supabase
    .from("project")
    .update({ origin: str(formData, "origin") || null, spoc_id: str(formData, "spocId") || null })
    .eq("id", projectId);
  refresh(undefined, projectId);
}

const STORY_FIELDS = ["title", "insight", "suggested_action", "business_action", "metric", "before_value", "after_value", "delta", "post_analysis"] as const;

export async function saveImpactStory(formData: FormData) {
  const id = str(formData, "storyId");
  const row: Record<string, unknown> = {};
  STORY_FIELDS.forEach((k) => (row[k] = str(formData, k)));
  if (!row.title) return;
  row.story_date = str(formData, "story_date") || istToday();
  row.action_date = str(formData, "action_date") || null;
  row.project_id = str(formData, "project_id") || null;
  row.spoc_id = str(formData, "spoc_id") || null;
  const supabase = createClient();
  if (id) await supabase.from("impact_story").update(row).eq("id", id);
  else await supabase.from("impact_story").insert(row);
  refresh();
}

export async function deleteImpactStory(formData: FormData) {
  const supabase = createClient();
  await supabase.from("impact_story").delete().eq("id", str(formData, "storyId"));
  refresh();
}
