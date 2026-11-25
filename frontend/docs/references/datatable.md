# DataTable Component Reference

Reusable table component dengan layout card untuk menampilkan data dengan fitur:
- Search input di top left
- Items per page selector di top right (10, 25, 50, 100)
- Table di tengah
- Pagination di bottom left
- Info rentang data di bottom right

## Import

```javascript
import DataTable from "@/components/DataTable";
import { useDataTable } from "@/hooks/useDataTable";
```

## Layout

```
┌─────────────────────────────────────────────────┐
│ [Search Input]          Tampilkan [10 ▼]        │  ← Top Section
├─────────────────────────────────────────────────┤
│                    TABLE                        │  ← Table Section
│ Header Row                                      │
│ Data Row 1                                      │
│ Data Row 2                                      │
│ ...                                             │
├─────────────────────────────────────────────────┤
│ [Sebelumnya][1][2][Berikutnya]   1–10 dari 15   │  ← Bottom Section
└─────────────────────────────────────────────────┘
```

Toolbar dan baris bawah memakai `flex-col` di layar sempit dan `flex-row` mulai
breakpoint `sm`. Tabel memiliki horizontal scroll sendiri sehingga halaman tidak
ikut melebar.

Items per page selector hanya tampil jika `onItemsPerPageChange` diisi.

## Basic Usage

```javascript
export default function MyPage() {
  const [data, setData] = useState([]);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [totalItems, setTotalItems] = useState(0);

  const columns = [
    { key: "name", label: "Nama", sortable: true },
    { key: "email", label: "Email", sortable: true },
    {
      key: "actions",
      label: "Aksi",
      sortable: false,
      render: (_, row) => (
        <button onClick={() => handleEdit(row.id)}>Edit</button>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={data}
      searchValue={search}
      onSearchChange={setSearch}
      currentPage={page}
      totalPages={Math.ceil(totalItems / itemsPerPage)}
      onPageChange={setPage}
      itemsPerPage={itemsPerPage}
      onItemsPerPageChange={setItemsPerPage}
      totalItems={totalItems}
      isLoading={isLoading}
    />
  );
}
```

## Props

### Data & Display

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `columns` | Array | Required | Column definitions |
| `data` | Array | Required | Array of row objects |
| `rowKey` | String | `"id"` | Unique identifier key |
| `emptyMessage` | String | `"Tidak ada data"` | Empty state message |

### Search & Filter

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `searchValue` | String | `""` | Current search input |
| `onSearchChange` | Function | - | Callback when search changes |
| `searchPlaceholder` | String | `"Cari data..."` | Placeholder teks search |
| `showSearch` | Boolean | `true` | Show search input |
| `filters` | Object | - | Controlled `{ [columnKey]: value }` filter map |
| `onFilterChange` | Function | - | Callback `(columnKey, value)` for server-side filtering |

### Sorting

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `sortColumn` | String | - | Current sort column key |
| `sortDirection` | String | `"asc"` | `"asc"` or `"desc"` |
| `onSort` | Function | - | Callback `(column, direction)` |
| `allowSort` | Boolean | `true` | Enable sorting |

### Pagination & Items Per Page

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `currentPage` | Number | `1` | Current page |
| `totalPages` | Number | `1` | Total pages |
| `onPageChange` | Function | - | Callback `(pageNumber)` |
| `itemsPerPage` | Number | `10` | Items to display per page |
| `onItemsPerPageChange` | Function | - | Callback `(itemsPerPage)`. Selector disembunyikan jika prop ini kosong |
| `itemsPerPageOptions` | Array | `[10, 25, 50, 100]` | Pilihan pada selector |
| `totalItems` | Number | `data.length` | Total baris di server, dipakai untuk info rentang |
| `showPagination` | Boolean | `true` | Show pagination controls + info rentang |

### Row Selection

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `selectedRows` | Array | `[]` | Selected row keys |
| `onRowSelect` | Function | - | Callback `(selectedKeys)` |
| `showCheckbox` | Boolean | `false` | Show selection checkboxes |

### States

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `isLoading` | Boolean | `false` | Show loading spinner |

## Column Definition

Setiap column adalah object dengan struktur:

```javascript
{
  key: "fieldName",           // Required: Field key dari row object
  label: "Judul Kolom",       // Required: Header text
  sortable: true,             // Optional: Allow sorting (default: false)
  filterable: true,           // Optional: Render filter dropdown beside search
  searchable: true,           // Optional: Filter dropdown gets an inline search (use for Model/Line)
  filterOptions: ["A", "B"],  // Optional: Explicit options (strings or { value, label })
  filterValue: (v, row) => v, // Optional: String value used for filter options/matching
  align: "right",             // Optional: "left" (default), "center", "right"
  width: "200px",             // Optional: Column width
  render: (value, row) => ??? // Optional: Custom render function
}
```

