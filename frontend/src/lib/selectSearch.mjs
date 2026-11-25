/**
 * Option filtering for Select's optional search box.
 *
 * Case-insensitive substring match on the label. Kept as a pure function so it
 * can be tested without a DOM (node --test), mirroring calendar.mjs.
 *
 * Returns the original array untouched when the query is empty, so callers can
 * rely on reference equality for the unfiltered case.
 *
 * @param {{ label?: unknown }[]} options
 * @param {unknown} query
 * @returns {{ label?: unknown }[]}
 */
export function filterSelectOptions(options, query) {
  const normalizedQuery = String(query ?? "")
    .trim()
    .toLowerCase();
  if (!normalizedQuery) return options;

  return options.filter((option) =>
    String(option?.label ?? "")
      .toLowerCase()
      .includes(normalizedQuery),
  );
}
