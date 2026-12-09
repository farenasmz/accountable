# Plan: dark mode

How we build what `docs/spec.md` (R12, R14 and the Dark mode design section) describes for `docs/changes/dark-mode/intent.md`. The spec already describes the finished product, so it only changes if a color value turns out wrong when seen on screen (Risk 8). No code has been written yet.

## Files that change

The frontend only. No backend, API, database, `package.json`, lockfile or Playwright config change, and no new dependency.

**Colors (one place, as tokens)**
- `frontend/src/styles/tokens.css`: gains every color the app uses that is not there yet (text, panel and overlay surfaces, hover and skeleton fills, shadows and scrims, badge tints and inks, stage tints and inks, chart colors), with one token per job (text, error text, danger fill, inverse fill and text, text on the primary button), then a dark block that replaces the light values when the page is in dark mode (`:root[data-theme="dark"]`) and sets `color-scheme` for each mode so native inputs, selects, date pickers and scrollbars follow.
- `frontend/src/styles/app.css`: about 50 hard-coded colors (`#fff`, `#fde3ea`, `rgba(7, 59, 76, …)` shadows and scrims, the skeleton gradient, the drag-card styles) become `var(--…)` (phase 1). Then each use of `--midnight` and `--raspberry-ink` moves to the token for its job: text, primary-button text, inverse fill and text, error text, danger fill (phase 2). Nothing else in it changes.
- `frontend/src/lib/stages.ts`: stops holding hex colors; keeps key, label, probability and open, and gives the names of the stage tokens (`--stage-<key>`, `-ink`, `-tint`).
- `frontend/src/components/Badges.tsx`: stage and status badges use tokens (the status colors move to tokens too).
- `frontend/src/components/Icons.tsx`: the sort-arrow gray becomes a token; new sun and moon icons for the toggle.
- `frontend/src/pages/Dashboard.tsx`: chart axis text, gridlines, line, bar, area fill, cursor and tooltip read tokens. The funnel bars already take the stage color.
- `frontend/src/pages/Pipeline.tsx`: only if a stage color is still set another way than through the stage token.

**Mode and toggle**
- `frontend/src/lib/theme.ts` (new): reads and saves the choice (`"light"` or `"dark"`) through a storage object it is given, treats anything else or a storage that throws as light, and sets the mode marker on the page. Plain functions, so Vitest can test them in its node environment.
- `frontend/src/components/ThemeToggle.tsx` (new): a button at the bottom of the sidebar. Its label names the mode it switches to ("Switch to dark mode"), and it reports which mode is on.
- `frontend/src/App.tsx`: puts the toggle at the bottom of the sidebar, after the five sections.
- `frontend/index.html`: a few lines in `<head>` that set the saved mode before the first paint, so the wrong mode never shows while the page loads.
- `frontend/src/main.tsx`: no change expected.

**Tests**
- `frontend/src/lib/theme.test.ts` (new): the saved choice is restored; unsaved, unknown and failing storage fall back to light.
- `frontend/src/lib/colors.test.ts` (new): no color literal in `app.css`, in any `.tsx` file or in `stages.ts`, so colors can only live in `tokens.css`.
- `frontend/src/lib/contrast.test.ts`: reads the light and the dark values separately and checks the same pairs in both, plus the dark-only pairs.
- `frontend/src/lib/stages.test.ts`: adjusted to the new `stages.ts` shape.
- `e2e/11-dark-mode.spec.ts` (new): the toggle on every page, the choice kept after a reload, no flash of the wrong mode, console clean.
- `e2e/07-look.spec.ts`: also takes a dark screenshot of each screen for the eye pass.

**Docs**
- `docs/STATUS.md`: a line after each phase, and the final run and test instructions at the end (AGENTS.md requires it when a piece of work is finished).
- `docs/spec.md`: only if Risk 8 happens.
- Not touched: `README.md`, `docs/TECH_STACK.md`, the earlier change folders.

## Order of work

Each phase ends with `npm run check:quick` passing and a line about it in `docs/STATUS.md` (AGENTS.md asks for this when a piece of work is finished), and is small enough for one session. Phases 1 to 3 are a refactor that must leave light mode looking exactly as it does today; the dark colors only arrive in phase 4.

