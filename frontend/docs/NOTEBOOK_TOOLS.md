# Planner, notes and trip budget

**Planner** (`/planner`) shows one week on two facing pages. Each day holds a task list. The right-hand page also has goals for the week and a notes corner. Changes save automatically a moment after you stop typing. **Bring over last week’s unfinished tasks** copies anything left unticked last week onto Monday. Tasks you already have are not copied twice.

**Notes** (`/notes`) is a board of index cards, sticky slips and ticket stubs. Each note has a colour and tags, and can be pinned. Pinned notes come first, then the most recently changed. Search looks through titles, text and tags.

**Budget** is a tab on every trip. Set a budget and a three-letter currency code, then log expenses with a kind and a date. The ledger shows what is spent, what is left (or how far over), a split by kind, and the total of costs already entered on itinerary stops. Totals are added in whole cents.

## Database

Apply `supabase/migrations/20261219000001_planner_notes_expenses.sql` to the hosted project before deploying. It only adds things. It creates `planner_weeks`, `notebook_notes` and `trip_expenses`. Each table is owner-only, gated by the same active-account, MFA and recovery-session rules as the other private tables. An expense can only be filed under a trip its author owns. `planner_notes_schema_version()` returns `2026-12-19.1` once it is applied. The trip budget uses the existing `trips.budget` and `trips.currency` columns.

## Checks

```sh
npm test
npm run test:database
npm run test:e2e -- --config playwright.notebook.config.ts
```
