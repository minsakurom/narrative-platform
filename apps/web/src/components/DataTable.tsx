import type { KeyboardEvent, ReactNode } from "react";
import { t } from "../i18n";

export interface DataTableColumn<T> {
  readonly id: string;
  readonly header: ReactNode;
  readonly cell: (row: T) => ReactNode;
  readonly align?: "left" | "right" | "center";
  readonly width?: string;
  readonly hideOnCompact?: boolean;
}

export interface DataTableProps<T> {
  readonly columns: readonly DataTableColumn<T>[];
  readonly rows: readonly T[];
  readonly getRowKey: (row: T) => string;
  readonly caption?: string;
  readonly describedBy?: string;
  readonly onRowActivate?: (row: T) => void;
  readonly activeRowKey?: string;
  readonly emptyContent?: ReactNode;
  readonly className?: string;
}

export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  caption,
  describedBy,
  onRowActivate,
  activeRowKey,
  emptyContent,
  className,
}: DataTableProps<T>) {
  const classes = ["data-table-wrap", className].filter(Boolean).join(" ");

  function handleRowKeyDown(event: KeyboardEvent<HTMLTableRowElement>, row: T): void {
    if (onRowActivate === undefined) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onRowActivate(row);
    }
  }

  return (
    <div className={classes}>
      <table className="data-table" aria-describedby={describedBy}>
        {caption !== undefined ? (
          <caption className="data-table__caption">{t(caption)}</caption>
        ) : null}
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                data-align={column.align ?? "left"}
                data-hide-compact={column.hideOnCompact === true ? "true" : undefined}
                style={column.width !== undefined ? { width: column.width } : undefined}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr className="data-table__empty-row">
              <td colSpan={columns.length}>
                {emptyContent ?? <span className="subtle">{t("No records available.")}</span>}
              </td>
            </tr>
          ) : (
            rows.map((row) => {
              const key = getRowKey(row);
              const interactive = onRowActivate !== undefined;
              return (
                <tr
                  key={key}
                  className={
                    interactive ? "data-table__row data-table__row--interactive" : "data-table__row"
                  }
                  data-active={activeRowKey === key ? "true" : undefined}
                  tabIndex={interactive ? 0 : undefined}
                  onClick={interactive ? () => onRowActivate(row) : undefined}
                  onKeyDown={interactive ? (event) => handleRowKeyDown(event, row) : undefined}
                >
                  {columns.map((column) => (
                    <td
                      key={column.id}
                      data-align={column.align ?? "left"}
                      data-hide-compact={column.hideOnCompact === true ? "true" : undefined}
                    >
                      {column.cell(row)}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