**Phase 1 (done): Baseline, and the CSS colors become tokens.** Before changing anything, run the app on the sample data with a fixed date (`ACCOUNTABLE_TODAY`) and save a screenshot of every screen, record page, the add-deal panel and the delete dialog (the same set `07-look` takes) to a folder outside the repo. Then add the missing tokens to `tokens.css` with exactly the current values and switch `app.css` to them. Take the screenshots again and compare them pixel by pixel with the baseline; there must be no difference. Done: all ten screenshots match the baseline exactly, and with the tokens put back in, the new `app.css` is identical to the old one, so the states the screenshots don't show (hover, toast, loading, drag) are unchanged too. No new test file belongs to this phase; the colors-only-in-tokens test arrives in phase 3.

**Phase 2 (done): Split the tokens that have two jobs.** Today `--midnight` is both the text color (body, buttons, headings) and a fill (pressed filter chip, toast), and `--raspberry-ink` is both the text color for errors and overdue items and the fill of the Delete button, the Late badge and the error toast. Overriding either for dark mode would break the other use, so before any dark value exists, give each job its own token with today's value: a text token (`--text`) for Midnight text and `--on-primary` for the Midnight text on the Sea Green button; `--inverse-fill` and `--inverse-text` for the pressed chip and the toast; `--error-text` and `--danger-fill` for the two Raspberry jobs. Do the same for any other token that `app.css` uses both as a color and as a background. Switch `app.css` to them, then compare screenshots with the baseline; light mode must not change. Done: `--text`, `--on-primary`, `--inverse-fill`, `--inverse-text`, `--error-text` and `--danger-fill` now exist with today's values, and `--midnight` and `--raspberry-ink` are no longer used by `app.css`. Screenshots match the baseline.

**Phase 3 (done): Colors in the TypeScript become tokens.** Move the hex values out of `stages.ts`, `Badges.tsx`, `Icons.tsx` and `Dashboard.tsx` into `tokens.css` (same values), and make the chart attributes, tooltip and cursor read them. Update `stages.test.ts` and make `contrast.test.ts` read the stage inks and tints from the tokens. Add `colors.test.ts`. Compare screenshots with the baseline again, including the Dashboard charts and the Pipeline board. Done: stage, status, sort-arrow and chart colors are tokens; the `stages.ts` colors are token references; `colors.test.ts` fails on any color literal outside `tokens.css`. Screenshots match the baseline.

**Phase 4 (done): The mode and the toggle, with the dark values.** Add the dark block and `color-scheme` to `tokens.css` with the values in the spec's Dark mode section. Write `theme.ts` and its tests, `ThemeToggle.tsx`, its place at the bottom of the sidebar and the early script in `index.html`. Split the contrast test into light and dark and make it pass. At the end the toggle works and saves its choice; some screens may still need fixing. Done: the dark block, `color-scheme`, `theme.ts`, the toggle, the early script and the contrast tests for both modes. Light mode differs from the baseline only by the toggle.

**Phase 5 (done): The dark pass over every screen.** Go through the Dashboard (cards, both charts, funnel, follow-ups, recent activity), the three tables and their search and filter, the three record pages with their timelines, the Pipeline (columns, cards, Late badge, a card being dragged), the side-panel forms with their errors, the delete dialog, toasts, and the empty, loading and error states. Fix what looks wrong by changing tokens, not by adding overrides in components. Keep the dark screenshots in `07-look`. Confirm against the spec's colors and change the spec only if a value had to move (Risk 8). Done: every screen and dialog was looked at in dark. Three values moved from the spec: soft fills are `#133A48`, and side panels and dialogs have their own surface `#0A2A35`, because the dialog and its Cancel button could not be told apart from the dimmed page; and placeholder text got its own token. The spec was changed to match.

**Phase 6 (done): End to end, docs and hand-over.** Write `e2e/11-dark-mode.spec.ts`. Run `npm run check` in full. Finish `docs/STATUS.md`. Hand the dark screenshots and the running app to the product owner for the eye pass on both modes. Done, except the product owner's own pass in both modes.

## Risks

