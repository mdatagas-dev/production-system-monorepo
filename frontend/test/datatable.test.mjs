import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { transformSync } from "next/dist/build/swc/index.js";
import {
  DEFAULT_ITEMS_PER_PAGE_OPTIONS,
  compareValues,
  filterRows,
  getDisplayRange,
  getFilterOptions,
  getPageNumbers,
  sortRows,
} from "../src/lib/datatable.mjs";

const require = createRequire(import.meta.url);

const { code: dataTableCode } = transformSync(
  readFileSync(new URL("../src/components/DataTable.jsx", import.meta.url), "utf8"),
  {
    filename: "DataTable.jsx",
    jsc: { parser: { syntax: "ecmascript", jsx: true }, transform: { react: { runtime: "automatic" } } },
    module: { type: "commonjs" },
  },
);

function loadDataTableComponent() {
  const exports = {};
  runInNewContext(dataTableCode, {
    exports,
    require(id) {
      if (id === "@/components/common/Input") return () => null;
      if (id === "@/components/common/Select") return () => null;
      if (id === "@/components/common/Tooltip") return ({ children }) => children;
      if (id === "lucide-react") return { ChevronUp: () => null, ChevronDown: () => null, ChevronsUpDown: () => null, X: () => null };
      if (id === "@/hooks/useLanguage") return { useLanguage: () => ({ t: (k, fb) => fb || k, lang: "id" }) };
      if (id === "@/lib/datatable.mjs") return { DEFAULT_ITEMS_PER_PAGE_OPTIONS, filterRows, getDisplayRange, getFilterOptions, getPageNumbers };
      return require(id);
    },
  });
  return exports.default;
}

test("page window centers on the current page and never leaves the valid range", () => {
  assert.deepEqual(getPageNumbers(1, 1), [1]);
  assert.deepEqual(getPageNumbers(1, 3), [1, 2, 3]);
  assert.deepEqual(getPageNumbers(3, 3), [1, 2, 3]);

  // Window slides but always stays inside 1..totalPages and keeps 5 entries.
  assert.deepEqual(getPageNumbers(1, 10), [1, 2, 3, 4, 5]);
  assert.deepEqual(getPageNumbers(5, 10), [3, 4, 5, 6, 7]);
  assert.deepEqual(getPageNumbers(10, 10), [6, 7, 8, 9, 10]);

  for (let page = 1; page <= 10; page += 1) {
    const pages = getPageNumbers(page, 10);
    assert.equal(pages.length, 5);
    assert.ok(pages.includes(page));
    assert.equal(pages[0] >= 1, true);
    assert.equal(pages.at(-1) <= 10, true);
    assert.deepEqual(
      pages,
      [...pages].sort((a, b) => a - b),
    );
  }

  assert.deepEqual(getPageNumbers(2, 7, 3), [1, 2, 3]);
  assert.deepEqual(getPageNumbers(7, 7, 3), [5, 6, 7]);
});

