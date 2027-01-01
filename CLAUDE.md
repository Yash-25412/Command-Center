# CLAUDE.md: briefing for AI agents

You're working on **Command Center**, a single-user web app owned by **Yash** (heads ecom
analysis in FP&A at PhysicsWallah, manages a team of ~5–6). He uses it every day to run his
work and personal practice. Read this file top to bottom before changing anything. Then
read whichever of `docs/` applies to your task.

## 1. Orientation in 60 seconds

- **What it is:** a daily cockpit for tasks, projects, dated reminders and team follow-ups,
  plus a Life Mastery side for skill practice and an Athlete side (Hybrid Athlete Quest,
  a dated training season). See `README.md` for the screen map and
  `docs/PRODUCT.md` for every concept.
- **Stack:** Next.js 15 App Router; the work side is one client component fed by a server
  snapshot, writes go through server actions (one API route, `/api/widget`, for the phone widget), React 19, TypeScript, Tailwind 3, Supabase
  (Postgres + email magic-link auth), deployed on Vercel.
- **Where things are:**
  - `src/app/(app)/(work)/`: the work side. Its layout loads all data and renders
    `src/components/cc/CommandCenter.tsx`, which draws every tab (read `docs/ARCHITECTURE.md` →
    *How the work side is built* first)
  - `src/lib/cc/model.ts`: what the data means (stages, days, runs, figures); `src/lib/cc/ops.ts`:
    every change, as table writes; `src/app/actions/cc.ts`: loads and saves
  - `src/app/(app)/(modes)/`: Life and Athlete, with their own bar (`src/components/RunwayNav.tsx`)
  - `src/components/life/mastery/MasteryOS.tsx`: all of Life Mastery (client component)
  - `src/components/athlete/`: Athlete mode (`HybridQuest.tsx` UI, `questData.ts` plan + logic)
  - `android/`: the phone app and home-screen widget (read `android/README.md`); its data comes from `src/lib/cc/widget.ts`
  - `supabase/`: `schema.sql` (fresh install) plus `migration-*.sql` (incremental changes)
- **Design language:** "Runway". Read `docs/DESIGN.md` before touching UI. Use the existing
  classes (`glass`, `eyebrow`, `seg`, `pill`, `chk`, `carried`, `btn`, `field`, `card`);
  don't invent new colours.

## 2. Working rules (agreed with Yash)

1. **Push straight to `main`.** Yash wants one live link, so don't use feature branches or
   PRs unless he asks. Every push to `main` deploys to production on Vercel.
2. **Verify every push.** You may not be able to build locally (see §4). After pushing, poll
   the commit status until Vercel reports success:
   ```bash
   gh api repos/Yash-25412/Command-Center/commits/$(git rev-parse HEAD)/status \
     --jq '.state + " · " + (.statuses[0].description // "")'
   ```
   If it fails, open the deployment's `target_url` (or read the error) and fix it
   immediately; production is broken until you do.
3. **Database changes = a new migration file** (`supabase/migration-<name>.sql`,
   idempotent: `if not exists`, `drop policy if exists`) **and** append the same DDL to
   `supabase/schema.sql`. Agents can't run SQL against Yash's Supabase, so tell him exactly
   which file to paste into the SQL Editor. Make the app tolerate the migration not having
   run yet (see `all()` in `src/lib/cc/load.ts`: a missing table becomes an empty
   list).
4. **Don't regress existing features.** The redesign folded nine old screens into four,
   but every feature was kept: statuses, flags, follow-ups, waiting/blocked, journey,
   decisions with reasons, links, milestones, team management, quick-add grammar, the
   board's drag and drop. `docs/PRODUCT.md` has the full inventory; check it before
   removing anything.
5. **No redundancy, no gimmicks.** Yash explicitly prefers fewer, purposeful elements, so
   each control or metric has to earn its place. (Example: in Mastery the on-screen
   keyboard, lever slider and HR dials were removed; each skill keeps one compact tool.)
6. **Commit messages:** imperative summary line, a short body explaining *why*. End with
   the attribution trailer your environment specifies, if any.
7. **Keep these docs current.** If you add a route, table, concept or design rule, update
   `README.md` / `docs/*` in the same commit. Add a line to `docs/ROADMAP.md` → *History*.

## 3. Product rules that are easy to get wrong

