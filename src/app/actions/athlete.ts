"use server";

import { createClient } from "@/lib/supabase/server";

const ROW_ID = "singleton";

// Loads the Hybrid Athlete Quest store ({ log, tests }). Returns null when the
// table doesn't exist yet (migration-athlete.sql not run) or the row is empty;
// the client then falls back to its on-device copy.
export async function loadAthleteState(): Promise<any | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("athlete_state").select("data").eq("id", ROW_ID).maybeSingle();
  if (error || !data) return null;
  return data.data && Object.keys(data.data).length > 0 ? data.data : null;
}

// Upserts the whole store (debounced from the client). Returns false if the
// save failed, e.g. before the migration has been run. No revalidatePath, for
// the same reason as saveMasteryState: nothing else reads it server-side and a
// refresh would race with local clicks.
export async function saveAthleteState(state: any): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase.from("athlete_state").upsert({ id: ROW_ID, data: state, updated_at: new Date().toISOString() });
  return !error;
}
