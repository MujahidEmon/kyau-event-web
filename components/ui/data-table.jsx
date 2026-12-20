"use client";

import { EmptyState } from "./state";

function pageWindow(page, totalPages) {
  const size = 5;
  let start = Math.max(1, page - Math.floor(size / 2));
  const end = Math.min(totalPages, start + size - 1);
  start = Math.max(1, end - size + 1);
  const pages = [];
  for (let index = start; index <= end; index += 1) pages.push(index);
  return pages;
}

export function DataTable({
  columns,
  rows,
  rowKey = "id",
  loading = false,
  empty,
  meta,
  onPageChange,
  footer,
  ariaLabel,
  className = "",
}) {
  const showEmpty = !loading && (!rows || rows.length === 0);
  const page = meta?.page ?? 1;
  const totalPages = meta?.totalPages ?? 1;
  const total = meta?.total ?? 0;
  const limit = meta?.limit ?? 20;

  const keyFor = (row, index) => {
    if (typeof rowKey === "function") return rowKey(row, index);
    if (rowKey && row?.[rowKey] !== undefined && row?.[rowKey] !== null) return row[rowKey];
    return row?.id ?? index;
  };

  return (
    <div className={className}>
      <div className="twrap">
        <table className="dt wide" aria-label={ariaLabel ?? "Data table"} aria-busy={loading || undefined}>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} className={column.className} scope="col">
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: 5 }).map((_, rowIndex) => (
                  <tr key={`skeleton-${rowIndex}`}>
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={column.className}
                        data-l={column.label || undefined}
                      >
                        <div
                          className="skel"
                          aria-hidden="true"
                          style={{ height: 10, width: rowIndex === 0 ? "70%" : "50%" }}
                        />
                      </td>
                    ))}
                  </tr>
                ))
              : rows?.map((row, rowIndex) => (
                  <tr key={keyFor(row, rowIndex)}>
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={column.className}
                        data-l={column.label || undefined}
                      >
                        {column.render ? column.render(row) : row[column.key]}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>

      {showEmpty ? (
        empty ?? (
          <EmptyState
            icon="search"
            title="Nothing to show"
            description="No records match the current filters."
          />
        )
      ) : null}

      {meta && total > 0 && onPageChange ? (
        <nav className="pager" aria-label="Pagination">
          <span className="t-cap muted">
            Showing {(page - 1) * limit + 1}–{Math.min(total, page * limit)} of {total}
          </span>
          <div className="pages">
            <button
              type="button"
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              aria-label="Previous page"
            >
              ‹
            </button>
            {pageWindow(page, totalPages).map((number) => (
              <button
                type="button"
                key={number}
                className={number === page ? "on" : undefined}
                onClick={() => onPageChange(number)}
                aria-current={number === page ? "page" : undefined}
                aria-label={`Page ${number}`}
              >
                {number}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages}
              aria-label="Next page"
            >
              ›
            </button>
          </div>
        </nav>
      ) : null}

      {footer}
    </div>
  );
}
