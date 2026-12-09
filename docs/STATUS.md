# Status

The MVP is built to `docs/changes/mvp/plan.md` (phases 1 to 9). All automated tests pass. What is left is the product owner's own pass through the app (success criterion 8).

Dark mode is built to `docs/changes/dark-mode/plan.md` (phases 1 to 6). All automated tests pass. What is left is the product owner's own pass through the app in both modes.

## Prerequisites

- [Node.js](https://nodejs.org) 20 or newer
- [uv](https://docs.astral.sh/uv/) (it installs the right Python, 3.12, by itself)
- [gitleaks](https://github.com/gitleaks/gitleaks#installing), for `npm run check` and `npm run check:quick` (they scan the repo for secrets)

## Run it

```
npm install
uv sync
npm run dev
```

Open http://localhost:5173. The backend listens on port 8731 (not 8000, which Windows often reserves). To change it, edit the port in the `dev` script in `package.json` and the default in `frontend/vite.config.ts`. The first start creates `data/accountable.db` and fills it with sample data (25 organizations, 120 contacts, 40 deals and about 490 activities). Later starts keep whatever is in the database.

The app needs no internet: fonts are bundled and nothing is requested from other hosts.

## Seed and reset

- `npm run seed` replaces everything with the sample data.
- `npm run seed:empty` empties the database, for an empty start.
- Both are safe to run while the app is running. Add `-- --scale 10` to `npm run seed` for ten times the data.
- To use another database file, set `ACCOUNTABLE_DB` to its path.

## Test

```
npm run check         # everything below plus the checks, before calling work done
npm run check:quick   # the same without the end-to-end tests
npm run format        # fixes the formatting (Prettier, ruff format)
npm test              # subagent scripts, backend, frontend, then end-to-end
npm run test:backend  # pytest: rules, validation, deletes, timelines, dashboard, seed
npm run test:frontend # Vitest: formatting, totals, sorting, filtering, drag logic, contrast
npm run test:e2e      # Playwright, in Chrome
```

End-to-end tests start the app themselves on ports 8765 and 5765 with their own database (`data/e2e.db`), so they never touch your data. If Chrome is not installed, run `npx playwright install chromium` and set `E2E_CHANNEL=chromium`. Screenshots of every screen are written to `e2e/screenshots/` for review. `e2e/10-mockup.spec.ts` renders mockup A and the running app at the same width (`compare-*.png`) for a side-by-side check.

Last run (in a Linux cloud workspace, not on the product owner's computer): 59 pytest, 165 Vitest, 50 Playwright, all passing.

## What is done

- Organizations, contacts and deals: add, edit, delete (with a message about what the delete affects), search, sort, and detail pages with timelines.
- Pipeline board: drag a card to another stage or position (the keyboard works too), with totals updating at once and a card put back if the server refuses the move.
- Activities (note, call, email) with follow-up dates and done marks, on contacts and deals.
- Dashboard: open value, expected revenue, won this month, funnel, follow-ups (overdue and next 7 days) and recent activity.
- Pipeline search: typing in "Search deals" shows only matching cards (as in mockup A). Totals still cover the whole board, and cards can't be moved until the search is cleared.
- Late deals are flagged on the board and in the deals table.
- Dark mode: a switch at the bottom of the sidebar changes every screen between light and dark. Light is the default, the choice is kept in the browser, and the app does not follow the computer's own setting. Every color lives in `frontend/src/styles/tokens.css`, and a test fails if one is written anywhere else.
- Empty, loading and error states; visible focus rings; text contrast checked in a test; every screen opens in under a second, also with ten times the data.
- Long tables draw the first 200 rows and offer "Show more". Search and sort still cover every record.

## Decisions on points the spec left open

- **Funnel is cumulative**: a deal counts in every stage it has reached or passed. Lost deals are left out.
- **Won figures use the close date**, which is set to today when a deal moves to Won or Lost.
- **Stage changes are logged** as activities. They cannot be edited, marked done or deleted by hand.
- **Moving a deal to Won makes its main contact a customer.**
- **Deleting**: an organization's contacts and deals stay (without an organization); a contact's activities go with it and its deals lose the contact; a deal's activities go with it.
- **Raspberry text and fills that carry white text use `#C72554`**, not the brand `#EF476F`, because the brand color is too light for small text on white and gives white text only 3.6:1. The brand color is used only for the border of a field with an error. Two other text shades were darkened a little for the same reason (`#02705A` green, `#A63F23` coral).

## Known differences from mockup A

- The mockup's greeting names the user ("Good morning, Fabian"); the app has no user name, so it says "Good morning", "Good afternoon" or "Good evening".
- The mockup's "Sample data" label in the sidebar is left out, since the app can also hold the user's own records.
- Headline labels follow the spec ("Revenue won this month"), not the mockup's shorter wording.
- The funnel shows deal counts next to each stage, and lists show more rows than the mockup's 11 deals, because the sample data has 40.

## Not covered, and open

- A restart keeping the data is tested in pytest only, not in the browser.
- Placeholder text in light mode (`#757575` on the field color) is 3.99:1, just under AA. It was like that before dark mode and light mode was left unchanged on purpose; dark mode's placeholder text passes and is tested.
- The one-command check on Windows (`npm test`) has not been run on Windows; the end-to-end tests ran on Linux.
- Success criterion 8, the product owner's own pass through the app, is still to do.

## Ideas for later

- None at the moment.
