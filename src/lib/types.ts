export type Status = "planned" | "active" | "waiting" | "blocked" | "review" | "done" | "cancelled";
export type Priority = "high" | "med" | "low";
export type EntryKind = "update" | "meeting" | "decision" | "status" | "system";

export interface Person {
  id: string;
  name: string;
  is_me: boolean;
  role: string | null;
  active: boolean;
  hue: number;
  scope?: string | null; // operating scope (migration-reporting.sql)
}

export interface Category {
  id: string;
  name: string;
  color: string;
}

export interface Project {
  id: string;
  name: string;
  objective: string;
  status: string;
  priority: Priority;
  owner_id: string | null;
  start_date: string | null;
  target_date: string | null;
  health_override: "green" | "amber" | "red" | null;
  pinned: boolean;
  archived_at?: string | null;
  // Reporting (migration-reporting.sql)
  origin?: "proactive" | "requested" | null;
  spoc_id?: string | null;
  created_at?: string;
}

export interface Milestone {
  id: string;
  project_id: string;
  name: string;
  date: string | null;
  done_at: string | null;
  sort_order: number;
}

export interface TaskAssignee {
  task_id: string;
  person_id: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  project_id: string | null;
  doer_id: string | null;
  category_id: string | null;
  status: Status;
  priority: Priority;
  start_date: string | null;
  due_date: string | null;
  next_action: string;
  waiting_on: string | null;
  waiting_since: string | null;
  expected_by: string | null;
  follow_up_on: string | null;
  focus_on: string | null;
  promised_to: string | null;
  flag_type: "follow_up" | "update" | null;
  flag_date: string | null;
  flag_note: string | null;
  last_activity_at: string;
  completed_at: string | null;
  created_at: string;
  // Review hand-over (migration-review.sql). Optional: absent until the migration runs.
  delivered_at?: string | null;
  review_with?: string | null;
  // Reporting tags (migration-reporting.sql). Optional until it runs.
  work_type?: string | null;
  spoc_id?: string | null;
  effort_mode?: string | null;
  hours_saved?: number | null;
  recur_every?: string | null;
}

export interface Entry {
  id: string;
  task_id: string | null;
  project_id: string | null;
  kind: EntryKind;
  body: string;
  reason: string | null;
  occurred_at: string;
  status_from: string | null;
  status_to: string | null;
  person_id: string | null;
}

export interface Link {
  id: string;
  task_id: string | null;
  project_id: string | null;
  url: string;
  title: string;
  type: string;
  description: string;
}

export interface Capture {
  id: string;
  text: string;
  created_at: string;
}

export interface Reminder {
  id: string;
  title: string;
  remind_on: string;
  project_id: string | null;
  person_id: string | null;
  done_at: string | null;
  created_at: string;
}
