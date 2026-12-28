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

## A task: before, what happened, after

The revamp of 26 Dec 2026 ("v2") is built on one idea: every task says **what problem it
solves** (Before) and **what is different now** (After), with every update in between.

- **Before** = `task.description`, one line, edited in place.
- **What happened** = the entries, newest first, with one input line. It reads what's typed
  (`readUpdate` in `src/lib/cc/model.ts`): "Sent to Nitin, chase Mon" sets Waiting and the chase
  date, "Blocked, no access" sets Blocked, "Decided to…" saves a decision, "Due Fri" moves the
  due date, "Done" finishes. What it understood is shown before saving.
- **After** = the task's **impact story** (`impact_story` with `task_id`): the sentence is `delta`,
  the optional from/to are `before_value` / `after_value`, Before is copied to `insight`. So the CA
  report gets it with no second form. Asked once, when a task is marked done, or two weeks later
  with *Too early* (`task.focus_on` on a done task = the day to ask "Did it work?").

### Stages

| Stage | In the database | Notes |
|---|---|---|
| Not started | `planned`, or `recurring` between runs | |
| In progress | `active` | |
| In review | `review` + `delivered_at`, `review_with` | Counts as delivered: the clock stops. `review_with = 'You'` means it's waiting for Yash and shows on Today. With someone else, `follow_up_on` is the chase date. |
| Done | `done` | |
| Waiting | `waiting` + `waiting_on` | |
| Blocked | `blocked` + `flag_note` (why) | |
| On hold | `waiting` with `waiting_on = '(on hold)'` + `flag_note` | No status of its own, so no migration was needed. Use `stageOf()`, never the raw status. |
| Dropped | `cancelled` + `flag_note` | Keeps its history. |

Each held stage asks who or why, and when to look again (`follow_up_on`). On that day the task is
back on Today as *Chase*; it is not "late". Changes needed asks for a new due date and the first
delivery date stays on record. Every move is logged in one line.

### Repeating tasks

A repeating task keeps one row and one `task_occurrence` per run. Ticking it (or *Log this run*)
records the run and moves `due_date` to the next date on or after today; missed ones don't stack.
The run strip on the task shows on time, late, not logged and due. **Log past deliveries** lists
every period not logged from a chosen date, each with its real dates, and can end the series.
*When asked* tasks have no schedule. Daily tasks aren't listed on future day cards, only counted.

## The Cockpit

- **Vault**: open and dated before today, scarlet. **Today**: due today, to chase, to review, "Did it
  work?", and what was cleared today (ticked). Then the next five working days (a weekend day only
  if something is on it) and **Later** (everything after, and tasks without a date).
- Cards keep a fixed size and scroll inside. Drag, wheel, arrow keys, the arrows or the day strip
  move the deck.
- **Reminders** live only in the Reminders card and the Inbox tab, never on day cards.
- **Waiting on**: everything with someone else or blocked, by chase date.
- **Day cleared** = nothing dated on or before that day was left open (tasks and reminders). A task
  held by someone else doesn't count against a day while it's held. **Streak** = consecutive cleared
  days, from 120 days of history; today only adds once it's cleared.

## Tasks

The list stays on the left whatever is picked. *By status* shows eight counts; picking one lists it
in the same place (it must not turn into a page of its own: Yash rejected that). Lists show 30 and
then a button.

## Team: how the numbers are worked out

Last 12 weeks, from `personStats` / `finishedWork` in `src/lib/cc/model.ts`:

- **On time** = on time ÷ finished *with a due date*. Tasks without one are left out, and the screen
  says how many.
- **Days each (TAT)** = asked for → delivered; for a run, started → delivered. Review time is separate.
- **Where the days go** = the same span split by stage (before it's started / being worked on /
  waiting or blocked), from the logged stage changes. Tasks with no stages logged are left out.
- **Done**, under *On now* (and under *Open tasks* on a project): everything finished, newest first. A repeating task is one row
  with its number of runs. 30 rows, then a button.
- The deadline is judged against the *current* due date. Every change of due date is logged with the
  old one, so judging against the first date later is possible (offered to Yash, not decided).

## Report

- **Month**: the CA report for a financial year (April to March) and a month, from `loadReport`
  (`src/lib/reporting.ts`): impact stories, members, activity by cadence, ad hoc, projects we started,
  tasks and automation. *Brief* is derived from *Detailed* (`briefSections`), so they always agree.
  Impact stories can also be added or edited here with every field. **Tag many at once** fills work
  type, effort and consumers for many tasks.
- **Week**: five numbers, done / late / held / due next, finished each week, days cleared.
- **Log**: every update by day, by person, or decisions only, with find.
- **Work type** is derived unless set: repeating → deliverable, no project → ad hoc, a project we
  started → proactive, else project work (`effectiveWorkType`).

## Adding (⌘K, the + and the bottom bar)

One line, `Jyoti: fix GRN report by Tue #reporting !high`, and the problem. The form shows what it
read; the person's usual consumer is filled in. More options: owner, due, consumer, project, repeats,
priority, and for work logged late: where it is now, asked for on, done or delivered on, reviewer.
Reminders read their date from the text and link to a person or project named in it.

## Left out of v2 on purpose

The drag-and-drop board (logging a date moves a task), *meeting* as an update type, the
next-action field (older ones still show as the last update), and the chart of carried items by age.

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
| 2026-12-26 | **v2** live: Runway colours, new flow. Before / What happened / After on every task; one add form; status chips in the left panel; Team shows where the days go instead of a weekly bar chart. Life and Athlete unchanged. |
