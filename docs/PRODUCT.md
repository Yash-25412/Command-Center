# Product: concepts, features, decisions

This is the "why" document. If you're about to change behaviour, check here for what's
expected and what was deliberately decided.

## Who it's for

One person: **Yash**, who heads ecom analysis in FP&A and manages a team of about 5–6. He
tracks his own work and his team's in one place. Team members are records (`person`), not
users; nobody else logs in or gets notified. Goal: an app he *wants* to open every day.
Clearing the day should feel satisfying, and the backlog should be visible enough that
it nags him.

## Core objects

| Object | What it is | Key fields |
|---|---|---|
| **Project** | A body of work with an objective | name, objective, target date, status, milestones, health (computed) |
| **Ad Hoc** | The default project for tasks without one. **Not a DB row**: `project_id is null`. | Has its own card and page (`/project/adhoc`) |
| **Task** | A unit of work with a deadline | title, status, priority, due date, assignees (many), category, project, **next action**, context, links, flag, waiting-on / follow-up date, journey |
| **Reminder** | A **dated nudge for Yash himself**, e.g. "Follow up with Suyash on the GRN data" or "Check the category team's emails". Ad hoc, or linked to a project or a person. | title, `remind_on`, optional project / person, `done_at` |
| **Capture** | An inbox note: a half-formed thought to sort later | text → *Make task* (lands in Ad Hoc) or *Dismiss* |
| **Entry** (Journey) | The timeline on a task: update, meeting, decision (with a **why**), and auto-logged status changes | kind, body, reason, status_from/to |
| **Milestone** | A dated checkpoint on a project | name, date, done_at |
| **Person** | A team member Yash tracks | name, role, active (removing keeps history) |

**Reminders vs tasks:** a task is work with an owner and a lifecycle (7 statuses, a
journey). A reminder is a one-line nudge to *Yash* on a date, with no lifecycle beyond
done or not done. Daily rituals (workout, piano) were deliberately **not** made reminders;
practice lives in Life Mastery.

## Task lifecycle

- **Statuses:** Planned → Active → Waiting / Blocked → Review → Done (or Cancelled), plus
  **Recurring** (below). Every change is written to the journey automatically. Done stamps
  `completed_at`; un-ticking returns the task to Active.
