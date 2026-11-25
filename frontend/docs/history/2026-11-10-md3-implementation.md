# Implement Material Design 3 tokens and core components

Date: 2026-11-10

## Summary
- Applied the MD3 design system defined in `DESIGN.md` to the code: color
  roles, surface containers, shape scale and motion easing now live in
  `src/app/globals.css`, and the shared components consume them.
- Fixed the root cause behind the hardcoded brand hex literals. DaisyUI's
  bundled themes each ship a `[data-theme=<name>]` block that outranks a
  `:root` override, so `corporate` kept winning and components escaped it by
  hardcoding `#20277D`. Bundled themes are now disabled (`themes: false`) and
  DaisyUI's theme variables are bound to the MD3 roles, so `btn-primary`
  renders brand navy. All brand hex literals were removed from components.
- Kept the previous token names (`ink`, `subtle`, `line`, `danger`, ...) as
  aliases pointing at MD3 roles. That migrates ~160 usages across 92 files
  without rewriting each call site, per the agreed scope.
- Light theme only. Dark values are recorded in `globals.css` but left
  inactive, so operator devices set to dark mode are unaffected.
- Retuned `success` (`#16C2B8` -> `#006B5F`) and `warning`
  (`#F0A23B` -> `#7A4E00`). The previous values scored about 2.1:1 and 2.2:1
  on white, failing WCAG AA.

## Affected Areas
- `src/app/globals.css` — MD3 roles, surface containers, shape scale, easing,
  legacy aliases, DaisyUI theme binding, `.btn-touch-target` helper.
- `src/components/common/Button.jsx` — five MD3 variants (filled, tonal,
  outlined, elevated, text), full radius, 40px height, MD3 disabled states.
- `src/components/common/Input.jsx` — outlined text field, 12px radius. Height
  is 48px, not the MD3 default of 56px, which read too tall against this app's
  dense forms. 48px is the floor, being the minimum touch target. `sm` is 36px.
- `src/components/common/Field.jsx` — Body small label and helper text.
- `src/components/common/Select.jsx`, `DatePicker.jsx` — MD3 menu surfaces,
  circular day cells and navigation buttons.
- `src/components/DataTable.jsx` — 28px card, tonal header, pill pagination,
  `secondary-container` selected rows.
- `src/components/layout/Header.jsx` — flat top app bar, tonal avatar, MD3
  menu, added `aria-expanded`/`aria-haspopup`.
- `src/components/layout/Sidebar.jsx` — active destination is now a filled
  pill; the left-bar indicator was removed as redundant. Background is
  `surface-container-lowest` (white) at the user's request, with a
  `outline-variant` right border: white-on-white against the near-white top app
  bar measured 1.05:1, so the panel needed an explicit edge to read as separate.
- `src/components/alert/toast.jsx`, `src/components/common/Tooltip.jsx` —
  `inverse-surface` roles.
- `src/components/form/formRegisScan.jsx` — autocomplete dropdowns use the MD3
  menu surface instead of `bg-white` + indigo borders.
- `src/app/auth/login/page.jsx` — 28px card, Headline small title, pill button.
- `DESIGN.md` — status section rewritten to record what is and is not done.
- `test/design-tokens.test.mjs` — new.

## Verification
- `npm run build` — passed (exit 0). Run again after `npm run clean` to get
  output uncontaminated by a running dev server.
- `node --test test/` — 59 pass, 5 distinct failures. Baseline before any edit
  was 51 pass with the same 5 failures, so no regressions: the 8 new passes are
  the new token tests. The pre-existing failures are a `@/` alias that the test
  runner cannot resolve in `weight-gate.test.mjs` and cross-file state leakage
  in `andon.test.mjs`; both fail on a clean tree and are unrelated to this work.
- `npm run lint` — fails with `The requested module 'minimatch' does not
  provide an export named 'default'`. Pre-existing: confirmed earlier by
  stashing and re-running on a clean tree. `next lint` is also deprecated.
- New tests are mutation-checked, not just green: setting `on-primary` to
  `#AAAAAA` makes the contrast test fail, and giving `--color-ink` a literal
  hex makes the alias test fail. Both were restored afterwards.
- Verified against the compiled production CSS: zero DaisyUI `oklch`
  `--color-primary` declarations remain, no `[data-theme=corporate]` block is
  emitted, `--color-primary` resolves to `#5057a7`, and `.btn-primary` resolves
  through `var(--color-primary)`. Bundle also dropped about 123KB.
- Cross-checked that all 30 MD3 utilities referenced by components exist in the
  compiled CSS, including opacity-modified ones such as `bg-on-surface/8`.
- Contrast re-verified for the new component pairings with the WCAG 2.1
  formula (sanity-checked against white/black = 21.00:1). All pass AA,
  including the dark snackbar: `inverse-on-surface` 11.53:1, error icon
  7.67:1, success 7.46:1, warning 7.71:1.

### Not verified
- No browser screenshot. Playwright needs Chrome, which is not installed here,
  and installing it was outside the task. HTML inspection could not substitute:
  every page is `"use client"`, so the served HTML contains no component
  markup to assert against.
- The running `npm run dev` server was left untouched (stopping it was denied).
  It is in a stale bundler state and returns 500 on some routes with
  `next-devtools` module errors; none of those errors reference the changed
  files or CSS, and a clean production build and serve both succeed.
- **Visual review on the real UI is still outstanding.** Spacing, density and
  the larger radii should be checked by eye before this ships, especially
  DataTable rows and the Sidebar.

## Notes
- No dependencies changed. `daisyui` is still installed and its component
  classes still compile; only its bundled color themes are off.
- `src/app/layout.js` still sets `data-theme="corporate"`. The attribute is now
  inert because that theme is no longer loaded; it was left in place rather
  than changed as unrelated cleanup.
- Behavior change to flag: `Button` height moved from 44px to the MD3 40px, and
  inputs from 44px to 48px. Dense screens should be re-checked.
- `docs/references/button.md`, `input.md` and `datatable.md` still describe the
  old specs and should be updated in a follow-up; `DESIGN.md` records this.
- The `btn` class ban in `docs/references/button.md` is no longer technically
  necessary now that DaisyUI inherits the MD3 roles.
