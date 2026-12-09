# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A toggle at the bottom of the sidebar switches every page between light and dark mode.

## Constraints

- Light mode stays the default, and the app remembers the choice in the browser after a reload.
- The toggle goes in the sidebar, so there is no new top bar.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- The charts follow the mode too.
- No new dependencies.

## Not in this change

- Following the device's own dark mode setting.

## Success criteria

1. npm run check passes.
2. The toggle works on every page, and the choice is remembered after a reload.
3. A test checks that the choice is remembered.
4. Text meets WCAG AA contrast in both modes, and a test checks the dark tokens the way it already checks the light ones.
5. Once built, `docs/spec.md` no longer lists a dark mode under "Not in the product" and describes it instead.
