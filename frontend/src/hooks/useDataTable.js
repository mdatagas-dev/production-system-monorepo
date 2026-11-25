import { useState, useCallback, useMemo } from "react";

export function useDataTable(initialData = [], rowKey = "id") {
  const [sortColumn, setSortColumn] = useState(null);
  const [sortDirection, setSortDirection] = useState("asc");
  const [searchValue, setSearchValue] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedRows, setSelectedRows] = useState([]);
  const [itemsPerPage, setItemsPerPage] = useState(7);

  const handleSort = useCallback((column, direction) => {
    setSortColumn(column);
    setSortDirection(direction);
    setCurrentPage(1);
  }, []);

  const handleSearchChange = useCallback((value) => {
    setSearchValue(value);
    setCurrentPage(1);
  }, []);

  const handlePageChange = useCallback((page) => {
    setCurrentPage(page);
  }, []);

  const handleRowSelect = useCallback((rows) => {
    setSelectedRows(rows);
  }, []);

  const sortedAndFiltered = useMemo(() => {
    let result = [...initialData];

    // Filter berdasarkan search
    if (searchValue) {
      const lowerSearch = searchValue.toLowerCase();
      result = result.filter((item) =>
        Object.values(item).some((value) =>
          String(value).toLowerCase().includes(lowerSearch)
        )
      );
    }

    // Sort
    if (sortColumn) {
      result.sort((a, b) => {
        const aValue = a[sortColumn];
        const bValue = b[sortColumn];

        if (aValue === null || aValue === undefined) return 1;
        if (bValue === null || bValue === undefined) return -1;

        if (typeof aValue === "string") {
          return sortDirection === "asc"
            ? aValue.localeCompare(bValue)
            : bValue.localeCompare(aValue);
        }

        if (typeof aValue === "number") {
          return sortDirection === "asc" ? aValue - bValue : bValue - aValue;
        }

        return 0;
      });
    }

    return result;
  }, [initialData, searchValue, sortColumn, sortDirection]);

  const totalPages = Math.ceil(sortedAndFiltered.length / itemsPerPage) || 1;

  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return sortedAndFiltered.slice(startIndex, endIndex);
  }, [sortedAndFiltered, currentPage, itemsPerPage]);

  return {
    // Data
    paginatedData,
    sortedAndFiltered,
    selectedRows,

    // State
    sortColumn,
    sortDirection,
    searchValue,
    currentPage,
    totalPages,
    itemsPerPage,

    // Handlers
    handleSort,
    handleSearchChange,
    handlePageChange,
    handleRowSelect,
    setItemsPerPage,
    reset: () => {
      setSortColumn(null);
      setSortDirection("asc");
      setSearchValue("");
      setCurrentPage(1);
      setSelectedRows([]);
    },
  };
}
