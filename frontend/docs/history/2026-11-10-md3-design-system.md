# Rewrite DESIGN.md to Material Design 3

Date: 2026-11-10

## Summary
- Rewrote `DESIGN.md` to follow Material Design 3 (Material You), matching the
  system shown in the `docs/references/md3.mp4` reference recording.
- Kept the GAS PRODUCTION brand: the MD3 tonal palette is seeded from the
  existing navy source color `#20277D` (HCT hue 282.15, chroma 32.56, tone
  20.98), not from the green palette in the reference video, which is the
  reference app's own branding.
- Replaced the flat color list with a generated tonal palette (6 palettes x 13
  tones), MD3 color roles with paired `on-*` foregrounds, and five
  `surface-container` elevation levels, each with light and dark values.
- Added MD3 type scale (Display/Headline/Title/Body/Label), shape scale,
  tonal elevation, state layers, and motion easing/duration tokens.
- Added component specs seen in the reference: cards, five button variants,
  chips, segmented buttons, navigation rail/drawer, filled and outlined
  inputs, dialogs, menus, snackbars.
- Added a "Status Migrasi" section recording that the document is a target and
  the code has not been migrated yet, plus a "Verifikasi Token" section
  recording how the values were derived and checked.

This is a documentation-only change. No application code or tokens were
modified, per the agreed scope.

## Affected Areas
- `DESIGN.md` — rewritten.
- `docs/history/2026-11-10-md3-design-system.md` — this entry.
- `docs/references/md3.mp4` — pre-existing untracked reference file, left as
  is.

## Verification
- Color values were generated, not estimated from screenshots. Implemented
  sRGB -> XYZ -> CAM16 -> HCT following the Material Color Utilities
  specification, with a solver that clips chroma, never tone, to stay inside
  the sRGB gamut.
- Solver round-trip (request tone T, then measure the result): hue error
  < 0.5 deg, tone error <= 0.13 L* across tones 10-95.
- Found and fixed a bug in the generator while verifying: the low-L* branch of
  `y_from_lstar` was missing its x100 factor, which drove tones 4 and 6 to
  pure black. After the fix, L* <-> Y round-trips exactly across tones 0-100.
- Audited the finished document by re-parsing its own tables: all 78 published
  tonal values measure within 0.6 L* of their stated tone; primary-palette hue
  holds at 282.11-282.16 across tones 20-80.
- Contrast computed with the WCAG 2.1 relative-luminance formula, sanity-
  checked against known pairs (white/black = 21.00:1, `#777777` on white =
  4.48:1). All 18 role pairs pass AA in both themes; lowest is
  `on-surface-variant` on `surface-variant` in dark (5.47:1). `outline` on
  `surface` is 4.27:1 light / 5.81:1 dark, meeting the 3:1 non-text threshold.
- Migration-table claims verified against the repo with grep: navy hex
  literals appear in 11 files, and the stated mismatches in
  `docs/references/button.md`, `input.md`, and `datatable.md` are accurate.
- `npm run build` — passed (exit 0).
- `npm run lint` — fails with `The requested module 'minimatch' does not
  provide an export named 'default'`. Pre-existing and unrelated: confirmed by
  stashing `DESIGN.md` and re-running lint on a clean tree, which fails
  identically. `next lint` is also deprecated as of Next.js 16.
- `npm run dev` not run: this change touches no rendered UI.

## Notes
- No dependencies changed.
- The document intentionally describes a target state that the code does not
  yet implement. The "Status Migrasi" section lists every out-of-sync file so
  the gap is not mistaken for delivered work.
- Remaining decision for whoever does the migration: `BEST_PRACTICE.md`
  encourages DaisyUI components, while `docs/references/button.md` forbids
  `btn` classes because the `corporate` theme overrides `--color-primary`.
  Mapping MD3 roles onto DaisyUI theme tokens would resolve the root cause.
- Reference URLs used: https://m3.material.io/styles/color/system/overview,
  https://m3.material.io/styles/color/roles,
  https://m3.material.io/styles/typography/type-scale-tokens,
  https://m3.material.io/styles/shape/shape-scale-tokens,
  https://m3.material.io/styles/elevation/overview,
  https://m3.material.io/styles/motion/easing-and-duration,
  https://github.com/material-foundation/material-color-utilities
