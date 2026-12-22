import type { ReactNode } from "react";

import { Icon } from "@/shared/components/ui/Icon";

export type DataTableColumn<T> = {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
};

type DataTableProps<T> = {
  /** Names the table for assistive technology. */
  label: string;
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  emptyLabel?: string;
  isLoading?: boolean;
};

const skeletonWidths = ["72%", "54%", "64%", "48%"];

export function DataTable<T>({
  label,
  columns,
  rows,
  getRowKey,
  emptyLabel = "No records yet.",
  isLoading = false,
}: DataTableProps<T>) {
  // Rows already on screen stay put during a reload.
  const showSkeleton = isLoading && rows.length === 0;

  return (
    <>
      <p className="visually-hidden" role="status">
        {showSkeleton ? `Loading ${label.toLowerCase()}` : ""}
      </p>
      <div aria-label={label} className="table-shell" role="region" tabIndex={0}>
        <table aria-busy={showSkeleton || undefined}>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} scope="col">
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {showSkeleton ? (
              skeletonWidths.map((_, rowIndex) => (
                <tr aria-hidden="true" className="skeleton-row" key={rowIndex}>
                  {columns.map((column, columnIndex) => (
                    <td key={column.key}>
                      <span
                        className="skeleton"
                        style={{ width: skeletonWidths[(rowIndex + columnIndex) % skeletonWidths.length] }}
                      />
                    </td>
                  ))}
                </tr>
              ))
            ) : rows.length > 0 ? (
              rows.map((row) => (
                <tr className="data-row" key={getRowKey(row)}>
                  {columns.map((column) => (
                    <td data-label={column.header} key={column.key}>
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td className="empty-row" colSpan={columns.length}>
                  <Icon name="empty" size={28} />
                  <span>{emptyLabel}</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