Gunakan `align: "right"` untuk kolom aksi agar tombol rata kanan.

### Custom Render Function

Render function menerima 4 parameter:

```javascript
render: (cellValue, fullRow, hoveredRowKey, rowIndex) => {
  // cellValue: nilai dari key column
  // fullRow: seluruh row object
  // hoveredRowKey: key dari row yang sedang di-hover
  // rowIndex: index dari row (0-based)

  return <div>{cellValue}</div>;
}
```

Contoh:

```javascript
// Format nilai
{
  key: "price",
  label: "Harga",
  render: (value) => `Rp ${value.toLocaleString()}`,
}

// Render komponen
{
  key: "id",
  label: "Aksi",
  render: (value, row) => (
    <div className="flex gap-2">
      <button onClick={() => edit(row.id)}>Edit</button>
      <button onClick={() => delete(row.id)}>Delete</button>
    </div>
  ),
}

// Render dengan kondisi
{
  key: "status",
  label: "Status",
  render: (value) => (
    <span className={value === "active" ? "text-green-600" : "text-red-600"}>
      {value}
    </span>
  ),
}

// Render index
{
  key: "index",
  label: "No",
  render: (_, __, ___, index) => index + 1,
}
```

## useDataTable Hook

Custom hook untuk client-side data management:

```javascript
export default function MyPage() {
  const [allData, setAllData] = useState([]);

  const {
    paginatedData,           // Data yang sudah di-sort, filter, paginate
    sortedAndFiltered,       // Data yang sudah di-sort & filter (sebelum paginate)
    searchValue,             // Nilai search saat ini
    sortColumn,              // Kolom yang sedang di-sort
    sortDirection,           // Arah sort
    currentPage,             // Halaman saat ini
    totalPages,              // Total halaman
    selectedRows,            // Row yang dipilih
    handleSort,              // (column, direction)
    handleSearchChange,      // (value)
    handlePageChange,        // (pageNumber)
    handleRowSelect,         // (selectedKeys)
    reset,                   // Reset semua state
  } = useDataTable(allData, 'id');

  return (
    <DataTable
      columns={columns}
      data={paginatedData}
      searchValue={searchValue}
      onSearchChange={handleSearchChange}
      sortColumn={sortColumn}
      sortDirection={sortDirection}
      onSort={handleSort}
      currentPage={currentPage}
      totalPages={totalPages}
      onPageChange={handlePageChange}
      selectedRows={selectedRows}
      onRowSelect={handleRowSelect}
      showCheckbox={true}
    />
  );
}
```

## Styling

DataTable menggunakan Tailwind CSS dan DaisyUI. Warna mengikuti design tokens:

- Background: `bg-subtle` untuk header
- Border: `border-line` untuk pemisah
- Text: `text-ink` untuk normal, `text-ink-soft` untuk label

Jika perlu customize, pass className melalui render function.

### Catatan warna primary

Tema DaisyUI `corporate` di `src/app/globals.css` menimpa `--color-primary`,
sehingga utility `bg-primary` / `text-primary` **tidak** menghasilkan navy brand
`#20277D`. DataTable memakai nilai literal `bg-[#20277D]` untuk tombol halaman
aktif, ikon sort aktif, dan border focus. Pola yang sama dipakai
`src/components/layout/Header.jsx` dan `Sidebar.jsx`.

## Halaman yang Memakai DataTable

`master/bomlists`, `master/lines`, `master/models`, `master/uph`,
`master/users`, `manage/scannings`, `manage/repairs`,
`manage/scannings/history/[registId]`, `system/pins/create`,
`upload/production`.

Tidak memakai DataTable (sengaja): `dashboard` (pivot, header dari data),
`display` (layar pabrik, tema gelap sendiri), `manage/scannings/create`
(tabel konfirmasi di dalam modal).

## Loading State

Spinner dirender sebagai baris di dalam `<tbody>`, bukan menggantikan seluruh
card. Ini disengaja: versi lama melakukan early return saat `isLoading`, sehingga
input search ikut ter-unmount dan fokus hilang setelah satu karakter diketik.
Jangan kembalikan pola early return tersebut.

## Helper Murni

Logika pagination dipisah ke `src/lib/datatable.mjs` agar bisa diuji tanpa DOM:

- `getPageNumbers(currentPage, totalPages, maxVisible = 5)` — daftar nomor
  halaman yang tampil, selalu di dalam rentang valid.
