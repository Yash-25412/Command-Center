# Deploying Command Center

Two things need to happen, in order: the database gets set up in Supabase, then the app gets
deployed to Vercel with the database's connection details.

## 1. Set up the database (Supabase)

You already have a Supabase project. In it:

1. Open the **SQL Editor** (left sidebar) → **New query**.
2. Open `supabase/schema.sql` from this project, copy its entire contents, paste into the
   query box, and click **Run**. This creates the tables.
3. New query again. Open `supabase/seed.sql`, copy its entire contents, paste in, and
   **Run**. This loads the demo data (four projects, five people, a realistic set of tasks).
4. Go to **Project Settings** → **API**. You'll need two values from this page in step 2 below:
   - **Project URL**
   - **anon public** key

## 2. Deploy the app (Vercel)

1. Push this project to a GitHub repository (if you're going through Claude, this may already
   be done for you).
2. In Vercel, **Add New... → Project**, and import that GitHub repository.
3. Before clicking Deploy, open **Environment Variables** and add:
   - `NEXT_PUBLIC_SUPABASE_URL` = the Project URL from step 1.4
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = the anon public key from step 1.4
   - `ALLOWED_EMAILS` = your email address (leave blank for now if you haven't decided; you
     can add it later and redeploy — see below)
4. Click **Deploy**.

## 3. Sign in

Once deployed, open the URL Vercel gives you, enter your email, and click the link Supabase
emails you. That's it — you're in.

## Locking sign-in to one address

If you left `ALLOWED_EMAILS` blank, anyone who has the app's URL and enters their email can
sign in (and see your data). Once you've decided which address this app is "you":

1. Vercel → your project → **Settings** → **Environment Variables**.
2. Set `ALLOWED_EMAILS` to that address (comma-separate more than one if needed).
3. **Deployments** tab → the latest deployment → **Redeploy**.

## Making changes later

Any time the app needs a change, the new code gets pushed to the same GitHub repository and
Vercel redeploys automatically. Database changes go through the Supabase SQL Editor the same
way as step 1.

## Upgrading to Runway (v2)

Runway adds dated reminders. Before (or right after) deploying this version:

1. Supabase → **SQL Editor** → **New query**.
2. Paste the contents of `supabase/migration-reminders.sql` and **Run**. It is safe to re-run.

Until that's run, the app still works — reminders just stay empty and adding one won't save.

What changed for navigation: Today / Inbox / Waiting fold into the **Cockpit** (`/today`),
Weekly Review / Journal / People are tabs on the **Dashboard** (`/dashboard`). The old URLs
redirect, so bookmarks keep working. Tasks without a project now show under **Ad Hoc**
(`/project/adhoc`). Day boundaries follow IST.

## Migrations: what an existing database needs

`schema.sql` creates everything for a fresh install. An older database should run these in
order. Each one is idempotent, so re-running is harmless:

1. `supabase/migration-task-flags.sql`: follow-up / update flags on tasks
2. `supabase/migration-multi-assignee.sql`: `task_assignee` (several people per task)
3. `supabase/migration-mastery-os.sql`: `mastery_state` (Life Mastery storage)
4. `supabase/migration-reminders.sql`: `reminder` (Cockpit reminders)
5. `supabase/migration-recurring.sql`: recurring tasks (`recurring` status, `recur_every`, `task_occurrence`)
6. `supabase/migration-review.sql`: Review = delivered (`task.delivered_at`, `review_with`)
7. `supabase/migration-athlete.sql`: `athlete_state` (Athlete mode progress)
8. `supabase/migration-reporting.sql`: CA report (`spoc`, `person_spoc`, `person.scope`, task
   `work_type` / `spoc_id` / `effort_mode` / `hours_saved`, project `origin` / `spoc_id`,
   `impact_story`, quarterly / half-yearly / annual cadences)
9. `supabase/migration-task-spocs.sql`: `task_spoc` (several SPOCs per task)
10. `supabase/migration-impact-people.sql`: `impact_story_person` (CA team credited on a story)
11. `supabase/migration-asneeded.sql`: "As needed" recurrence

**Order matters for the `recur_every` check constraint:** each later file rewrites it with
more values (5 → 8 → 11), so run them in this order, or re-run 11 last.

`migration-life-mode.sql` is optional; its tables aren't used by the current app.

## Loading Yash's data (one-off seeds)

Agents can't write to the production database, so data Yash asks to be "added" (team KRA
sheets, impact stories from emails, fills) is written as SQL in `supabase/seeds/`, tested
against `schema.sql` on a local Postgres, and Yash pastes it into the SQL Editor. Seeds
are idempotent (skip existing titles) and are **not** part of `schema.sql`. Already
delivered (Dec 2026; Yash runs them himself, so confirm with him before assuming they ran):

- `impact-2026-12-ops-metrics-inhouse.sql`: Operational Metrics in-house story (Aakar, Yash)
- `kra-2026-12-aakar.sql`: Aakar's deliverables, ad-hoc work, 8 impact stories, team SPOCs
- `kra-2026-12-prachi-jyoti-suyash.sql`: the same for Prachi, Jyoti and Suyash
- `kra-2026-12-jyoti-story-fill.sql`: fills blank fields of Jyoti's 3 stories

## Sign-in redirect URLs (Supabase → Authentication → URL Configuration)

- **Site URL:** `https://command-center-one-lime.vercel.app` (the bare domain, no path).
- **Redirect URLs:** `https://command-center-one-lime.vercel.app/**`, plus
  `https://*-yash-6276.vercel.app/**` if you ever use Vercel preview links.

If a sign-in email sends you to `localhost:3000`, the URL you came from isn't on this list.
Sign-in links work once and expire after about an hour.
