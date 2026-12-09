# Plan: the Accountable MVP

How we build what `docs/spec.md` describes for `docs/intent.md`. Requirement numbers (R1 to R13) and concern numbers refer to the spec. The plan assumes the spec's proposed answers to its concerns; if any is changed, the phase noted beside it is the one to revisit. No code has been written yet.

## Files that change

The repo has only docs and course material today, so almost everything below is new.

**Root**
- `package.json`: npm workspaces (`frontend`), scripts `dev`, `test`, `seed`, `seed:empty`; `concurrently` and `@playwright/test` as dev dependencies.
- `pyproject.toml`, `uv.lock`: FastAPI, uvicorn, SQLAlchemy, pytest, httpx.
- `.gitignore`: `data/`, `node_modules/`, `.venv/`, Playwright reports.
- `docs/STATUS.md`: how to run, seed and test; progress (AGENTS.md requires it after each piece of work; concern 11).
- Not touched: `README.md`, `docs/spec.md`, `docs/TECH_STACK.md`. `docs/intent.md` was refined while writing the spec (delete rules, volumes, sample-data dates, success criterion 9).

**Backend (`backend/`)**
- `app/main.py`: FastAPI app, `/api` router, creates tables and seeds a new database on first start (R1).
- `app/db.py`: engine, SQLAlchemy Core table definitions, indexes, database path (`data/accountable.db`, overridable by an env var so tests use their own).
- `app/schemas.py`: Pydantic input and output models (organization required on create and update for contacts and deals).
- `app/rules.py`: stage probabilities, stage-change rules (R7), Late rule, delete effects (R3).
- `app/routes/{organizations,contacts,deals,activities,dashboard}.py`: CRUD, `delete-impact`, `timeline`, `deals/{id}/move`, `PATCH activities/{id}`, `GET /api/dashboard`.
- `app/seed.py`: relative-date sample data (R11) and the `seed` and `seed:empty` entry points (concern 9).
- `tests/`: pytest files listed under Proof.

**Frontend (`frontend/`)**
- `package.json`, `vite.config.ts` (proxy `/api`), `tsconfig.json`, `index.html`.
- `src/main.tsx`, `src/App.tsx` (router and layout with sidebar), `src/styles/` (brand tokens, bundled fonts from `@fontsource/*`, concern 2).
- `src/api/`: typed client and TanStack Query hooks.
- `src/lib/`: `format.ts` (money, dates, R12), `late.ts`, `stages.ts` (stage names, colors, text shades from concerns 3 and 4), `pipelineTotals.ts`.
- `src/components/`: `DataTable`, `SidePanel`, `ConfirmDelete`, `StageBadge`, `LateBadge`, `Timeline`, `ActivityForm`, `EmptyState`.
- `src/pages/`: `Dashboard`, `Organizations`, `Contacts`, `Deals`, `Pipeline`, and the three record pages (R5).
- `src/**/*.test.ts(x)`: Vitest files.

**End to end (`e2e/`)**
- `playwright.config.ts`: starts the app itself with a separate test database, uses installed Chrome.
- `fixtures.ts`: reset-to-sample-data before each test, console-error collector.
- One spec per success criterion (see Proof).

## Order of work

Each phase ends with its tests passing and `docs/STATUS.md` updated. Phases 2 to 4 are backend-only so the rules are right before any UI depends on them.

**Phase 1: Skeleton and tooling.** Root `package.json`, uv project, empty FastAPI app with a health route, Vite React app, `npm run dev` starting both, `npm test` wired to pytest, Vitest and Playwright (each with one trivial test), `.gitignore`. Check on Windows (this machine) that one command starts everything. Read the brand skill and mockup A (`docs/mockups/`) and turn the brand into CSS tokens, with the offline fonts.

**Phase 2: Data layer and sample data.** Tables and indexes, the app creating the database if missing, `seed.py` with relative dates (about 25 organizations, 120 contacts, 40 deals, ~500 activities, late deals and overdue follow-ups guaranteed), `seed` and `seed:empty`, auto-seed on a new database.