- `getDisplayRange({ currentPage, itemsPerPage, totalItems, pageItemCount })` —
  `{ start, end, total }` untuk teks "1–10 dari 15"; `0 dari 0` saat kosong.
- `DEFAULT_ITEMS_PER_PAGE_OPTIONS` — `[10, 25, 50, 100]`.
- `sortRows(rows, column, direction)` — salinan terurut; input tidak dimutasi.
- `compareValues(a, b, direction)` — nilai kosong selalu di bawah; sadar angka,
  boolean, dan tanggal.
- `getFilterOptions(rows, column)` — daftar nilai unik terurut untuk dropdown
  filter kolom.
- `filterRows(rows, filters, columns)` — menyaring baris berdasarkan nilai
  dropdown yang aktif.

### Catatan sorting

Sorting client hanya benar jika seluruh data dimuat sekaligus (`/line`). Untuk
halaman dengan pagination server, mengurutkan di client hanya membalik baris pada
halaman yang tampil, bukan seluruh dataset. Backend saat ini **tidak** menerima
parameter sort (`orderBy` hardcoded), jadi halaman tersebut memakai
`allowSort={false}`.

Test: `node --test test/datatable.test.mjs`.

## Kontrak API Backend

Endpoint list mengembalikan `{ data, total, currentPages, totalPages }`
(`registscan` memakai `currentPage`). Teruskan `total` ke `totalItems` dan
`totalPages` ke `totalPages`; jangan hitung `totalPages` dari `data.length`
karena itu hanya panjang satu halaman.

## Contoh Lengkap

```javascript
"use client";
import DataTable from "@/components/DataTable";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import fetchWithAuth from "@/lib/fetchWithAuth";

export default function UsersPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "10");
  const search = searchParams.get("search") || "";

  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        const res = await fetchWithAuth(
          `/api/users?search=${encodeURIComponent(search)}&page=${page}&limit=${limit}`
        );

        if (res.error) {
          setError(res.error);
          return;
        }

        setData(res.data);
        setTotalItems(Number(res.total) || 0);
        setTotalPages(Number(res.totalPages) || 1);
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [page, limit, search]);

  const columns = [
    {
      key: "index",
      label: "No",
      render: (_, __, ___, index) => index + 1,
    },
    { key: "name", label: "Nama", sortable: false },
    { key: "email", label: "Email", sortable: false },
    {
      key: "role",
      label: "Role",
      render: (value) => (
        <span className="badge badge-secondary">{value}</span>
      ),
    },
    {
      key: "id",
      label: "Aksi",
      render: (value) => (
        <div className="flex gap-2">
          <button
            className="btn btn-sm"
            onClick={() => router.push(`/users/${value}`)}
          >
            Edit
          </button>
        </div>
      ),
    },
  ];

  if (error) return <div>Error: {error}</div>;

  return (
    <div className="p-4">
      <h1 className="text-2xl font-bold mb-4">Users</h1>
      <DataTable
        columns={columns}
        data={data}
        searchValue={search}
        onSearchChange={(value) => {
          router.push(`?search=${encodeURIComponent(value)}&page=1&limit=${limit}`);
        }}
        currentPage={page}
        totalPages={totalPages}
        onPageChange={(newPage) => {
          router.push(
            `?search=${encodeURIComponent(search)}&page=${newPage}&limit=${limit}`
          );
        }}
        itemsPerPage={limit}
        onItemsPerPageChange={(newLimit) => {
          router.push(
            `?search=${encodeURIComponent(search)}&page=1&limit=${newLimit}`
          );
        }}
        totalItems={totalItems}
        isLoading={isLoading}
        showPagination={true}
        showSearch={true}
        allowSort={false}
      />
    </div>
  );
}
```

## Tips

1. **Server vs Client Pagination**: Gunakan server-side pagination jika dataset besar (>1000 items). useDataTable untuk dataset kecil.

2. **Sorting**: Jika sorting di-server, set `allowSort={false}` dan handle sorting di API endpoint.

3. **Search**: Jika search di-server, set `onSearchChange` untuk call API. useDataTable melakukan search client-side.

4. **Performance**: Jika data banyak, gunakan `React.memo` untuk row components:
   ```javascript
   const UserRow = React.memo(({ row, onEdit }) => (
     <tr>
       <td>{row.name}</td>
       <td>
         <button onClick={() => onEdit(row.id)}>Edit</button>
       </td>
     </tr>
   ));
   ```

5. **Accessibility**: DataTable sudah memiliki proper labels dan keyboard support. Custom render functions harus tetap accessible.
