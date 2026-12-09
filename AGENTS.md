# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: what Accountable is and does today. Read it first
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards to follow
- `docs/STATUS.md`: how to run it, and what's done so far
- `docs/REVIEW.md`: how a change is reviewed
- `docs/IMPROVE.md`: how to improve the harness. Follow it at Deploy, after the review fixes and before the merge

Update `docs/STATUS.md` when you finish a piece of work

## Changes

Each change has its own folder, `docs/changes/<branch name>/`, with its `intent.md` (what the change is for) and its `plan.md` (how it will be built). Read only the folder of the change you are working on, the one named after the current branch. The other folders are the record of past changes; don't read them.

When a spec or plan names something that already exists in the code (a color, a token, a function, a file), read where the code uses it before writing it down, and work out contrast ratios instead of estimating them. In the dark-mode change the spec gave a Delete button color that failed the contrast rule, and the plan would have overridden tokens that serve as both text and fill; both were found only at review.

## Checks

Run `npm run check` before you call a piece of work done. It runs, in order, and stops at the first one that fails:

1. Prettier, ESLint and `tsc` for the frontend: formatting, the recommended TypeScript, React Hooks and accessibility rules, a cyclomatic complexity of at most 15 per function, and types
2. `ruff format`, `ruff check` (which includes a complexity of at most 15) and `ty` for the backend
3. gitleaks across the repo, which allows only the git-ignored `.env`
4. `npm test`, with unit test coverage of at least 80% (backend: `backend/app`; frontend: `frontend/src/lib`)

`npm run check:quick` is the same without the end-to-end tests, for a faster loop. `npm run format` fixes the formatting.

CI (`.github/workflows/ci.yml`) runs on every push to any branch: a gitleaks scan first, then `npm run check:quick`. It leaves out the end-to-end tests, so run `npm run check` yourself before you call work done.

Fix what a check finds. Don't weaken a rule, add an ignore comment or lower a threshold to make it pass; if a rule doesn't suit the project, ask first. gitleaks must be installed once ([installation](https://github.com/gitleaks/gitleaks#installing)).

## Testing

Run `npm test` before you call a piece of work done. It runs every test in order, and stops with a non-zero exit code at the first suite that fails:

1. `npm run test:agents`: Node's test runner, for the subagent guard and scripts in `.claude/`
2. `npm run test:backend`: pytest
3. `npm run test:frontend`: Vitest
4. `npm run test:e2e`: Playwright, in Chrome, on its own ports and its own database (`data/e2e.db`), so it never touches your data

Fix failures until `npm test` passes. Do not skip or delete a failing test to get a green run.
