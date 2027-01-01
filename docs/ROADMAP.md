# Roadmap and history

## History

| Date | What shipped |
|---|---|
| 2026-11 (early) | Stage 1: Supabase persistence, magic-link sign-in, quick add, inbox, work list, task detail with journey. Then: Today, Waiting, Projects, People, Journal, Weekly Review, flags, multi-assignee, board view, Life Mastery (piano, handstand, dragon flag, marathon). |
| 2026-11-15 | Three design directions prototyped; **Runway** chosen. Noir saved as a design system. |
| 2026-11-15 | **Runway redesign** (`e995b46`): new theme, pill nav, Capture ⌘K (task/reminder/inbox), Cockpit runway, dated reminders (`reminder` table), day-cleared streak, Ad Hoc, Dashboard with tabs, redirects from old routes. |
| 2026-11-16 | Life Mastery rebuilt in Runway (`d1d6dca`); practice tools reduced to one per skill. |
| 2026-11-16 | Reminders shown only in the Reminders card (`95e0943`); dark native dropdowns (`466b005`). |
| 2026-11-17 | Repo documentation for agents: `CLAUDE.md`, `docs/*`, `.env.example`. |
| 2026-11-17 | Runway saved as a reusable Design System artifact. |
| 2026-11-22 | Quick-edit inputs fixed (focus was being cancelled) and title editing; inbox → task opens a pre-filled form; recurring tasks with occurrences; board/list caps with "+N more"; Dashboard Team tab rebuilt as team performance (TAT, breaches, drill-down). |
| 2026-11-21 | Life data synced from the "Handstand, Flag & Marathon" artifact: handstand v1.1 (how-to steps, should-feel, form-break signs, gate pass/not-yet), clearer marathon run-walk progression; Life UI shows the new fields. |
| 2026-11-29 | **Athlete mode**: the Hybrid Athlete Quest artifact ported to `/athlete` as a third mode (Work · Life · Athlete), Runway-styled, stored in `athlete_state` (`migration-athlete.sql`). Kept separate from Life Mastery while Yash compares them. |
| 2026-11-29 | **Review = delivered**: moving to Review stamps `delivered_at` and the reviewer, stops the deadline clock (off the runway, not overdue, no breach), adds a chase date; changes requested ask for a new due date. Team view judges TAT / breach on delivery and shows review time (`migration-review.sql`). |
| 2026-11-30 | Athlete synced with the updated artifact: Lower A reordered (lifts → run → calf/shin), taper Lower A likewise, and boss-test results now personalise missions (pull-up volume, weighted dips, calf sets, Dragon Flag and Handstand phases). |
| 2026-12-06 | **Log a missed task**: Capture's task form can backdate a task (assigned on, done on / in review since / still open) so history and team metrics use the real dates. Button on All work. |
| 2026-12-07 | Life · Piano synced with the updated Piano Mastery Curriculum artifact: every theory idea and drill gains a collapsed beginner layer (in plain words, feels like, sounds like), playable sound examples (synth port of the artifact's demos) and YouTube Watch links; a Start here + glossary panel tops the Theory tab. |
| 2026-12-08 | **CA report**: Dashboard tab assembling the Central Analytics team report (members, activity breakdown by cadence, impact stories, ad-hoc, proactive projects, monthly tasks & automation) for an Apr–Mar FY, with Excel/Word download. Adds the SPOC directory, member scope, task/project reporting tags, quarterly/half-yearly/annual cadences and impact stories (`migration-reporting.sql`). |
| 2026-12-08 | Back navigation follows the click journey (task and project pages return to wherever you came from); All work keeps List/Board in the URL. Tasks can have several consumers/SPOCs (`migration-task-spocs.sql`). |
| 2026-12-08 | **Log past deliveries** for recurring tasks: backfill every past period with real delivered dates from the task page (and delete mistaken occurrences). |
| 2026-12-08 | Board drag and drop auto-scrolls: hovering a dragged card near the top/bottom of the window scrolls the page, near the board's sides scrolls the columns. |
| 2026-12-09 | CA report **Tag & backfill**: bulk-tag this FY's tasks (filters, select all, apply work type / effort / SPOCs at once). |
| 2026-12-09 | Impact stories credit CA team members (`migration-impact-people.sql`); shown in sections 1 and 3. First story seeded via `supabase/seeds/impact-2026-12-ops-metrics-inhouse.sql`. |
| 2026-12-09 | Task page: editable **Done on** and **Delivered** dates for work finished before it was ticked. |
| 2026-12-09 | Recurring series that stopped: Log past deliveries takes a last due date and can end the series; Repeats panel gets End series / Resume series. |
| 2026-12-09 | CA report downloads: **Brief** (crisp six sections + summary; Excel on one sheet, PDF) alongside **Detailed** (Excel, Word, PDF). |
| 2026-12-10 | **As needed** recurrence for tasks that recur without a fixed frequency: parked with no due date, *New request · start* per run, *Log past runs* one by one, *As needed* bucket in the CA report (`migration-asneeded.sql`). |
| 2026-12-13 | Athlete synced with the updated artifact's shin-burn protocol: run-walk ratio 2:1 → 3:1 → 4:1 (`RW`), *Run rule* note on run days, **Daily must-dos** checklist (+5 XP each, +25 for all), new tibialis / warm-up / easy-run / long-run / cool-down / race content, Guardrails card on shin burning. |
| 2026-12-13 | Athlete gets the artifact's new **Fuel** tab: per-serving food log, quick-add meals, custom foods, macro totals against a training or rest-day target with a verdict, 7-day calorie history, +15 XP per logged day (stored as `food` and `custom` in `athlete_state`). |
| 2026-12-15 | Fuel: log any amount. Tap a food's count to enter grams / ml (serving weights parsed from the serving text, standard weights for count foods like roti or egg) or fractional servings, with a live macro preview; custom foods take an optional weight per serving. Servings are stored as decimals (2 dp). |
| 2026-12-26 | **v2 live.** The work side rebuilt from the approved design canvas (https://claude.ai/artifact/JdGB4G42wGuRDBsVx6XSp2, page "v2 · Runway colours"). No migration needed. The last commit before it is `8c27dda`; Vercel can roll back to it. |
| 2026-12-26 | **Next.js 14.2.5 → 15.5.31, React 19, PostCSS 8.5.** Version 14 no longer gets security fixes. |
| 2026-12-28 | Athlete Fuel: Broccoli added (USDA, raw, per 100 g). |
| 2026-12-28 | A **Done** list under *On now* for each person, and under *Open tasks* for each project. |
| 2027-01-01 | **Phone app and widget** (`android/`, `/api/widget`): one Nothing-style home-screen widget, Cockpit / Athlete. Tick tasks, runs, reminders and workout steps, log updates and food, add tasks. Works offline and sends later. The session cookie is now written whole, and the Athlete tab refreshes on focus. |
| 2027-01-01 | **Phone sign-in fixed** (app 1.1): a pasted email link signs in by its own token; a used, expired or wrong link now says so instead of returning silently to the sign-in page. |
| 2027-01-01 | **Widget matches the phone** (app 1.2): theme colours from Android, round dots, tighter corners, quiet + button; red only for late or wrong. |

## Next (agreed direction, not built yet)

1. **Task and project detail as slide-over panels** over the current page (as in the
   prototype) instead of full-page navigation. Likely approach: Next intercepting routes
   (`(.)task/[id]`) inside `(app)`, reusing the existing page content.
2. **Quick-edit popover parity on Cockpit cards** (due date, flag, update), as on All work.
3. **Restyle the remaining legacy bits** of task and project detail (old `chip-*` and
   `card` usage) to native Runway components.
4. **Reminders:** recurring reminders (e.g. "every Monday") if Yash asks; edit-in-place.

## Current state (handover, Dec 2026)

- **Migrations:** Yash runs them himself. As of 11 Dec he had been given everything up to
  `migration-asneeded.sql`; the reporting ones hit an order problem once (recurring hadn't
  run), now fixed. If something reads empty, first check the migration ran (DEPLOY.md list).
- **CA report data:** SPOC directory, member scopes and four KRA seeds were delivered; Yash is
  backfilling tags (Tag & backfill), Done-on dates for imported done tasks, past recurring
  runs, and real figures in impact stories ("add amount" placeholders).
- **Open fix-ups he knows about:** placeholder next-due dates on seeded recurring tasks;
  story dates (all seeded as 9 Dec 2026, some belong to FY 2025-26); possible duplicate
  pairs (Daily Business Mail vs Update ECOM Daily Mailer; Mismatch RCA DB vs Finance vs
  Mismatch Cases RCA).
- **Members' one-line scopes** were drafted in chat (Dec 2026); by 18 Dec they were in the
  app (the CA report shows them), with Yash's own edits.
- **Daily mails showing "ended":** the 18 Dec CA report listed Jyoti's daily business,
  inventory and operations mails and the warehouse data dump as ended on 10 Dec, and the
  order pendency mail as ended on 30 Jul. Yash was told to click *Resume series* if they still run;
  check before treating them as stopped.
- **Impact-story sheet (outside the app):** on 18 Dec the CA report export (Detailed Excel and PDF)
  plus the team's KRA sheets were turned into impact-story tabs for the Central Analytics
  Google Sheet (Projects / Member Highlights / Dropdown options, plus an Impact Snapshot).
  It lives in Google Sheets, not here. The CA report is its source, so keep the report's
  impact-story fields (metric, before / after, delta) filled in; that's what makes it reusable.
- **Athlete** was last synced with its artifact on 13 Dec (shin protocol, must-dos, Fuel);
  grams / fractional servings in Fuel were added on 15 Dec at Yash's request.

## Known loose ends

- Asked, not decided: judge on time against the **first** due date instead of the current one.
- `npm audit` still lists `xlsx` (its problems are in reading files; the app only writes them) and low
  notices in the Supabase packages. Update Supabase together with a sign-in test.
- The tables from `migration-life-mode.sql` (`routine`, `habit`, `skill`, `trade`, …) are unused.
- `task.doer_id` marks the owner among `task_assignee` rows.
- No automated tests in the repo. Worth covering first: `src/lib/cc/model.ts` and `ops.ts` (both pure).
