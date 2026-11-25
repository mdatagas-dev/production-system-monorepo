# DataTable Component Implementation

Date: 2026-11-09

## Summary

Implemented comprehensive DataTable component with card-based layout to replace all existing table implementations. DataTable provides unified handling of sorting, filtering, pagination, row selection with consistent UI/UX.

Layout:
- Top left: Search input + Filter button
- Top right: Items per page selector (25, 50, 100, 1000)
- Center: Table with sortable columns
- Bottom left: Info display (showing X-Y of Z items)
- Bottom right: Pagination controls

Key features:
- Sortable columns with visual indicators (up/down/neutral icons)
- Real-time search/filter with toggle
- Server-side pagination integration
- Items per page selector with 4 options
- Row selection with checkboxes (optional)
- Customizable column rendering
- Loading states and empty states
- Responsive design with horizontal scroll on mobile
- Card-based layout with borders and subtle backgrounds
- Accessible with proper ARIA labels

## Affected Areas

### New Files Created
- `src/components/DataTable.jsx` — Main DataTable component
- `src/hooks/useDataTable.js` — Custom hook for client-side data management

### Updated Files
- `src/app/bomlist/BomlistClient.jsx` — Replaced table with DataTable
- `src/app/line/page.jsx` — Replaced table with DataTable
- `src/app/registscan/RegistScanClient.jsx` — Replaced table with DataTable
- `src/app/modeltv/ModelTVClient.jsx` — Replaced table with DataTable

## Implementation Details

### DataTable Props
```javascript
{
  columns,              // Array of column definitions
  data,                 // Array of data rows
  searchValue,          // Current search input
  onSearchChange,       // Callback for search changes
  sortColumn,           // Current sort column key
  sortDirection,        // 'asc' or 'desc'
  onSort,               // Callback for sort changes
  currentPage,          // Current page number
  totalPages,           // Total number of pages
  onPageChange,         // Callback for page changes
  selectedRows,         // Array of selected row keys
  onRowSelect,          // Callback for row selection
  rowKey,               // Key property for rows (default: 'id')
  isLoading,            // Loading state
  emptyMessage,         // Empty state message
  showSearch,           // Toggle search input (default: true)
  showPagination,       // Toggle pagination (default: true)
  showCheckbox,         // Toggle row selection (default: false)
  allowSort,            // Toggle sorting (default: true)
}
```

### Column Definition
```javascript
{
  key,                  // Data key from row object
  label,                // Column header label
  sortable,             // Boolean - allow sorting
  width,                // Optional CSS width
  render,               // Optional custom render function
}
```

### useDataTable Hook
Provides client-side state management for:
- Sorting
- Searching (global across all fields)
- Pagination
- Row selection

Usage:
```javascript
const {
  paginatedData,
  sortedAndFiltered,
  sortColumn,
  sortDirection,
  handleSort,
  handleSearchChange,
  handlePageChange,
  // ... and more
} = useDataTable(data, 'id')
```

## Design Compliance

- Colors: Uses design tokens (`primary`, `subtle`, `ink`, `line`)
- Typography: Uses text sizing utility classes
- Spacing: 4px scale (padding, gaps)
- Accessibility:
  - Semantic HTML (`<table>`, `<thead>`, `<tbody>`)
  - Proper ARIA labels on interactive elements
  - Keyboard navigation support
  - Focus management on sortable headers
- Responsive: Horizontal scroll on mobile with border

## Verification

```
npm run build — ✓ Compiled successfully
npm run dev — App runs without errors
```

Checked pages:
- ✓ /bomlist — DataTable with search, items per page (25), pagination, actions
- ✓ /line — DataTable with fixed 25 items, no pagination
- ✓ /registscan — DataTable with search, items per page selector, pagination
- ✓ /modeltv — DataTable with image rendering, search, items per page selector, pagination

All pages load correctly with new card-based DataTable layout. No regressions observed.

## Notes

- DataTable uses server-side pagination (pagination is passed from parent component)
- useDataTable hook provides client-side alternatives if needed
- Sorting/search disabled in current implementations (allowSort={false}) to maintain server API pagination
- Future enhancement: Implement column visibility toggle
- ESLint issue with 'minimatch' is pre-existing and not related to this change