1. **Light mode changes by accident.** Phases 1 to 3 touch most of the styling. The baseline screenshots taken before any change, compared after each phase, catch this; the dark colors are added only afterwards.
2. **Colors set outside `app.css`.** Stage, status, icon and chart colors are in TypeScript, and some are inline styles or SVG attributes. `colors.test.ts` fails if any literal is left, so none can hide.
3. **Charts may not take tokens.** Recharts sets some colors through SVG attributes and its tooltip through inline styles. `var(--…)` is expected to work in Chrome there, but if an attribute ignores it, set the color through the component's `style` or `contentStyle` property or a CSS class instead. Check this first in phase 3, on the light screenshots.
4. **Flash of the wrong mode.** If the mode is applied only after React starts, a dark-mode user would see a light page first. The script in `index.html` applies it before the first paint. The end-to-end test checks the mode marker as soon as the page's HTML is parsed.
5. **Native controls stay light.** Inputs, selects, date pickers, scrollbars and autofill ignore our colors unless `color-scheme` is set for each mode. Set in phase 4, checked in the forms during phase 5.
6. **The contrast test reads the first value it finds.** It finds a token by name in `tokens.css`; with two blocks it would only ever read the light one and pass for the wrong reason. Phase 4 changes it to read each block on its own, and it must fail when a dark value is made too dim (check by making one temporarily too dim).
7. **Storage can fail.** A browser may block local storage or hold an unknown value. `theme.ts` falls back to light in both cases without an error, and it has tests for them.
8. **The spec's dark values were chosen on paper.** Contrast was calculated, but the look was not judged. If a value changes in phase 5, `docs/spec.md` changes with it in the same phase so the two never disagree.
9. **Non-text contrast.** Stage dots, bars and funnel fills are graphics, not text, but they still need to be clear against black and `#04232E` (3:1). Checked in phase 5 by the numbers for the stage colors, and by eye.
10. **Coverage.** `src/lib` must stay at 80% coverage. `theme.ts` is new and in `src/lib`, so it needs its tests in phase 4, not after.
11. **Sidebar layout.** The toggle needs the sidebar to put it at the bottom whatever the window height, without moving the five sections. Checked at the 1440×900 test size and with a short window.
12. **A token used both as text and as a fill.** Lightening a text color for dark surfaces would also lighten any fill that uses the same token, and the white or Midnight text on that fill would lose contrast (white on the lightened Raspberry is 2.47:1). Phase 2 gives each job its own token before any dark value is added, and the contrast test checks every fill with its own text in both modes.
13. **The earlier answers about following the computer.** They were replaced by the intent; nothing in the plan reads the device setting.

## Proof

Each success criterion in `intent.md`, and the tests behind it. `npm run check` runs all of them.

**Criterion 1: `npm run check` passes.** Prettier, ESLint and `tsc`; ruff and `ty`; gitleaks; then backend, frontend and end-to-end tests with coverage. Run after every phase (`check:quick`) and in full in phase 6.

**Criterion 2: the toggle works on every page, and the choice is remembered.**
- `e2e/11-dark-mode.spec.ts`:
  - a new visit is in light mode;
  - on each of the eight page types (Dashboard, the three tables, Pipeline, and the organization, contact and deal pages) the toggle switches to dark and the page's background and text colors change;
  - after a reload the page is still dark, and after switching back and reloading it is light;
  - the mode marker is already on the page when its HTML is first parsed;
  - the toggle can be used by keyboard, and its label and state change with the mode;
  - the browser console has no errors (the shared fixture already checks this).

**Criterion 3: a test checks that the choice is remembered.**
- `theme.test.ts`: saving "dark" and reading again gives dark; saving "light" gives light; nothing saved, an unknown value, and storage that throws all give light.
- The reload check in `11-dark-mode.spec.ts` covers the same through the real browser.

**Criterion 4: text meets WCAG AA contrast in both modes, and a test checks the dark tokens.**
- `contrast.test.ts`: every text pair in the light block (the ones it checks today) and in the dark block (Sea Mist, secondary text, the four accent text colors on the black panel, the page and the column color; Midnight on the Sea Green button and on the stage fills), each at least 4.5:1. Each fill is also checked with its own text, in both modes: Midnight on the Sea Green button, white on the Delete, Late and error-toast fill, and the inverse fill with its text.
- `stages.test.ts` and `contrast.test.ts`: stage badge ink on its tint, at least 4.5:1, in both modes.

**Criterion 5: the spec no longer lists dark mode as not in the product.** Already done in `docs/spec.md`; the final read in phase 6 confirms it still matches what was built.

**The constraints.**
- Light mode looks as it does today: the pixel comparison with the baseline screenshots, after phases 1 to 3 and again after phase 6 (with the toggle in the sidebar, the one allowed difference).
- Colors in one place: `colors.test.ts`.
- Charts follow the mode: the Dashboard step in `11-dark-mode.spec.ts` checks that the chart gridline, axis text and bar fill colors differ between the modes, and the dark screenshots are checked by eye.
- No new dependencies: `package.json` and the lockfiles are unchanged in the diff.
- No following of the device setting: the end-to-end test starts a context that prefers dark and checks that the page is still light.

**By eye, in both modes** (the product owner, phase 6): every screen, a form with errors, the delete dialog, a toast, a card being dragged and the empty, loading and error states.
