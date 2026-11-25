"use client";

import { useId, useState } from "react";
import { ChevronUp, ChevronDown, ChevronsUpDown, X } from "lucide-react";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import Tooltip from "@/components/common/Tooltip";
import { useLanguage } from "@/hooks/useLanguage";
import {
  DEFAULT_ITEMS_PER_PAGE_OPTIONS,
  filterRows,
  getDisplayRange,
  getFilterOptions,
  getPageNumbers,
} from "@/lib/datatable.mjs";

const ALIGN_CLASS = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
};

const ALIGN_FLEX_CLASS = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
};

const SKELETON_WIDTHS = ["60%", "75%", "50%", "85%", "70%"];

function getSkeletonWidth(column, colIndex, rowIndex) {
  if (column.width === "80px" || column.key === "index") return "2rem";
  if (column.align === "right") return "5rem";
  if (column.align === "center") return "4.5rem";
  return SKELETON_WIDTHS[(colIndex + rowIndex) % SKELETON_WIDTHS.length];
}

export default function DataTable({
  columns,
  data,
  onSort,
  sortColumn,
  sortDirection,
  searchValue,
  onSearchChange,
  searchPlaceholder = "Cari data...",
  filters: controlledFilters,
  onFilterChange,
  onClearFilters,
  currentPage = 1,
  totalPages = 1,
  onPageChange,
  itemsPerPage = 10,
  onItemsPerPageChange,
  itemsPerPageOptions = DEFAULT_ITEMS_PER_PAGE_OPTIONS,
  totalItems,
  onRowSelect,
  selectedRows = [],
  rowKey = "id",
  isLoading = false,
  skeletonRows = 5,
  emptyMessage = "Tidak ada data",
  showSearch = true,
  showPagination = true,
  showCheckbox = false,
  allowSort = true,
}) {
  const { t, lang } = useLanguage();
  const [hoveredRow, setHoveredRow] = useState(null);
  const [localFilters, setLocalFilters] = useState({});
  const activeFilters = controlledFilters ?? localFilters;
  const itemsPerPageId = useId();
  const filterColumns = columns.filter((col) => col.filterable);
  const hasActiveFilters = filterColumns.some((col) => {
    const val = activeFilters[col.key];
    return val !== "" && val !== null && val !== undefined;
  });

  const resolvedSearchPlaceholder =
    searchPlaceholder === "Cari data..."
      ? t("datatable.searchPlaceholder", "Cari data...")
      : searchPlaceholder;
  const resolvedEmptyMessage =
    emptyMessage === "Tidak ada data"
      ? t("datatable.noData", "Tidak ada data")
      : emptyMessage;

  const handleClearFilters = () => {
    if (onClearFilters) {
      onClearFilters();
      return;
    }
    if (onFilterChange) {
      filterColumns.forEach((col) => {
        onFilterChange(col.key, "");
      });
    }
    setLocalFilters({});
  };

  const visibleData = onFilterChange
    ? data
    : filterRows(data, activeFilters, columns);

  const handleHeaderClick = (column) => {
    if (!allowSort || !column.sortable || !onSort) return;

    const direction =
      sortColumn === column.key && sortDirection === "asc" ? "desc" : "asc";
    onSort(column.key, direction);
  };

  const handleSelectAll = (event) => {
    if (!onRowSelect) return;
    onRowSelect(
      event.target.checked ? visibleData.map((row) => row[rowKey]) : [],
    );
  };

  const handleSelectRow = (key) => {
    if (!onRowSelect) return;

    onRowSelect(
      selectedRows.includes(key)
        ? selectedRows.filter((selected) => selected !== key)
        : [...selectedRows, key],
    );
  };

  const isAllSelected =
    visibleData.length > 0 && selectedRows.length === visibleData.length;

  const renderSortIcon = (column) => {
    if (!allowSort || !column.sortable) return null;

    if (sortColumn !== column.key) {
      return (
        <ChevronsUpDown
          aria-hidden="true"
          className="w-3.5 h-3.5 text-ink-muted"
        />
      );
    }

    return sortDirection === "asc" ? (
      <ChevronUp aria-hidden="true" className="w-3.5 h-3.5 text-primary" />
    ) : (
      <ChevronDown aria-hidden="true" className="w-3.5 h-3.5 text-primary" />
    );
  };

  const resolvedTotalItems =
    typeof totalItems === "number" ? totalItems : visibleData.length;
  const range = getDisplayRange({
    currentPage,
    itemsPerPage,
    totalItems: resolvedTotalItems,
    pageItemCount: visibleData.length,
  });
  const pageNumbers = getPageNumbers(currentPage, totalPages);
  const showToolbar =
    showSearch || filterColumns.length > 0 || Boolean(onItemsPerPageChange);

  // MD3 card: surface-container-low, 28px radius, no border or shadow.
  return (
    <div className="bg-surface-container-low rounded-[28px]">
      <div className="p-4 flex flex-col gap-4">
        {showToolbar && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              {showSearch && (
                <Input
                  aria-label={t("datatable.search", "Cari data")}
                  placeholder={resolvedSearchPlaceholder}
                  value={searchValue || ""}
                  onChange={(event) => onSearchChange?.(event.target.value)}
                  fieldClassName="w-full sm:max-w-xs"
                />
              )}
              {filterColumns.map((col) => {
                const options = col.filterOptions ?? getFilterOptions(data, col);
                return (
                  <Select
                    key={col.key}
                    aria-label={`Filter ${col.label}`}
                    searchable={Boolean(col.searchable)}
                    value={activeFilters[col.key] || ""}
                    onChange={(event) => {
                      const nextVal = event.target.value;
                      if (onFilterChange) {
                        onFilterChange(col.key, nextVal);
                      } else {
                        setLocalFilters((prev) => ({
                          ...prev,
                          [col.key]: nextVal,
                        }));
                      }
                    }}
                    fieldClassName="w-full sm:w-fit"
                    className="sm:w-fit whitespace-nowrap"
                  >
                    <option value="">{lang === "en" ? `All ${col.label}` : `Semua ${col.label}`}</option>
                    {options.map((opt) => {
                      const optValue =
                        typeof opt === "object" ? opt.value : opt;
                      const optLabel =
                        typeof opt === "object" ? opt.label : opt;
                      return (
                        <option key={optValue} value={optValue}>
                          {optLabel}
                        </option>
                      );
                    })}
                  </Select>
                );
              })}
              {hasActiveFilters && (
                <Tooltip label={t("common.clearFilter", "Hapus filter")}>
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    aria-label={t("common.clearFilter", "Hapus filter")}
                    title={t("common.clearFilter", "Hapus filter")}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-outline text-ink-muted transition-colors hover:border-error hover:bg-error/8 hover:text-error focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </Tooltip>
              )}
            </div>

            {onItemsPerPageChange && (
              <div className="flex items-center gap-2 shrink-0">
                <span
                  id={itemsPerPageId}
                  className="text-[0.875rem] text-ink-soft"
                >
                  {t("datatable.show", "Tampilkan")}
                </span>
                <Select
                  aria-label={t("datatable.rowsPerPage", "Jumlah baris per halaman")}
                  value={String(itemsPerPage)}
                  onChange={(event) =>
                    onItemsPerPageChange(Number(event.target.value))
                  }
                  fieldClassName="w-[92px]"
                >
                  {itemsPerPageOptions.map((option) => (
                    <option key={option} value={String(option)}>
                      {option}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>
        )}

        <div className="overflow-x-auto rounded-[12px]">
          <table className="w-full min-w-max border-collapse" aria-busy={isLoading}>
            <thead>
              <tr className="bg-surface-container-high">
                {showCheckbox && (
                  <th scope="col" className="w-12 px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label={t("datatable.selectAll", "Pilih semua baris")}
                      checked={isAllSelected}
                      onChange={handleSelectAll}
                      className="checkbox checkbox-sm"
                    />
                  </th>
                )}
                {columns.map((column) => {
                  const align = column.align || "left";
                  const isSortable =
                    allowSort && column.sortable && Boolean(onSort);

                  return (
                    <th
                      key={column.key}
                      scope="col"
                      aria-sort={
                        sortColumn === column.key
                          ? sortDirection === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                      className={`px-4 py-3 text-[0.875rem] font-semibold text-ink-soft whitespace-nowrap ${ALIGN_CLASS[align]}`}
                      style={{ width: column.width }}
                    >
                      {isSortable ? (
                        <button
                          type="button"
                          onClick={() => handleHeaderClick(column)}
                          className={`w-full flex items-center gap-1.5 text-[0.875rem] font-semibold text-ink-soft hover:text-ink transition-colors ${ALIGN_FLEX_CLASS[align]}`}
                        >
                          <span>{column.label}</span>
                          {renderSortIcon(column)}
                        </button>
                      ) : (
                        column.label
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <>
                  <tr className="sr-only">
                    <td colSpan={showCheckbox ? columns.length + 1 : columns.length}>
                      <span role="status" aria-live="polite">
                        {t("common.loading", "Memuat data...")}
                      </span>
                    </td>
                  </tr>
                  {Array.from({
                    length: Math.max(1, Number(skeletonRows) || 5),
                  }).map((_, rowIndex) => (
                    <tr
                      key={`skeleton-row-${rowIndex}`}
                      className="border-b border-outline-variant last:border-b-0"
                    >
                      {showCheckbox && (
                        <td className="px-4 py-3">
                          <div className="skeleton w-4 h-4 rounded" />
                        </td>
                      )}
                      {columns.map((column, colIndex) => (
                        <td
                          key={`skeleton-col-${colIndex}`}
                          className={`px-4 py-3 text-[0.875rem] ${
                            ALIGN_CLASS[column.align || "left"]
                          }`}
                        >
                          <div
                            className={`skeleton h-4 rounded ${
                              column.align === "right"
                                ? "ml-auto"
                                : column.align === "center"
                                ? "mx-auto"
                                : ""
                            }`}
                            style={{
                              width: getSkeletonWidth(
                                column,
                                colIndex,
                                rowIndex,
                              ),
                            }}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </>
              ) : visibleData.length === 0 ? (
                <tr>
                  <td
                    colSpan={showCheckbox ? columns.length + 1 : columns.length}
                    className="px-4 py-10 text-center text-[0.875rem] text-ink-soft"
                  >
                    {resolvedEmptyMessage}
                  </td>
                </tr>
              ) : (
                visibleData.map((row, index) => {
                  const key = row[rowKey] ?? index;
                  const isSelected = selectedRows.includes(row[rowKey]);

                  return (
                    <tr
                      key={key}
                      onMouseEnter={() => setHoveredRow(key)}
                      onMouseLeave={() => setHoveredRow(null)}
                      className={`border-b border-outline-variant last:border-b-0 transition-colors ${
                        isSelected
                          ? "bg-secondary-container"
                          : "hover:bg-on-surface/8"
                      }`}
                    >
                      {showCheckbox && (
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            aria-label={lang === "en" ? `Select row ${index + 1}` : `Pilih baris ${index + 1}`}
                            checked={isSelected}
                            onChange={() => handleSelectRow(row[rowKey])}
                            className="checkbox checkbox-sm"
                          />
                        </td>
                      )}
                      {columns.map((column) => (
                        <td
                          key={`${key}-${column.key}`}
                          className={`max-w-[320px] whitespace-normal break-words px-4 py-3 text-[0.875rem] text-ink ${
                            ALIGN_CLASS[column.align || "left"]
                          }`}
                          style={{ maxWidth: column.maxWidth || 320, width: column.width }}
                        >
                          {column.render
                            ? column.render(
                                row[column.key],
                                row,
                                hoveredRow,
                                index,
                              )
                            : (row[column.key] ?? "-")}
                        </td>
                      ))}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {showPagination && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {/* Pills are separate controls now, so they need explicit gaps;
                the previous joined-border group did not. */}
            <nav
              aria-label={t("datatable.pageNav", "Navigasi halaman")}
              className="flex items-center gap-1"
            >
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => onPageChange?.(currentPage - 1)}
                className="h-10 px-4 rounded-full text-[0.875rem] text-primary border border-outline hover:bg-primary/8 disabled:text-on-surface/38 disabled:border-on-surface/12 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors"
              >
                {t("datatable.previous", "Sebelumnya")}
              </button>

              {pageNumbers.map((pageNumber) => (
                <button
                  key={pageNumber}
                  type="button"
                  aria-current={pageNumber === currentPage ? "page" : undefined}
                  onClick={() => onPageChange?.(pageNumber)}
                  className={`h-10 min-w-10 px-3 rounded-full text-[0.875rem] transition-colors ${
                    pageNumber === currentPage
                      ? "bg-primary text-on-primary font-medium"
                      : "text-on-surface-variant hover:bg-on-surface/8"
                  }`}
                >
                  {pageNumber}
                </button>
              ))}

              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => onPageChange?.(currentPage + 1)}
                className="h-10 px-4 rounded-full text-[0.875rem] text-primary border border-outline hover:bg-primary/8 disabled:text-on-surface/38 disabled:border-on-surface/12 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors"
              >
                {t("datatable.next", "Berikutnya")}
              </button>
            </nav>

            <p className="text-[0.875rem] text-ink-soft">
              {range.total === 0
                ? `0 ${t("datatable.of", "dari")} 0`
                : `${range.start}–${range.end} ${t("datatable.of", "dari")} ${range.total}`}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
