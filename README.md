# Command Center

Yash's personal workload and project command center: one private web app for running work
(projects, tasks, follow-ups, a small team) plus a **Life** side for personal skill practice
(Life Mastery: piano, handstand, dragon flag, marathon) and an **Athlete** side (Hybrid Athlete
Quest, a dated training season).

It's designed as a daily habit: open it in the morning, clear what's due, and keep the
"day cleared" streak alive. The visual direction is **Runway**: obsidian frosted glass, a
pearl accent, scarlet reserved for overdue (carried) items, and days laid out left to right.

- **Live:** https://command-center-one-lime.vercel.app (pushes to `main` deploy automatically)
- **Stack:** Next.js 14 (App Router, server actions) · React 18 · TypeScript · Tailwind 3 ·
  Supabase (Postgres + email-link auth) · Vercel

> **AI agents starting a new session:** read [`CLAUDE.md`](CLAUDE.md) first. It's the
> top-down briefing: how the repo is laid out, the rules for working in it, and the gotchas
> that have already cost time.

## The app in one screen

| Area | Route | What it's for |
|---|---|---|
| **Cockpit** | `/today` | The daily view, as a deck of cards you swipe left to right: **the Vault** (carried over), **Today**, the next five working days, then Later. Below: Reminders, Inbox and Waiting on. Two floating bars: tabs at the top, today's count and quick add at the bottom. |
| **Tasks** | `/tasks` | A list on the left (Today, Week or By status, with one find box) and the picked task on the right: **Before**, **What happened**, **After**. |
| **Inbox** | `/inbox` | The same reminders and notes, with more room. |
| **Projects** | `/projects` | A card per project, its milestones, then open tasks, what it has changed, latest updates and decisions. **Ad hoc** holds tasks without a project. |
| **Team** | `/team` | A card per person: open, on time, days each, share of time waiting. Then what they're on, where the days go, and what changed because of them. |
| **Report** | `/report` | **Month** is the CA report (six sections, Brief or Detailed, Excel / Word / PDF, tag many at once), **Week** the review, **Log** every update by day. |
| **Setup** | `/setup` | Team, consumers (SPOCs), projects and milestones, sign out. |
| **Athlete · Hybrid Athlete Quest** | `/athlete` | The 2026–27 training season (race block to the 24 Jan 2027 half marathon, then foundation, power and lean-mass blocks). Seven tabs: Today's mission with ticks, XP, levels, trophies, a shin check and daily must-dos; Protocols; Season map; Why it works; Guardrails; Fuel (food log against a daily target); Boss tests. |
| **Life · Mastery** | `/mastery` | Four phased skill programmes with phase gates, session logging, a body-status check, a weekly schedule and one compact practice tool per skill. |
| **Capture** | `⌘K` / `Ctrl+K` anywhere | Add a task (one typed line, or more options), a dated reminder, or an inbox note. |

Old routes (`/work`, `/dashboard`, `/task/[id]`, `/project/[id]`, `/waiting`, `/review`, `/journal`, `/people`) redirect to their new homes.

## Run it locally

```bash
cp .env.example .env.local   # fill in the three values
npm install
npm run dev                  # http://localhost:3000
```

The database schema and migrations are in `supabase/`. **[`DEPLOY.md`](DEPLOY.md)** explains how
to set up Supabase and Vercel from scratch, and which migrations an existing database still needs.

## Documentation

| File | Read it for |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | Start here if you're an AI agent (or a new contributor): rules, workflow, gotchas. |
| [`docs/PRODUCT.md`](docs/PRODUCT.md) | What the app does and why: every concept (carried items, reminders vs tasks, day-cleared streak, Ad Hoc, flags, health) and the decisions behind them. |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Code map: routes, data model, server actions, the cockpit/metrics engine, auth. |
| [`docs/DESIGN.md`](docs/DESIGN.md) | The Runway design system: tokens, CSS classes, patterns, do/don't. Also where the Noir alternative lives. |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | History of what was built, what's next, and known loose ends. |
| [`DEPLOY.md`](DEPLOY.md) | Supabase + Vercel setup, migrations, auth redirect URLs. |
