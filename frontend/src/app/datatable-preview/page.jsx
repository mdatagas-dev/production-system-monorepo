"use client";

import { useEffect, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import DataTable from "@/components/DataTable";
import { PageContainer } from "@/components/layout/PageContainer";

const ALL_ROWS = [
  "asdasd", "Merek", "3M", "Fluke", "Stanley", "Makita", "Bosch", "Epson",
  "Lenovo", "Dell", "Acer", "Asus", "HP", "Canon", "Brother",
].map((name, index) => ({ id: index + 1, name }));

export default function DataTablePreviewPage() {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState("");
  const [sortColumn, setSortColumn] = useState(null);
  const [sortDirection, setSortDirection] = useState("asc");
  // Mimic the real pages: every search/sort/page change triggers a fetch
  // that flips isLoading, which is what makes the input lose focus.
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setIsLoading(true);
    const timer = setTimeout(() => setIsLoading(false), 150);
    return () => clearTimeout(timer);
  }, [search, page, limit, sortColumn, sortDirection]);

  const filtered = ALL_ROWS.filter((row) =>
    row.name.toLowerCase().includes(search.toLowerCase()),
  );
  const sorted = sortColumn
    ? [...filtered].sort((a, b) =>
        sortDirection === "asc"
          ? String(a[sortColumn]).localeCompare(String(b[sortColumn]))
          : String(b[sortColumn]).localeCompare(String(a[sortColumn])),
      )
    : filtered;
  const rows = sorted.slice((page - 1) * limit, page * limit);

  const columns = [
    {
      key: "index",
      label: "No.",
      render: (_, __, ___, index) => (page - 1) * limit + index + 1,
      width: "80px",
    },
    { key: "name", label: "Nama", sortable: true },
    {
      key: "id",
      label: "Aksi",
      align: "right",
      render: () => (
        <div className="flex gap-2 justify-end">
          <button className="btn btn-sm btn-ghost border border-line-strong text-primary">
            <Pencil className="w-4 h-4" />
          </button>
          <button className="btn btn-sm btn-ghost border border-line-strong text-danger-ink">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <PageContainer
      title="Brands"
      actions={<button className="btn btn-primary">Tambah</button>}
    >
      <DataTable
        columns={columns}
        data={rows}
        isLoading={isLoading}
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Ketik sesuatu..."
        sortColumn={sortColumn}
        sortDirection={sortDirection}
        onSort={(column, direction) => {
          setSortColumn(column);
          setSortDirection(direction);
        }}
        currentPage={page}
        totalPages={Math.max(1, Math.ceil(sorted.length / limit))}
        onPageChange={setPage}
        itemsPerPage={limit}
        onItemsPerPageChange={(value) => {
          setLimit(value);
          setPage(1);
        }}
        totalItems={sorted.length}
        rowKey="id"
      />
    </PageContainer>
  );
}