- **The day is an IST day.** Servers run in UTC. Use `istToday()`, `istDate(ts)`,
  `addDaysISO()` and `diffDaysISO()` from `src/lib/format.ts`; never use
  `new Date().toISOString().slice(0,10)` for "today" on the server. (Life Mastery runs on
  the client and uses local time.)
- **Carried** = still open and dated before today. It lives in the Vault. Scarlet is for this
  (and Blocked and delete); don't use it for anything else.
- **Reminders appear only in the Reminders card and the Inbox tab**, never on day cards. Yash asked
  for this explicitly.
- **Stage, not status.** Use `stageOf()`; On hold is stored as a waiting task (see `docs/PRODUCT.md`
  → *Stages*). Every change goes through a function in `ops.ts`, which also writes the log line.
- **Day cleared** = nothing dated on or before that day was left open at the end of it
  (tasks + reminders; today also counts follow-ups that are due). Days with nothing due
  count as cleared. **Streak** = consecutive cleared days; today only counts once it's
  cleared, so a day still in progress never breaks the streak.
- **Ad Hoc** isn't a database row. It's `task.project_id is null`. Anything created without
  a project lands there.
- **Repeating tasks don't sit in Done.** Finishing one records a run and moves `due_date` on
  (`runDone`). Done with `recur_every` kept = the series has ended.
- **Review = delivered.** A task in Review was handed over on `delivered_at`: it's never
  overdue or carried, and on-time / breach / TAT use the delivery date, not approval.
- **Financial year = April to March** (CA report). Use `fyStartOf` / `fyRange` / `fyLabel`
  from `src/lib/reporting-shared.ts`. A task's report type is `effectiveWorkType()` (explicit
  tag, else derived); don't re-derive it elsewhere.
- **"When asked" repeats** (`recur_every = 'asneeded'`): no schedule, `due_date = null` between runs.
  Never loop `stepRecurrence` on it (it returns its input).
- **Single user.** `person` rows are the team Yash tracks, not users. Only emails in
  `ALLOWED_EMAILS` can sign in.

## 4. Environment gotchas (learned the hard way)

- **Test before pushing when you can.** Worked on 26 Dec 2026: `npm install`, `next build`, then the
  app against a local copy: Postgres 16 with `schema.sql` + `migration-task-flags.sql`, PostgREST from
  its GitHub release, and a tiny proxy that answers `/auth/v1/user` and passes `/rest/v1` on.
- **Sandboxed sessions may have no npm registry access**, so `npm install` / `next build`
  can fail locally. Fall back to a syntax check of the files you changed:
  ```bash
  tsc --noEmit --jsx preserve --target es2020 --module esnext --moduleResolution bundler \
      --skipLibCheck --noResolve --isolatedModules --resolveJsonModule <files> \
    | grep -E "error TS1[0-9]{3}|error TS17"
  ```
  Then rely on the Vercel build (§2.2) as the real type-check. Always pass `--ignoreConfig`
  (without it TS5112 makes tsc skip the files silently). For a stricter local check of a
  client component, add `--strict --lib es2020,dom,dom.iterable` and a small `.d.ts` stub
  that declares `react` (useState / useEffect / useMemo / useRef) and the JSX namespace;
  ignore errors that come only from the stub.
