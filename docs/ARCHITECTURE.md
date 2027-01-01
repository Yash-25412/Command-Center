# Architecture

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15.5 App Router. Pages are **async server components**; writes are **server actions**; there are no API routes besides the auth callback. |
| UI | React 19, TypeScript 5.5, Tailwind 3.4, plain CSS in `src/app/globals.css`. Fonts are Manrope and DM Mono via `next/font`. |
| Data and auth | Supabase: Postgres with row-level security (any authenticated user has full access), email magic-link auth. `@supabase/ssr` handles cookies. |
| Hosting | Vercel, region `hnd1` (`vercel.json`). Every push to `main` deploys to production. |

Environment variables (`.env.example`): `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY`, `ALLOWED_EMAILS` (comma-separated list of who can sign in).

## Request flow and auth

1. `src/middleware.ts` refreshes the Supabase session on every request. Signed-out users
   are sent to `/login`; signed-in users whose email isn't in `ALLOWED_EMAILS` are signed
   out and sent to `/login?denied=1`. **If `ALLOWED_EMAILS` is empty, anyone with a valid link
   can sign in.** Keep it set in Vercel.
2. `/login` sends a magic link with `emailRedirectTo = <origin>/auth/callback`. Supabase
   honours that only if the origin is on its **Redirect URLs** list; otherwise it falls back
   to the **Site URL**.
3. `src/app/auth/callback/route.ts` exchanges the code for a session and redirects to `/`,
   which then redirects to `/today`.

## How the work side is built

`src/app/(app)/(work)/layout.tsx` loads **everything** once (`loadSnapshot`, `src/lib/cc/load.ts`) and
renders one client component, `CommandCenter`. The pages under it (`today`, `tasks`, `inbox`,
`projects`, `team`, `report`, `setup`) return `null`: they only give each tab an address. Changing tab
is a `history.pushState`, so it never waits for the server.

A change goes: **`ops.ts`** works out the table writes → `applyWrites` shows them at once → the same
writes go to the **`save`** action in order. If a save fails, a message shows and the data is
reloaded. Coming back to the window after 15 seconds also reloads.

| File | What it holds |
|---|---|
| `src/lib/cc/model.ts` | Pure: raw tables → what a screen needs. Stages, the day a task needs you, runs, typed lines, day history, people's figures. |
| `src/lib/cc/ops.ts` | Pure: every change as table writes, with its log line. **Put new rules here.** |
| `src/lib/cc/load.ts`, `src/app/actions/cc.ts` | Reading (in pages of 1000) and saving. Both tolerate a migration that hasn't run. |
| `src/components/cc/CommandCenter.tsx` | State, the card deck, and `vals()`: the values each view draws. |
| `src/components/cc/views/*` | Markup only. `Cockpit`, `Tasks`, `TaskSheet`, `Panels`, `Projects`, `Team`, `Report`, `Setup`, `AddSheet`, `Shell` (bars and the task window), `Inputs`. |
| `src/components/cc/cc.css` | Recipes (`c-pri`, `c-sec`, `c-gho`, `c-fld`, `c-sf`…) and behaviour, all under `.cc`. |

`src/app/(app)/(modes)/` holds Life and Athlete with their own small bar (`RunwayNav`). Its + opens
the same add form (`CaptureOnly`).

Old addresses redirect: `/work` → `/tasks`, `/dashboard` → `/report`, `/task/[id]` → `/tasks?task=`,
`/project/[id]` → `/projects?p=`, and `/waiting`, `/review`, `/journal`, `/people`.

## The phone widget

`/api/widget` is the only API route. `GET` returns the Cockpit and Athlete views; `POST { ops }` applies changes and
returns the new views. Middleware answers 401 (not a redirect) when signed out. `src/lib/cc/widget.ts` reuses `model.ts`, `ops.ts`
and `questData.ts`, so a tick on the phone writes exactly what the app would. Each op carries a key made on the phone,
stored as the id of the new row or log line (workout and food: `seen` in `athlete_state`), so a resend is ignored.
A one-off task ticked without a result asks for its impact on the next working day. The app itself: `android/README.md`.

