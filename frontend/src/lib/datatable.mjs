/**
 * Pure helpers for the DataTable component.
 * Kept framework-free so they can be unit tested with `node --test`.
 */

export const DEFAULT_ITEMS_PER_PAGE_OPTIONS = [10, 25, 50, 100];

function toPositiveInt(value, fallback) {
  const parsed = Math.floor(Number(value));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Build the windowed list of page numbers rendered by the pagination control.
 *
 * @param {number} currentPage - 1-based active page.
 * @param {number} totalPages - Total number of pages.
 * @param {number} [maxVisible=5] - Maximum amount of page buttons.
 * @returns {number[]} Ascending page numbers, always containing the clamped current page.
 */
export function getPageNumbers(currentPage, totalPages, maxVisible = 5) {
  const safeTotal = toPositiveInt(totalPages, 1);
  const safeCurrent = Math.min(toPositiveInt(currentPage, 1), safeTotal);
  const windowSize = Math.min(toPositiveInt(maxVisible, 5), safeTotal);

  const desiredStart = safeCurrent - Math.floor((windowSize - 1) / 2);
  const start = Math.min(Math.max(1, desiredStart), safeTotal - windowSize + 1);

  const pages = [];
  for (let page = start; page < start + windowSize; page += 1) {
    pages.push(page);
  }
  return pages;
}

/**
 * Resolve the "start-end of total" range shown next to the pagination.
 *
 * @param {object} params
 * @param {number} params.currentPage - 1-based active page.
 * @param {number} params.itemsPerPage - Page size.
 * @param {number} params.totalItems - Total rows across every page.
 * @param {number} params.pageItemCount - Rows actually rendered on the active page.
 * @returns {{start: number, end: number, total: number}} Zero range when there is nothing to show.
 */
export function getDisplayRange({
  currentPage,
  itemsPerPage,
  totalItems,
  pageItemCount,
}) {
  const total = Math.max(0, Math.floor(Number(totalItems)) || 0);
  const rendered = Math.max(0, Math.floor(Number(pageItemCount)) || 0);

  if (total === 0 || rendered === 0) {
    return { start: 0, end: 0, total };
  }

  const perPage = toPositiveInt(itemsPerPage, rendered);
  const page = toPositiveInt(currentPage, 1);
  const start = (page - 1) * perPage + 1;

  if (start > total) {
    return { start: 0, end: 0, total };
  }

  return { start, end: Math.min(total, start + rendered - 1), total };
}

/**
 * Compare two cell values for sorting.
 *
 * Nullish values always sort last regardless of direction so empty cells do not
 * displace real data. Strings use locale comparison, booleans sort false-first,
 * and date-like values compare chronologically.
 *
 * @param {unknown} a
 * @param {unknown} b
 * @param {"asc"|"desc"} [direction="asc"]
 * @returns {number} Negative, zero, or positive ordering value.
 */
export function compareValues(a, b, direction = "asc") {
  const aMissing = a === null || a === undefined || a === "";
  const bMissing = b === null || b === undefined || b === "";
  if (aMissing && bMissing) return 0;
  if (aMissing) return 1;
  if (bMissing) return -1;

  const sign = direction === "desc" ? -1 : 1;

  if (typeof a === "boolean" || typeof b === "boolean") {
    return sign * (Number(a) - Number(b));
  }

  if (typeof a === "number" && typeof b === "number") {
    return sign * (a - b);
  }

  if (a instanceof Date || b instanceof Date) {
    return sign * (new Date(a).getTime() - new Date(b).getTime());
  }

  return sign * String(a).localeCompare(String(b), "id", { numeric: true });
}

/**
 * Return a sorted copy of `rows`. The input array is never mutated.
 *
 * @param {object[]} rows
 * @param {string|null} column - Row key to sort by; nullish leaves order untouched.
 * @param {"asc"|"desc"} [direction="asc"]
 * @returns {object[]}
 */
export function sortRows(rows, column, direction = "asc") {
  if (!Array.isArray(rows) || !column)
    return Array.isArray(rows) ? [...rows] : [];
  return [...rows].sort((a, b) =>
    compareValues(a?.[column], b?.[column], direction),
  );
}

function resolveCellText(row, column) {
  const raw = column?.filterValue
    ? column.filterValue(row?.[column.key], row)
    : row?.[column?.key];
  return raw === null || raw === undefined ? "" : String(raw).trim();
}

/**
 * Unique, sorted filter options for a column across `rows`.
 *
 * @param {object[]} rows
 * @param {object} column
 * @returns {string[]}
 */
export function getFilterOptions(rows, column) {
  if (!Array.isArray(rows) || !column?.key) return [];
  const seen = new Set();
  for (const row of rows) {
    const text = resolveCellText(row, column);
    if (text) seen.add(text);
  }
  return [...seen].sort((a, b) => compareValues(a, b, "asc"));
}

/**
 * Filter `rows` by active `{ [columnKey]: selectedOption }` values.
 *
 * @param {object[]} rows
 * @param {Record<string, string>} filters
 * @param {object[]} [columns=[]]
 * @returns {object[]}
 */
export function filterRows(rows, filters = {}, columns = []) {
  if (!Array.isArray(rows)) return [];
  const active = Object.entries(filters || {}).filter(
    ([, v]) => v !== "" && v !== null && v !== undefined,
  );
  if (active.length === 0) return rows;
  const colByKey = new Map(columns.map((c) => [c.key, c]));
  return rows.filter((row) =>
    active.every(
      ([key, expected]) =>
        resolveCellText(row, colByKey.get(key) || { key }) === String(expected),
    ),
  );
}