- **A Vercel build can fail once for no code reason.** Build logs aren't readable from the
  sandbox (the deployment pages need Yash's login). If the changed files type-check cleanly,
  push one empty commit to retry before hunting for a bug; it went green that way on 13 Dec.
- **Next 15 / React 19:** `cookies()`, `headers()`, `params` and `searchParams` are promises, so
  `await` them, and `await createClient()` on the server (the browser one is not async).
  Never pass an `async` function to `startTransition`; call the action inside a
  `() => { … }` block. Form `action={async (fd) => …}` is fine.
- **Tailwind + CSS-variable colours:** colours like `accent`, `red` and `ink` are
  `var(--x)`, so opacity modifiers (`bg-red/40`) generate **nothing**. Use arbitrary values
  (`bg-[rgba(255,90,95,0.4)]`) instead.
- **Native `<select>` dropdowns** are styled in `globals.css` (dark options). Keep that rule,
  or Windows/Chrome shows white-on-white.
- **Auth redirects:** magic links only return to URLs on Supabase → Authentication → URL
  Configuration → Redirect URLs. Site URL is the production domain. If sign-in lands on
  `localhost:3000`, that list is the cause, not the code.
- **The repo moved** to `Yash-25412/Command-Center` (capital letters). Use that remote URL.

## 4b. Data agents can't write

You can't reach Yash's Supabase. When he asks to "add" data (KRA sheets, impact stories from
an email, backfills), write an idempotent SQL file in `supabase/seeds/`, test it on a local
Postgres loaded with `schema.sql` (Postgres 16 is usually installed in the sandbox: initdb,
stub `auth.role()`, load schema, run the seed twice), push it, and tell him exactly which
file to run and what to fix up afterwards. Map people by name (`lower(name) like 'aakar%'`,
`is_me` for Yash), projects by name, SPOCs by name; skip existing titles. See `DEPLOY.md` →
*Loading Yash's data* for what has been delivered so far.

## 5. How to add things (patterns to copy)

| You want to… | Copy this |
|---|---|
| Add something to a work screen | Work out the value in `vals()` / `sheetVals()` / `teamVals()`… (`CommandCenter.tsx`), draw it in `cc/views/*`. A new tab also needs a line in `PATHS` and an empty page under `(work)/`. |
| Add a change | A function in `src/lib/cc/ops.ts` returning table writes (with its `entry` line), called with `this.do(...)`. Nothing to revalidate. |
| Add a figure | A pure function in `src/lib/cc/model.ts`, from real history, never fake data. |
| Change Athlete mode | Plan content and day logic are in `src/components/athlete/questData.ts`, ported from the "Hybrid Athlete Quest" artifact (https://claude.ai/artifact/28mXaG5ZZtU1YcfvsTQssn); the UI is `HybridQuest.tsx`. Progress is one JSON row in `athlete_state` (`{ log, tests, food, custom }`: day ticks, shin and must-dos, boss tests, the Fuel food log in decimal servings, custom foods), so keep old keys readable. To sync an updated artifact: read it with the artifacts tool, pull the `<script>` out, diff it against the last version, port data with a script rather than retyping, and check parity by running the artifact's `mission` / `stepsFor` / `fTotals` and the compiled `questData.ts` side by side in node over every season day. Last synced 13 Dec 2026 (Fuel tab); the gram / fractional-serving logging and Broccoli in the food list are app-only additions, so keep them when re-syncing. It's separate from Life Mastery on purpose; don't merge them unless Yash asks. |
| Change Life Mastery | Everything is in `MasteryOS.tsx`. Programme content is JSON in `src/components/life/mastery/data/`. The physical programmes are authored in Yash's "Handstand, Flag & Marathon" artifact (https://claude.ai/artifact/ThjzgFfpghPgTkpzVdP4Fw): its `<script id="seed" type="application/json">` has the same schema as `physical.json`, so syncing means extracting it and replacing the file (keep it one line). Piano content (`piano.json`) comes from Yash's "Piano Mastery Curriculum" artifact (https://claude.ai/artifact/ASydZ2SmWyztKrofF8wRjH); its JSON export lacks the beginner layer (plain words / feel / sound / watch per theory idea and drill, glossary), which lives only in the page's HTML, and its sound examples are the `DEMOS` object in its script (mirrored in `data/piano-demos.json`). The store shape is persisted as one JSON row in `mastery_state`, so keep old keys readable. |

## 6. Related artifacts outside the repo

- **Design prototypes** (three directions, interactive): the Claude Design canvas
  "Command Center — Luxury Glass Prototypes":
  https://claude.ai/artifact/8v5gYQNKHj9RWYJfpabTWp. Board 03 "The Runway" is the chosen
  direction.
- **Runway design system** (this app's look, packaged for reuse in other projects):
  https://claude.ai/artifact/H2mFThoKykUyNLoQt8k9NN. When Yash says "use Runway" for a new
  project, that's this. If you change the app's tokens or core classes, tell him the system
  may need updating too.
- **Midnight Noir Glass design system:** the runner-up direction, saved as a Claude Design
  System for future projects: https://claude.ai/artifact/VbesHgvFvfJ186SYNxKW9J. When Yash says
  "use Noir" for a new project, that's this.

These are claude.ai artifacts, so they're visible only to Yash's account.