- **Title** can be edited in place on the task page (click it) or from the quick-edit popover.
- **Recurring tasks:** a task can repeat daily, weekdays, weekly, fortnightly or monthly
  (task page sidebar → Repeats). Between occurrences it sits in **Recurring** with
  `due_date` = the next occurrence, so it shows up on the Cockpit on that day like any
  dated task. **Start this occurrence** (or dragging it to Active) records `activated_at`;
  finishing it (tick or Done) records `delivered_at`, moves `due_date` to the next
  occurrence (missed ones don't stack) and returns it to Recurring. Each occurrence's
  due / activated / delivered / turnaround / on-time is listed on the task page
  (`task_occurrence`). Recurring tasks never go stale.
- **Next action:** one line saying what happens next. An Active task without one is
  flagged "No next action".
- **Review = delivered.** Moving a task into Review (status picker or board drag) opens a
  popup: *reviewed by* (free text), *delivered on* (default today) and a *chase reviewer
  on* date (default +2 days). It stamps `delivered_at` and `review_with`; the chase date
  reuses `follow_up_on`. While in Review the deadline clock is stopped: the task is off the
  runway (no Vault, Today or day columns), never overdue, carried or stale, and doesn't
  block the day-cleared streak. It shows "Delivered <date>" as its due label, sits in
  *Needs attention* as "With <reviewer>" (teal), and on the chase date appears in
  Follow-ups with **Chased · +2d**, **Approved · done** and **Changes requested**.
  - **Approved** (Review → Done) closes it normally; the delivery date is kept, so
    on-time / breach are judged on delivery, not approval. Recurring tasks roll forward,
    with the occurrence's `delivered_at` = the review hand-over.
  - **Changes requested** (Review → any status except Done) asks for the **new due date**
    (and an optional note), logs "Changes requested by …, new due date …" in the journey,
    and the earlier delivery stands. Re-delivering later overwrites `delivered_at`.
  - Done straight from any other status also stamps `delivered_at` (= completion).
- **Waiting:** who you're waiting on, since when, and a follow-up date. *Followed up* pushes
  the follow-up date out 2 days; *Got it, resume* moves the task back to Active.
- **Flags:** "Follow-up required" or "Update required", each with a date and a note. They
  work on any open task, whatever its status.
- **Signals** (`src/lib/workspace.ts`): **overdue** = open and past its due date;
  **stale** = no activity for 3+ days (high priority) or 7+ days (other priorities),
  excluding Planned; **no next action**. Together these drive the urgency rank and
  *Needs attention*.

## The Cockpit (`/today`)

The daily view. Days scroll left to right ("the runway"):

1. **The Vault:** tasks *carried forward*, meaning still open with a due date before
   today. They pulse scarlet until cleared. Ticked items stay visible (struck through) for
   the rest of the day, which makes clearing them feel rewarding.
2. **Today:** tasks due today (plus any with `focus_on` = today), and **follow-ups due**
   (flags whose date has arrived, and waiting tasks whose follow-up date has arrived), with
   their one-tap actions. There's a ring showing due items cleared.
3. **Next five days:** tasks only, by due date.
4. Below the runway:
   - **Needs attention:** blocked, stale or no-next-action tasks not already shown above,
     ranked by urgency.
   - **Reminders:** the **only** place reminders appear: the composer, then carried (red),
     today and the next 7 days. Hover a reminder to snooze it one day (+1d) or delete it.
     *(Decision: Yash didn't want reminders mixed into the task columns.)*
   - **Inbox:** captures, each with *Make task* or *Dismiss*.
   - **Team pulse:** open, late, blocked and waiting counts per person; links to their
     filtered work.
5. **Dock:** the day-cleared ring, + Reminder / + Task / + Inbox, and the streak.

### Day cleared and the streak

- **Day cleared:** at the end of the day, nothing dated on or before it was left open
  (tasks and reminders). For *today*, follow-ups that are due also have to be handled.
  A day with nothing due counts as cleared.
- **Streak:** consecutive cleared days, computed from real history (`completed_at`,
  `done_at`, `created_at`) in **IST**. Today is added only once it's cleared, so an
  unfinished morning never shows a broken streak. The best streak is taken over the last
  120 days.
- **Rollover is automatic:** nothing moves in the database. "Carried" is computed by
  comparing dates to today.

## Navigation

**Back to …** on task and project pages follows your click journey: it returns to the page you
came from (Cockpit, All work, a project, a Dashboard tab…) with `router.back()`, so that page
comes back as you left it. A session trail kept by `NavTracker` (in the app shell) supplies the
label. Opened fresh (new tab, external link), it falls back to All work / Projects. All work
keeps List/Board in the URL (`?view=board`) so returning restores the view.

## Capture (⌘K)

One door for everything that comes in:

- **Task, typed:** `Rahul: reconcile March revenue by fri #revenue !high` sets the person,
  due weekday (`today`, `tomorrow`, `mon`…`sun`), category and priority. A live preview
  shows how it was parsed. Every part is optional.
- **Task, form:** title, several assignees, project (defaults to Ad Hoc), category,
  priority, due date.
- **Done on / Delivered dates:** a Done task's sidebar shows **Done on** (editable); changing it
  sets `completed_at` and, unless the task went through Review on another day, `delivered_at`.
  A task in Review (or delivered on a different day) also shows **Delivered**. Use these for
  work ticked later than it was actually finished, so on-time / breach / TAT stay right.
- **Past deliveries of a recurring task:** on the task page, Occurrences → **Log past
  deliveries**. Pick the first due date to record; every period from there up to the current
  due date is listed (already-logged ones skipped). Set each one's delivered-on date (defaults
  to the due date = on time) and optional started-on date, untick any that didn't happen, and
  save. They become delivered occurrences with real dates (Team TAT/breaches and the CA
  report's delivered count use them); the task's next due date doesn't change. Each
  occurrence row has × to delete one logged by mistake.
  A **Last due date** limits the range, and **"It stopped after the last run here: end the
  series"** closes the task as Done on its last delivery (cadence and history stay in reports).
- **As needed** (repeat option, `recur_every = 'asneeded'`, `migration-asneeded.sql`): the same
  task comes back whenever it's requested, with no schedule. Between runs it parks in Recurring
  with **no due date** (never carried or overdue). The Repeats panel offers **New request · start**
  with that run's due date; finishing it logs the run and parks it again. **Log past runs** adds
  past runs one by one (requested/due date optional, delivered on, started on). The CA report
  lists these under an *As needed* frequency with their runs this FY.
- **Ending / resuming a series:** the Repeats panel has *It has stopped: end the series*
  (Done on the last logged delivery; ticking Done would instead roll to the next date) and, once
  ended, *Resume series* (back to Recurring with the next due date on or after today).
- **Missed task (backdating):** *Happened earlier? Log it with past dates* in the form (or
  **Log a missed task** on All work, which opens it ready) adds *Assigned on* (becomes
  `created_at`) and where it stands: **Done** on a date (`completed_at` and `delivered_at`),
  **In review** since a date with the reviewer (`delivered_at`, `review_with`, chase in
  2 days) or **Still open** (Active). Dates can't be in the future or before the assigned
  date. The journey logs "Logged later: …". TAT, on-time, breaches and day-cleared history
  use these dates, so a late backfill can change past days' cleared state.
- **Reminder:** text, with when (Today / Tomorrow / Next Mon / pick a date) and an optional
  project or person link.
- **Inbox:** free text.
- **Inbox → task:** *Make task* on an inbox note opens this form pre-filled from the note
  (title, due, priority and person parsed from it; the original note as Context). The note
  is removed only when the task is created.

## All work (`/work`)

The **List** view groups tasks by status (each group shows 8, then "+N more"), with a pencil
quick-edit on each row (title, due date, flag, one-line update that also becomes the next
action). The **Board** view has one column per status (Recurring included); each column
shows 5 cards and a "+N more" button that opens just that column, and Done is sorted
most-recent first. Drag a card to change its status; the move is logged. Filters:
All / Me / Team / Flagged / a single person, plus search.

## Projects

- **Card:** health, objective, progress ring, open/overdue/blocked/stale counts, next
  milestone, last update. Ad Hoc is always the first card, drawn with a dashed border.
- **Health** (`src/lib/projects.ts`):
  - **Red / Blocked:** any task is blocked, or a milestone date has passed unfinished.
  - **Amber / Needs attention:** something is overdue, stale or missing a next action.
  - **Green / On track:** otherwise.
- **Detail:** objective, where we are (the latest update), Done / Happening /
  Blocked·Waiting·Next columns, milestones, a decisions log and a merged journey.

## Dashboard (`/dashboard`)

- **Overview** (all computed from real data; never hard-code numbers):
  - streak and best streak
  - closed this week vs last week
  - on-time rate over 30 days (done on or before the due date)
  - items carried now
  - average cycle time over 30 days (created → done)
  - 14-day velocity (closed vs created)
  - 12-week overdue rate
  - 12-week days-cleared heatmap
  - age of carried items
  - completion per project
- **Weekly review:** completed, blocked, waiting, overdue and stale tasks, and what's due
  next week.
- **Journal:** every update, meeting and decision, grouped by day, filterable by type.
- **Team (performance):** a comparison table of everyone (open, overdue now, finished,
  on-time %, breaches, average TAT, projects) for 30 / 90 days / all time. Selecting a
  person shows their KPI tiles, a 12-week finished-vs-breached chart, the projects they're
  in, every finished task (due, delivered, TAT, review time, on time or N days late,
  recurring deliveries included) and their open work by urgency. **Delivered** = handed
  over (moved to Review, else marked Done). **TAT** = created → delivered for tasks,
  activated → delivered for recurring occurrences. **Review time** = delivered → approved,
  with its own KPI tile (average, number reviewed, number in review now). **Breach** =
  delivered after its due date. Team management (add, rename, set role, remove or restore) sits below,
  with each member's **operating scope and usual SPOCs**, then the **SPOC directory**
  (business / data consumers: name, function, team; retire instead of delete).
- **CA report** (`?tab=report&fy=2026&month=2026-12`): the Central Analytics team report for a
  financial year (**April–March**) and a month, in six sections: member-wise details (role,
  scope, SPOCs, deliverables, projects, ad-hoc count, delivered, on-time %); activity
  breakdown by cadence (Daily · Weekly · Monthly · Quarterly · Half-yearly & annual, with
  owner, consumer/SPOC, manual/automated effort, deliveries this FY); impact stories (last
  and current FY); ad-hoc activities this FY (purpose = first line of the description);
  proactive projects (projects marked Proactive, plus tasks tagged Proactive); and tasks &
  automation delivered in the month (hours saved/month). Downloads in two depths: **Brief** (the six
  sections crisp: fewer columns, shortened text, SPOC names only, with a one-line summary;
  Excel on a single sheet, or PDF) and **Detailed** (every field word for word: Excel with one
  sheet per section, Word, or PDF). PDF opens a print-ready page; choose *Save as PDF*.
  The brief is derived from the detailed sections (`briefSections()` in
  `src/lib/reporting-shared.ts`), so the two always agree. A **Data readiness** strip counts tagged work and
  opens **Tag & backfill**: filter this FY's tasks (missing tags / all, project, owner, work type, title search), tick rows or *select all shown*, and apply work type, effort and SPOCs (add to or replace existing) to all of them in one go; each row also keeps its own pickers. Impact stories
  (insight → suggested action → business action and date → metric before/after/delta →
  post-execution analysis, SPOC, linked project, **CA team credited**) are added and edited under section 3; credited stories also appear against each member in section 1.
- **Reporting tags** (task page sidebar, Capture's collapsed Reporting row, the tagging list):
  **work type** (Deliverable, Ad-hoc request, Proactive, Automation, Project work; left on
  *Auto* it's derived: recurring → deliverable, no project → ad-hoc, proactive project →
  proactive, else project work), **consumers/SPOCs** (several allowed; the first picked is the primary, shown highlighted; for work used across the organisation, add an "Org-wide" entry to the directory), **effort** (manual, semi-automated,
  automated) and, for automation, **hours saved per month**. Projects get **origin**
  (proactive / requested) and a **function/SPOC** under the objective. Recurring tasks can
  now repeat **quarterly, half-yearly and annually**.

## Life · Mastery (`/mastery`)

Four phased programmes: **Piano**, **Handstand**, **Dragon Flag** and **Marathon**. The
content is JSON in `src/components/life/mastery/data/`.

- **Skill rail:** shows the phase ring and whether you've logged today. A **Week** card holds
  the 7-day prescription, the Sunday recovery checklist, the monthly consistency
  calendar and the load rules.
- **Per skill:**
  - a phase stepper
  - tabs: Focus, Theory/Form cues, Practice/Protocol, Guardrails, **Phase gate**
    (tick every criterion to unlock the next phase; the first clear date is
    recorded), Notes (autosaved) and Log
  - where the programme data provides them (handstand v1.1+): each protocol block
    opens to step-by-step **how-to** instructions and a **should feel** line;
    Guardrails lists the **form break signs** that end a set; the gate shows
    **passing feels like** / **not yet if**
  - Piano (from the Piano Mastery Curriculum artifact): every theory idea and drill has a
    collapsed **In plain words · feel · sound** layer with playable **sound examples**
    (synthesised in the browser from `data/piano-demos.json`; one plays at a time and it
    stops when you change tab) and **Watch** links (YouTube searches). The Theory tab
    opens with **Start here · words you will see** (glossary and keyboard map).
  - **Log today's session:** tick the phase's protocol items and add notes
  - **Body check:** green / amber / red for the relevant body part, showing the
    phase's stop rules
- **One compact practice tool per skill:**
  - Piano: metronome and Sa drone
  - Handstand: hold timer
  - Dragon flag: descent-tempo counter
  - Marathon: cadence beat

  *Decision:* the on-screen keyboard, 25-minute slot timer, lever/torque slider and
  distance/HR/RPE dials were removed as gimmicks that recorded nothing. Numbers belong in
  the session log notes.
- **Persistence:** the whole store is one JSON row (`mastery_state`), saved with a short
  delay after each change. It can be exported and imported as JSON.

## Athlete · Hybrid Athlete Quest (`/athlete`)

A third mode in the top switch (**Work · Life · Athlete**). It is the season plan from Yash's
"Hybrid Athlete Quest" artifact (https://claude.ai/artifact/28mXaG5ZZtU1YcfvsTQssn), ported
into Runway. It is deliberately **separate from Life Mastery** even though both cover
handstand, dragon flag and running: Yash is using both to decide later which to keep. Don't
merge or cross-link them without asking.

- **Season:** race block 30 Nov 2026 to 24 Jan 2027 (8 weeks, half marathon on the Sunday of
  week 8), recovery week, then Athletic foundation, Power conversion and Lean mass blocks.
- **Today:** date navigation, a Mon–Sun strip (teal dot = complete, amber = partial), the
  day's mission (session, week/block label, modifiers such as deload, boss test day,
  taper, race week, strides, peak), a step list with ticks and *How* details (feels like,
  cues, why), a shin check (green / amber / red; amber and red add a warning to the
  mission; days with a run also get a *Run rule* note with the current run-walk ratio),
  the **Daily must-dos** checklist (shin armour, front-shin release, soleus hold, couch
  stretch, desk breaks, steps, protein, creatine, sleep; ticked every day, rest days too,
  stored as `log[day].must`), and the trophy cabinet.
- **Run-walk ratio** (`RW(date)`): 2:1 until 26 Dec, then 3:1, then 4:1 from 10 Jan, each
  step only if the shin burning started later than the week before. It fills the easy-run
  and long-run prescriptions.
- **XP:** 10 per ticked step, +50 for a complete session, +5 for logging the shin, +5 per
  must-do (+25 for all of them), +15 per day with food logged, +100 per boss test. Nine levels, Rookie to Hybrid Legend. Eight badges.
- **Other tabs:** Protocols (every session, browsable), Season map (levels, blocks, weekly
  layout), Why it works, Guardrails (traffic lights, the shin-burn protocol, house rules, fuel, desk habits),
  Fuel, Boss tests (log results, progress to the 24 Jan and 9 May targets, history).
- **Fuel:** a per-day food log (same date navigation as Today). Foods are per serving
  (`FOODS`: carbs, protein, fruit, fats, veg, drinks; kcal / P / C / F); + and − count
  servings; tapping the count opens an amount box to log an exact weight (g / ml, from
  the serving text or a standard weight in `servingWeight`) or fractional servings, with a
  live macro preview; *Quick add* drops in a usual meal (`MEALS`); *Add your own food* saves to
  "My foods" (optional weight per serving, so it can be logged in grams too). Totals show against the day's target (training day 2,700 kcal · P 150 ·
  C 350 · F 75; rest or recovery day 2,400 · 140 · 290 · 75) with a one-line verdict,
  plus a 7-day calorie history. Stored as `food[day][foodId] = servings` and `custom`.
- **Tests drive the missions:** the latest boss-test result rewrites the day's steps
  (`stepsFor(ctx, tests)`): pull-up volume = tested max − 2, pull-up eccentrics drop out at
  10+ strict reps, dips go weighted at 20+, extra calf sets for the weaker leg (under 20 reps
  or >10% gap), Dragon Flag phase from the hollow hold, Handstand Phase 3 after 60 s
  chest-to-wall. Lower A runs lifts → easy run → calf and shin work.
- **Content and logic** live in `src/components/athlete/questData.ts` (weeks, exercise
  library, sessions, `mission()`, `stepsFor()`, XP, badges, tests). Edits to the plan go
  there, kept in sync with the artifact.
- **Persistence:** one JSON row in `athlete_state` (`{ log, tests, food, custom }`), saved with a short
  delay after each change, plus an on-device copy in localStorage. Before
  `migration-athlete.sql` has run, progress stays on the device and the page says so.
- Dates are local (client) time, like Life.

## Decisions log

| Date | Decision |
|---|---|
| 2026-11-15 | Three luxury-glass directions prototyped (Midnight Noir, Smoked Bronze, Runway). **Runway** chosen. Noir saved as a separate design system for future projects. |
| 2026-11-15 | Nine screens folded into Cockpit / All work / Projects / Dashboard, plus Life; every feature kept. |
| 2026-11-15 | Reminders are dated personal nudges (ad hoc, project or person), not daily rituals. |
| 2026-11-15 | Streak = days cleared (everything due handled), not "any activity". |
| 2026-11-15 | Ad Hoc is the default project for unmapped tasks. |
| 2026-11-16 | Work straight on `main`, with one production link. |
| 2026-11-16 | Life Mastery restyled into Runway; practice tools reduced to one compact tool per skill. |
| 2026-11-16 | Reminders live only in the Reminders card, not in the Vault or day columns. |
| 2026-11-22 | Recurring tasks: a status plus occurrences (activated / delivered), not copies of the task. |
| 2026-11-22 | Long board columns cap at 5 with "+N more" per column, instead of scrolling forever. |
| 2026-11-29 | Review counts as delivered: the deadline is judged on hand-over, not on the reviewer's approval; changes requested come back with a new due date and the earlier delivery stands. |
| 2026-11-29 | Hybrid Athlete Quest added as a third mode, Athlete (`/athlete`), separate from Life Mastery; restyled in Runway; started fresh (no import from the artifact). |
| 2026-11-21 | Life programme content is edited in the "Handstand, Flag & Marathon" artifact and synced into `data/physical.json` (same schema). |