test("page window clamps invalid input instead of producing empty or stray pages", () => {
  assert.deepEqual(getPageNumbers(0, 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(getPageNumbers(99, 3), [1, 2, 3]);
  assert.deepEqual(getPageNumbers(Number.NaN, 2), [1, 2]);
  assert.deepEqual(getPageNumbers(1, 0), [1]);
  assert.deepEqual(getPageNumbers(1, undefined), [1]);
});

test("display range reports the rows actually rendered on the active page", () => {
  assert.deepEqual(
    getDisplayRange({
      currentPage: 1,
      itemsPerPage: 10,
      totalItems: 10,
      pageItemCount: 10,
    }),
    {
      start: 1,
      end: 10,
      total: 10,
    },
  );
  assert.deepEqual(
    getDisplayRange({
      currentPage: 2,
      itemsPerPage: 10,
      totalItems: 23,
      pageItemCount: 10,
    }),
    {
      start: 11,
      end: 20,
      total: 23,
    },
  );
  // Last page is partially filled.
  assert.deepEqual(
    getDisplayRange({
      currentPage: 3,
      itemsPerPage: 10,
      totalItems: 23,
      pageItemCount: 3,
    }),
    {
      start: 21,
      end: 23,
      total: 23,
    },
  );
});

test("display range collapses to zero when there is nothing to show", () => {
  assert.deepEqual(
    getDisplayRange({
      currentPage: 1,
      itemsPerPage: 10,
      totalItems: 0,
      pageItemCount: 0,
    }),
    {
      start: 0,
      end: 0,
      total: 0,
    },
  );
  // Filtered to nothing while a later page is still selected.
  assert.deepEqual(
    getDisplayRange({
      currentPage: 4,
      itemsPerPage: 10,
      totalItems: 12,
      pageItemCount: 0,
    }),
    {
      start: 0,
      end: 0,
      total: 12,
    },
  );
  // Page sits beyond the end of the data set.
  assert.deepEqual(
    getDisplayRange({
      currentPage: 9,
      itemsPerPage: 10,
      totalItems: 12,
      pageItemCount: 2,
    }),
    {
      start: 0,
      end: 0,
      total: 12,
    },
  );
});

test("display range never exceeds the reported total", () => {
  // Stale totalItems smaller than the rendered rows must not produce end > total.
  const range = getDisplayRange({
    currentPage: 1,
    itemsPerPage: 10,
    totalItems: 3,
    pageItemCount: 10,
  });
  assert.deepEqual(range, { start: 1, end: 3, total: 3 });

  const fallback = getDisplayRange({
    currentPage: 1,
    itemsPerPage: 0,
    totalItems: 5,
    pageItemCount: 5,
  });
  assert.deepEqual(fallback, { start: 1, end: 5, total: 5 });
});

test("default items-per-page options are ascending positive integers", () => {
  assert.deepEqual(DEFAULT_ITEMS_PER_PAGE_OPTIONS, [10, 25, 50, 100]);
  for (const option of DEFAULT_ITEMS_PER_PAGE_OPTIONS) {
    assert.equal(Number.isInteger(option) && option > 0, true);
  }
});

test("sorting orders strings naturally and respects direction", () => {
  const rows = [{ name: "Bosch" }, { name: "asdasd" }, { name: "3M" }];
  assert.deepEqual(
    sortRows(rows, "name", "asc").map((r) => r.name),
    ["3M", "asdasd", "Bosch"],
  );
  assert.deepEqual(
    sortRows(rows, "name", "desc").map((r) => r.name),
    ["Bosch", "asdasd", "3M"],
  );

  // Numeric-aware: "Line 10" must come after "Line 9", not before it.
  const lines = [{ v: "Line 10" }, { v: "Line 9" }, { v: "Line 1" }];
  assert.deepEqual(
    sortRows(lines, "v", "asc").map((r) => r.v),
    ["Line 1", "Line 9", "Line 10"],
  );
});

test("sorting handles numbers, booleans and dates", () => {
  assert.deepEqual(
    sortRows([{ n: 10 }, { n: 9 }, { n: 100 }], "n", "asc").map((r) => r.n),
    [9, 10, 100],
  );
  assert.deepEqual(
    sortRows([{ b: true }, { b: false }], "b", "asc").map((r) => r.b),
    [false, true],
  );

  const dates = [
    { d: new Date("2026-03-01") },
    { d: new Date("2025-01-01") },
    { d: new Date("2026-01-01") },
  ];
  assert.deepEqual(
    sortRows(dates, "d", "asc").map((r) => r.d.getFullYear()),
    [2025, 2026, 2026],
  );
});

test("empty cells sort last in both directions", () => {
  const rows = [
    { v: "b" },
    { v: null },
    { v: "a" },
    { v: "" },
    { v: undefined },
  ];
  assert.deepEqual(
    sortRows(rows, "v", "asc")
      .slice(0, 2)
      .map((r) => r.v),
    ["a", "b"],
  );
  // Missing values stay at the bottom even when reversed.
  assert.deepEqual(
    sortRows(rows, "v", "desc")
      .slice(0, 2)
      .map((r) => r.v),
    ["b", "a"],
  );
  for (const direction of ["asc", "desc"]) {
    const tail = sortRows(rows, "v", direction)
      .slice(2)
      .map((r) => r.v);
    assert.equal(
      tail.every((v) => v === null || v === undefined || v === ""),
      true,
    );
  }
});

test("sorting never mutates the input array", () => {
  const rows = [{ v: "b" }, { v: "a" }];
  const snapshot = rows.map((r) => r.v);
  sortRows(rows, "v", "asc");
  assert.deepEqual(
    rows.map((r) => r.v),
    snapshot,
  );
});

test("sorting without a column returns an untouched copy", () => {
  const rows = [{ v: "b" }, { v: "a" }];
  const result = sortRows(rows, null);
  assert.deepEqual(
    result.map((r) => r.v),
    ["b", "a"],
  );
  assert.notEqual(result, rows);
  assert.deepEqual(sortRows(undefined, "v"), []);
});

test("compareValues is a consistent comparator", () => {
  assert.equal(compareValues("a", "a"), 0);
  assert.equal(compareValues(1, 2) < 0, true);
  assert.equal(compareValues(2, 1) < 0, false);
  assert.equal(compareValues(1, 2, "desc") > 0, true);
});

test("filter options are unique, sorted, omit blanks, and support filterValue", () => {
  const rows = [
    { brand: "TCL", is_rework: false },
    { brand: "Sharp", is_rework: true },
    { brand: "TCL", is_rework: false },
    { brand: "", is_rework: null },
  ];
  assert.deepEqual(getFilterOptions(rows, { key: "brand" }), ["Sharp", "TCL"]);
  const modeCol = {
    key: "is_rework",
    filterValue: (v) => (v ? "Rework" : "Production"),
  };
  assert.deepEqual(getFilterOptions(rows, modeCol), ["Production", "Rework"]);
});

test("filterRows applies active column filters and ignores empty ones", () => {
  const rows = [
    { brand: "TCL", is_rework: false },
    { brand: "TCL", is_rework: true },
    { brand: "Sharp", is_rework: false },
  ];
  const columns = [
    { key: "brand", filterable: true },
    {
      key: "is_rework",
      filterable: true,
      filterValue: (v) => (v ? "Rework" : "Production"),
    },
  ];
  assert.equal(filterRows(rows, { brand: "" }, columns).length, 3);
  assert.equal(filterRows(rows, { brand: "TCL" }, columns).length, 2);
  assert.deepEqual(
    filterRows(rows, { brand: "TCL", is_rework: "Rework" }, columns),
    [{ brand: "TCL", is_rework: true }],
  );
});

test("DataTable renders skeleton rows instead of a spinner during loading", () => {
  const DataTable = loadDataTableComponent();
  const columns = [
    { key: "index", label: "No", width: "80px" },
    { key: "name", label: "Nama" },
    { key: "action", label: "Aksi", align: "right" },
  ];

  // While loading: skeleton rows are rendered; spinner is absent.
  const htmlLoading = renderToStaticMarkup(
    createElement(DataTable, {
      columns,
      data: [{ id: 1, index: 1, name: "Sample", action: "btn" }],
      isLoading: true,
      showCheckbox: true,
    }),
  );

  assert.equal(htmlLoading.includes("loading-spinner"), false);
  assert.equal(htmlLoading.includes("skeleton"), true);
  assert.match(htmlLoading, /aria-busy="true"/);
  assert.match(htmlLoading, /Memuat data\.\.\./);
  // Default is 5 rows; with showCheckbox, each row has 1 checkbox + 3 column cells = 4 skeletons per row.
  const rowMatches = htmlLoading.match(/<tr class="border-b border-outline-variant/g) || [];
  assert.equal(rowMatches.length, 5);

  // Custom skeleton row count
  const htmlCustomRows = renderToStaticMarkup(
    createElement(DataTable, {
      columns,
      data: [],
      isLoading: true,
      skeletonRows: 3,
    }),
  );
  const customRowMatches = htmlCustomRows.match(/<tr class="border-b border-outline-variant/g) || [];
  assert.equal(customRowMatches.length, 3);

  // When not loading: renders data rows without skeleton
  const htmlLoaded = renderToStaticMarkup(
    createElement(DataTable, {
      columns,
      data: [{ id: 1, index: 1, name: "Sample", action: "btn" }],
      isLoading: false,
    }),
  );
  assert.equal(htmlLoaded.includes("skeleton"), false);
  assert.equal(htmlLoaded.includes("Sample"), true);
  assert.match(htmlLoaded, /aria-busy="false"/);
});

test("List routes use TablePageSkeleton as Suspense fallback and avoid full-page spinner flash", () => {
  const listRoutes = [
    ["src/app/master/users/page.jsx", "User"],
    ["src/app/master/models/page.jsx", "Model"],
    ["src/app/master/bomlists/page.jsx", "Bomlist"],
    ["src/app/manage/scannings/page.jsx", "Scanning"],
    ["src/app/manage/scannings/history/[registId]/page.jsx", "Riwayat Scanning"],
  ];

  for (const [filePath, title] of listRoutes) {
    const content = readFileSync(new URL(`../${filePath}`, import.meta.url), "utf8");
    assert.match(content, /<Suspense fallback=\{<TablePageSkeleton/);
    assert.ok(content.includes(`title="${title}"`));
    assert.equal(content.includes("loading-spinner"), false);
  }
});

test("DataTable renders clear filter icon button only when an active filter is selected", () => {
  const DataTable = loadDataTableComponent();
  const columns = [
    { key: "id", label: "ID" },
    { key: "dept", label: "Departemen", filterable: true },
  ];
  const data = [
    { id: 1, dept: "IT" },
    { id: 2, dept: "QC" },
  ];

  // No active filter: clear button is absent
  const htmlNoFilter = renderToStaticMarkup(
    createElement(DataTable, {
      columns,
      data,
      filters: { dept: "" },
    }),
  );
  assert.equal(htmlNoFilter.includes('aria-label="Hapus filter"'), false);

  // Active filter selected: clear button is rendered next to the select
  const htmlFiltered = renderToStaticMarkup(
    createElement(DataTable, {
      columns,
      data,
      filters: { dept: "IT" },
    }),
  );
  assert.equal(htmlFiltered.includes('aria-label="Hapus filter"'), true);
  assert.equal(htmlFiltered.includes('title="Hapus filter"'), true);
});

test("wide tables keep horizontal scrolling and wrap long cell content within a width limit", () => {
  const DataTable = loadDataTableComponent();
  const longText = "Long defect reason ".repeat(40);
  const html = renderToStaticMarkup(createElement(DataTable, {
    columns: [{ key: "reason", label: "Reason" }, { key: "sn", label: "SN", maxWidth: 180 }],
    data: [{ id: "repair-1", reason: longText, sn: "S".repeat(255) }],
  }));
  assert.match(html, /overflow-x-auto/);
  assert.match(html, /min-w-max/);
  assert.match(html, /max-width:320px/);
  assert.match(html, /max-width:180px/);
  const cells = html.match(/<td\b[^>]*>/g) || [];
  assert.equal(cells.length, 2);
  for (const cell of cells) {
    assert.match(cell, /whitespace-normal/);
    assert.match(cell, /break-words/);
    assert.doesNotMatch(cell, /text-ellipsis|whitespace-nowrap|truncate/);
  }
  assert.ok(html.includes(longText.trim()));
  assert.ok(html.includes("S".repeat(255)));
});
