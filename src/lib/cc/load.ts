import { createClient } from "@/lib/supabase/server";
import { istToday } from "@/lib/format";
import type { Row, Snapshot } from "./model";

// Everything the work screens need, in one go. The browser keeps this and
// works from it, so moving between tabs never waits for the server.

const PAIRS = ["task_assignee", "task_spoc", "person_spoc", "impact_story_person"]; // link tables, no id

// Supabase returns at most 1000 rows per request, so read in pages.
async function all(table: string, order: string, asc = true): Promise<Row[]> {
  const db = await createClient();
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    let q = db.from(table).select("*").order(order, { ascending: asc });
    if (!PAIRS.includes(table)) q = q.order("id"); // a fixed order, so pages never overlap
    const { data, error } = await q.range(from, from + 999);
    if (error) {
      // A table from a migration that hasn't run reads as empty. Anything else is a real failure.
      if (error.code === "42P01" || error.code === "PGRST205" || /schema cache|does not exist/i.test(error.message)) return [];
      throw new Error(`Could not read ${table}: ${error.message}`);
    }
    out.push(...(data || []));
    if (!data || data.length < 1000) return out;
  }
}

export async function loadSnapshot(): Promise<Snapshot> {
  const db = await createClient();
  const [user, tasks, people, projects, categories, milestones, assignees, taskSpocs, personSpocs, spocs, entries, links, captures, reminders, runs, stories, storyPeople] = await Promise.all([
    db.auth.getUser(),
    all("task", "created_at"),
    all("person", "created_at"),
    all("project", "created_at"),
    all("category", "name"),
    all("milestone", "sort_order"),
    all("task_assignee", "created_at"),
    all("task_spoc", "task_id"),
    all("person_spoc", "person_id"),
    all("spoc", "name"),
    all("entry", "occurred_at"),
    all("link", "created_at"),
    all("capture", "created_at"),
    all("reminder", "remind_on"),
    all("task_occurrence", "created_at"),
    all("impact_story", "story_date"),
    all("impact_story_person", "story_id")
  ]);
  return { at: new Date().toISOString(), today: istToday(), email: user.data.user?.email || "", tasks, people, projects, categories, milestones, assignees, taskSpocs, personSpocs, spocs, entries, links, captures, reminders, runs, stories, storyPeople };
}
