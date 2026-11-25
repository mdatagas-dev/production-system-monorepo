# Custom Select, DatePicker, and Number Input Cleanup

Date: 2026-11-10

## Summary

Replaced the browser-default dropdown and date controls, whose popups cannot be
styled, and removed the native number spinners.

- `src/components/common/Select.jsx` — rewritten from a styled native `<select>`
  into a custom combobox/listbox.
- `src/components/common/DatePicker.jsx` — new; custom calendar popup,
  Monday-first, Indonesian month and weekday names.
- `src/lib/calendar.mjs` — new; pure date helpers, unit tested.
- `src/app/globals.css` — hides the native number input spinners app-wide.

### Keeping the form contract intact

Both custom controls keep the real form element in the DOM, visually hidden.
This is required, not incidental: every form in this repo submits via
`new FormData(e.target)`, and `onChange` handlers read `event.target.value`.
Driving a hidden native element means no calling code had to change, and it was
verified in the browser that `FormData` still yields the selected values.

### Dates as strings, not Date objects

`calendar.mjs` works on `YYYY-MM-DD` strings throughout. Using `Date` objects
would let a day shift under the browser's timezone, which matters here because
the app renders Asia/Jakarta factory time to clients that may be elsewhere.
`todayISO()` resolves "today" in Jakarta, and a test pins this: an instant at
2026-11-09T18:30Z is already 2026-11-10 in Jakarta.

### Issues found and fixed

- Option labels built as JSX arrays (`{a}{b}` in `formUph`) rendered as
  "Model A (IDU,)" — `String(children)` inserts commas between array entries.
  `Select` now flattens option children to text properly.
- An `aria-label` passed to `Select`/`DatePicker` landed on the hidden native
  element via rest props, leaving the visible trigger unnamed. It is now routed
  to the trigger button.
- `Field` labels gained an `id` so the custom triggers can reference them with
  `aria-labelledby`.
- The DataTable items-per-page control was still a native `<select>`, which
  looked inconsistent next to the new dropdowns; it now uses `Select`.

## Affected Areas

- New: `src/components/common/DatePicker.jsx`, `src/lib/calendar.mjs`,
  `test/calendar.test.mjs`.
- Rewritten: `src/components/common/Select.jsx`.
- `src/components/common/Field.jsx` — label `id` for `aria-labelledby`.
- `src/components/DataTable.jsx` — items-per-page uses `Select`.
- `src/components/form/formPin.jsx` — date field uses `DatePicker`.
- `src/app/tools/serial-debug/page.jsx` — five settings dropdowns use `Select`.
- `src/app/globals.css` — number spinner rules.
- `docs/references/input.md` — documents all of the above.

## Verification

- `node --test test/calendar.test.mjs test/datatable.test.mjs` — 21 tests pass
  (9 new calendar tests covering leap years, invalid dates such as 2026-02-31,
  Monday-first indexing, month/year rollover, and timezone handling).
- `npm run build` — compiles successfully, 30/30 static pages.
- Browser, with mocked API data:
  - DatePicker: calendar opens and closes, picking 15 shows "15 November 2026",
    the hidden input holds `2026-11-15`, and `FormData` reports
    `date: "2026-11-15"`.
  - Select: opens on click, options render without the stray comma, selecting
    "Model A (IDU)" sets the hidden select to `m1`, and `FormData` reports it.
    Keyboard path checked too: ArrowDown opens, ArrowDown+Enter picks `l2`.
  - Items-per-page: picking 25 navigates to `limit=25` and shows "25".
  - Across `uph`, `pin/create`, `modeltv/create`, `tools/serial-debug`,
    `registscan/create`, `bomlist`: zero visible native selects or date inputs,
    and number inputs compute `appearance: textfield` (spinners hidden).
  - No page errors.
- `npm run lint` — still fails on the pre-existing `minimatch` export error.
- Not verified against the live API (no login session), so form submissions were
  not exercised end to end.

## Notes

- `src/app/display/page.jsx` keeps its native date input deliberately: that page
  is a full-screen factory display with its own dark theme (`color-scheme: dark`,
  9px type) and bypasses the main layout, so a light popup would not fit.
- `src/app/datatable-preview/page.jsx` is still present from earlier work;
  deleting it is blocked by the sandbox and it should be removed before
  committing.