**Phase 3: CRUD, delete effects, timelines.** Endpoints for the four records, validation (required fields, a contact's or deal's organization required, a deal's contact must belong to its organization, concern 7), `delete-impact` and delete behavior (R3), timelines for organizations, contacts and deals (concern 6, newest first).

**Phase 4: Stage rules, move, activities, dashboard.** `rules.py` and `POST /deals/{id}/move` (stage probability, `stage_change` activity, Won date and contact status, Lost date, manual probability kept until the stage changes, column reordering in one transaction); follow-up `done` patch; `GET /api/dashboard` with the 12-month series, funnel, headline figures, follow-ups and recent activity (concern 10).

**Phase 5: Frontend foundation and tables.** Layout and sidebar, API hooks, shared `DataTable` (search, sort, Add, Edit, Delete), side-panel forms with inline validation, `ConfirmDelete` with counts, Organizations, Contacts (status filter with counts, R4) and Deals tables, Late badge.

**Phase 6: Record pages.** The three record pages with linked records, timeline and the Log activity form (add, edit, delete, follow-up date, R9).

**Phase 7: Pipeline.** Board with dnd-kit (pointer and keyboard), optimistic update with rollback on error, column and board totals computed from the same data so they change instantly, add-in-column, Late badge on cards.

**Phase 8: Dashboard.** Headline cards, line chart, bar chart, funnel, follow-ups with Done checkbox, recent activity; the serif greeting line. Invalidate dashboard queries after any deal, activity or follow-up change.

**Phase 9: Polish and end-to-end.** Empty states, loading and error states, focus rings and contrast check, keyboard pass over every action, performance check (each screen under a second; also with the seed multiplied by ten). Write the Playwright specs, then walk every screen in a real browser by eye and fix what looks wrong, with the console clean. Final `docs/STATUS.md` with run, seed, empty-start and test instructions, and the prerequisites (Node.js, uv). Then hand over to the product owner for the end-to-end pass in success criterion 8.

## Risks

1. **One command on Mac, Linux and Windows (R1).** Starting uv and Vite together, and path and quoting differences, often break on Windows. *Mitigation:* test `npm run dev`, `npm test` and `npm run seed` on Windows in phase 1 and keep scripts in plain npm and uv, with no shell syntax.
2. **Drag and drop (R6).** Within-column ordering, drops in empty columns, a card dropped "anywhere" in a column, and keyboard dragging are the easiest place for subtle bugs; a refresh after a drop must show the same order. *Mitigation:* store a dense integer `position` per stage and let the backend renumber the column in the move transaction; test the ordering rule in pytest before building the board; update the UI optimistically and roll back on failure.
3. **Totals out of step with the cards (R6, R10).** Board, column and dashboard figures could disagree. *Mitigation:* a single `pipelineTotals` function on the frontend with unit tests; the dashboard computes on the server with the same definition (open = not Won or Lost; expected = value × probability).
4. **Ambiguous definitions in the spec.** The funnel ("value that has reached each stage") could mean cumulative or current stage; "this month" for won figures could use close date or the move date; Lost deals' place in the funnel is unstated. *Mitigation:* decide in phase 4 and write it into the dashboard tests and `STATUS.md`: funnel is cumulative (a deal counts at every stage up to its current one, and Won counts at the end), won figures use the close date, Lost deals are left out because the data does not record how far they got. Ask the product owner if this should differ.
5. **Colors and contrast (concerns 3 and 4).** Six stage colors, bright fills and dark text shades are an interpretation of the brand, and Sea Green/Marigold fail contrast as text. *Mitigation:* tokens defined once in `stages.ts` and CSS; a contrast check on every text and background pair in phase 9; Raspberry only for alerts.
6. **Sample data dates.** Dates must be relative to the day created, with late deals, overdue and due-soon follow-ups guaranteed, and E2E tests must not become flaky near month ends. *Mitigation:* the seed takes a "today" argument used by tests; assertions compare against computed values, not fixed dates.
7. **Data safety.** `npm run seed` deletes the salesperson's data; tests must never touch it. *Mitigation:* the database path comes from an env var, the tests use a separate file, and `seed` is documented as a reset; the app seeds only when the database is new.
8. **Speed at ten times the data (R13).** Fetching all lists and searching in the browser is fine to a few thousand rows but timelines and the dashboard could be slow. *Mitigation:* foreign-key indexes, one request per list, charts computed on the server, and a timed check with ten times the seed in phase 9.
9. **Stage-change activities (concern 5).** A fourth activity type must not be pickable, editable or given a follow-up, yet must appear in timelines and recent activity and be deleted with its deal. *Mitigation:* enforce it in the API and cover it with tests.
10. **Passing tests is not enough (success criterion 8).** Visual quality and feel can only be judged by eye. *Mitigation:* phase 9 reserves time for a manual walk-through in Chrome against the mockup and brand, then the product owner's pass.

## Proof

All of it runs with `npm test`, which fails if any test fails. Backend and end-to-end tests use their own database.

### Unit tests: backend (pytest)

- **Stage rules (R7):** moving to each stage sets its usual probability (5, 15, 35, 70, 100, 0); a `stage_change` activity "Moved from X to Y" is created; moving to Won sets the close date to today and makes the main contact a customer, leaving an existing customer unchanged; moving to Lost sets the close date to today; moving out of Won or Lost keeps the date and does not change the contact's status; a probability set by hand survives edits that don't change the stage and is replaced on the next stage change; a deal without a contact moves to Won without error.
- **Move and order:** dropping in the middle, at the top and bottom, and into an empty column gives the expected positions with no gaps or duplicates; moving within a column changes only the order; the order persists across requests.
- **Validation (R2, R3):** required fields rejected with clear errors; contact and deal need an organization on create and on update; a deal's contact must belong to its organization; changing the organization clears the contact; a contact or deal with no organization can't be saved until given one; `stage_change` activities can't be created, edited or given a follow-up through the API.
- **Delete effects (R3):** deleting an organization keeps its contacts and deals with a null organization; deleting a contact deletes its activities and keeps its deals with no main contact; deleting a deal deletes its activities including stage changes; `delete-impact` counts match what is actually removed or detached.
- **Timelines (concern 6):** a contact's timeline includes its own activities and those on deals where they are the main contact; an organization's includes all of its contacts' and deals' activities; newest first; stage changes included.
- **Dashboard (R10):** headline figures, 12-month series (empty months present as zero), funnel and follow-ups checked against a small hand-built data set; expected revenue uses each deal's own probability and only open deals; marking a deal won or a follow-up done changes the figures; overdue vs due in the next 7 days vs later.
- **Sample data (R11):** counts and variety (every status, every stage, late deals 4 to 5, overdue and upcoming follow-ups) and all dates relative to a given "today"; `seed:empty` leaves empty tables; the app seeds a new database only.

### Unit tests: frontend (Vitest)

- Money and date formatting (`$12,500`, `Dec 5, 2026`, no stray cents); the Late rule (close date before today, not Won or Lost, on-the-day not late).
- Table search (name; email for contacts; organization name for contacts and deals; case-insensitive) and click-to-sort on text, number and date columns, both directions.
- `pipelineTotals`: open-only totals for value and expected revenue per column and for the board, updated after a card moves between columns and within one.
- Contacts status counts for the filter; stage color and text-shade lookup.

### End to end (Playwright, Chrome, `e2e/`)

Each test starts from the sample data, collects console errors and fails if there are any. One spec per success criterion in `docs/intent.md`:

1. **Start-up:** the app opens on the Dashboard; every section shows sample data.
2. **Tables:** for organizations, contacts and deals, add, search, sort, edit and delete; the change is there after a reload and after restarting the app; the delete dialog states the linked records affected; `seed` brings the sample data back; `seed:empty` gives empty screens with working Add.
3. **Filter and links:** contact status filter with counts; each record page shows and links to its related records.
4. **Pipeline:** drag a card to another column (stage and probability change in the Deals list); drag within a column and to the middle of a column and reload (order kept); column and board totals change immediately; add a deal from a column's "+" at that stage; late deals show the badge on card and table; the same moves by keyboard.
5. **Activities:** log a note, call and email with and without a follow-up on a contact and on a deal; they appear newest first in the contact's, deal's and organization's timelines; edit and delete work; a stage change adds its entry; follow-ups show as upcoming or overdue on the Dashboard until marked done.
6. **Dashboard figures:** values match the data, checked through the API; marking a deal Won raises revenue won and deals won; adding a follow-up shows it.
7. **Look:** screenshots of every screen taken for the manual review; a check for the brand fonts and no failed font requests with the network offline.
8. **Real-browser pass:** the agent walks every section and action by eye with the console open, then the product owner repeats it. Needed on top of the automated tests.
9. **Problem solved:** from the Dashboard and from an organization, contact and deal page, answer "who do we deal with, what's in the pipeline, what happened last, what's next" without leaving the app.

### Cross-cutting checks (phase 9)

- Each screen opens in under a second with the sample data, and stays usable with ten times as much (timed with Playwright).
- Every action is reachable by keyboard with a visible focus ring; text contrast meets WCAG AA for every text and background pair in the brand tokens.
- A fresh clone follows `docs/STATUS.md` to a running app with one command on Windows, and no internet is needed once dependencies are installed.