## Data model (`supabase/schema.sql` + migrations)

| Table | Purpose |
|---|---|
| `person` | Team members (`is_me` marks Yash; `active` false means removed, history kept), with a `hue` used for avatar colour. |
| `category` | Task categories (used by the `#tag` in quick add). |
| `project` | name, objective, status, target_date, pinned, archived_at. |
| `milestone` | project_id, name, date, done_at. |
| `task` | title, context, status (7 values), priority (high/med/low), due_date, focus_on, project_id (**null = Ad Hoc**), category_id, next_action, waiting_on / waiting_since / follow_up_on, flag_type / flag_date / flag_note, created_at, completed_at, last_activity_at, delivered_at / review_with (Review hand-over; `follow_up_on` doubles as the chase date while in Review). |
| `task_assignee` | Many-to-many link between task and person (`migration-multi-assignee.sql`). Older `doer_id` is a fallback. |
| `entry` | The journey: kind (update/meeting/decision/status/system), body, reason, status_from/to. |
| `link` | URLs attached to tasks. |
| `capture` | Inbox notes. |
| `task_occurrence` | One row per occurrence of a recurring task: due_on, activated_at, delivered_at (`migration-recurring.sql`). The task itself has `recur_every` (daily/weekdays/weekly/fortnightly/monthly) and status `recurring` between occurrences. |
| `reminder` | Dated nudges: title, remind_on, project_id?, person_id?, done_at (`migration-reminders.sql`). |
| `impact_story_person` | CA team members credited on an impact story (`migration-impact-people.sql`). |
| `task_spoc` | All consumers/SPOCs of a task; `task.spoc_id` stays the primary (`migration-task-spocs.sql`). |
| `spoc`, `person_spoc` | SPOC directory (business / data consumers) and each member's usual SPOCs (`migration-reporting.sql`). `person.scope` = operating scope. |
| `impact_story` | CA impact stories: insight, suggested action, business action + date, metric before/after/delta, post analysis, SPOC, project; `story_date` decides the FY. Task reporting columns: `work_type`, `spoc_id`, `effort_mode`, `hours_saved`; project: `origin`, `spoc_id`. |
| `athlete_state` | A single JSON row holding Hybrid Athlete Quest progress: per-day ticks, shin status and must-dos, boss test results, the food log and custom foods (`migration-athlete.sql`). |
| `mastery_state` | A single JSON row holding the whole Life Mastery store (`migration-mastery-os.sql`). |
| `routine`, `habit`, `habit_log`, `skill`, `skill_practice_log`, `trade`, `trade_image`, `side_hustle_idea` | **Unused** leftovers from an earlier "life mode" (`migration-life-mode.sql`). No UI reads them. |

**Migration order** for an existing database: `migration-task-flags.sql`,
`migration-multi-assignee.sql`, `migration-mastery-os.sql`, `migration-reminders.sql`,
`migration-recurring.sql`, `migration-athlete.sql`, `migration-review.sql`, `migration-reporting.sql`, `migration-task-spocs.sql`, `migration-impact-people.sql`, `migration-asneeded.sql`. One-off data inserts live in `supabase/seeds/` (not part of schema.sql).
(`migration-life-mode.sql` is optional and unused.) All of them are idempotent.

## Other code

- `src/lib/reporting.ts`, `reporting-shared.ts`: the CA report (server) and its shared vocabulary.
  `src/lib/workspace.ts` is now only used by it. `src/components/cc/exportReport.ts` makes the files.
- `src/app/actions/reporting.ts`: tagging many tasks, and the full impact-story form
  (`BulkTagger`, `ReportingFields`, `ImpactStoryForm`).
- `src/lib/format.ts`: India-time dates and the repeat calendar.
- `src/app/actions/mastery.ts`, `athlete.ts`: Life and Athlete storage.

## Styling

All tokens and component classes live in `src/app/globals.css`. Tailwind maps colour names
to those CSS variables (`tailwind.config.ts`). See `docs/DESIGN.md`. (`src/globals.css` is
an unused leftover from an older theme.)
