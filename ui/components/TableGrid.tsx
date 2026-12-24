/**
 * @see https://www.w3.org/WAI/ARIA/apg/patterns/grid/
 */
import {
  type KeyboardEvent,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { SortKey } from "@/lib/base-file";
import { formatColumn, type Property } from "@/lib/expressions";
import type { PropertyValue } from "@/lib/front-matter";
import { titleOf } from "@/lib/paths";
import {
  describeValue,
  fromFieldText,
  isTitle,
  type KnownProperty,
  kindOf,
  labelOf,
  type TableRow,
  toFieldText,
} from "@/lib/table-data";

/** Properties of the grid. */
interface TableGridProps {
  title: string;
  columns: Property[];
  rows: TableRow[];
  sort: SortKey[];
  known: KnownProperty[];
  labels: Map<string, string>;
  onSort: (sort: SortKey[]) => void;
  onReorder: (columns: Property[]) => void;
  onOpen: (path: string) => void;
  onEdit: (path: string, column: string, value: PropertyValue) => void;
}

/** Steps between cells for the arrow keys. */
const STEPS: Record<string, [row: number, column: number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/** Styles of a cell with the focus. */
const FOCUS =
  "outline-none focus:bg-hover focus:ring-3 focus:ring-inset focus:ring-foreground/30";

/** Table of notes whose cells can be changed. */
export function TableGrid({
  title,
  columns,
  rows,
  sort,
  known,
  labels,
  onSort,
  onReorder,
  onOpen,
  onEdit,
}: TableGridProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const ref = useRef<HTMLTableElement>(null);
  const isCancelled = useRef(false);
  /** Note and column of the cell that had the focus last. */
  const focused = useRef<{ path: string; column: string } | null>(null);

  /** Moves the focus to a cell. The header has the row number zero. */
  const focusCell = (row: number, column: number) =>
    ref.current
      ?.querySelector<HTMLElement>(`[data-cell="${row}:${column}"]`)
      ?.focus();

  /** Returns the focus to the same cell after a new order of the rows. */
  const restoreFocus = useEffectEvent(() => {
    if (focused.current && document.activeElement === document.body) {
      const { path, column } = focused.current;
      const row = rows.findIndex((item) => item.path === path);
      const index = columns.findIndex((item) => formatColumn(item) === column);
      if (row >= 0 && index >= 0) {
        focusCell(row + 1, index);
      }
    }
  });

  useLayoutEffect(() => restoreFocus(), [rows]);

  const moveBetweenCells = (event: KeyboardEvent<HTMLElement>) => {
    const { cell } = (event.target as HTMLElement).dataset;
    const step = STEPS[event.key];
    if (!cell || !step || event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    event.preventDefault();
    const [row = 0, column = 0] = cell.split(":").map(Number);
    focusCell(row + step[0], column + step[1]);
  };

  /** Changes the order in turn: ascending, descending, none. */
  const toggleSort = (property: Property) => {
    const [current] = sort;
    const isCurrent =
      current && formatColumn(current.property) === formatColumn(property);
    onSort(
      isCurrent && current.isDescending
        ? []
        : [{ property, isDescending: Boolean(isCurrent) }],
    );
  };

  const moveColumn = (index: number, step: number) => {
    const column = columns[index];
    const target = index + step;
    if (column && target >= 0 && target < columns.length) {
      onReorder(columns.toSpliced(index, 1).toSpliced(target, 0, column));
      requestAnimationFrame(() => focusCell(0, target));
    }
  };

  return (
    <table
      ref={ref}
      role="grid"
      aria-label={title}
      onKeyDown={moveBetweenCells}
      onFocus={({ target }) => {
        const [row = 0, column = 0] = (target.dataset.cell ?? "")
          .split(":")
          .map(Number);
        const path = rows[row - 1]?.path;
        const property = columns[column];
        if (target.dataset.cell) {
          focused.current =
            path && property ? { path, column: formatColumn(property) } : null;
        }
      }}
      onBlur={({ relatedTarget }) => {
        if (relatedTarget && !ref.current?.contains(relatedTarget)) {
          focused.current = null;
        }
      }}
      className="min-w-full border-collapse text-sm"
    >
      <thead>
        <tr>
          {columns.map((column, index) => {
            const key = sort.find(
              ({ property }) => formatColumn(property) === formatColumn(column),
            );
            return (
              <th
                key={formatColumn(column)}
                data-cell={`0:${index}`}
                tabIndex={index === 0 ? 0 : -1}
                scope="col"
                aria-sort={
                  key ? (key.isDescending ? "descending" : "ascending") : "none"
                }
                onClick={() => toggleSort(column)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    toggleSort(column);
                  } else if (
                    event.altKey &&
                    (event.key === "ArrowLeft" || event.key === "ArrowRight")
                  ) {
                    event.preventDefault();
                    moveColumn(index, event.key === "ArrowLeft" ? -1 : 1);
                  }
                }}
                className={`cursor-default border-b border-foreground/30 px-3 py-2 text-left font-semibold whitespace-nowrap text-muted select-none ${FOCUS}`}
              >
                {labelOf(column, labels)}
                {key && (key.isDescending ? " ↓" : " ↑")}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ path, values }, rowIndex) => (
          <tr key={path} className="hover:bg-hover/60">
            {columns.map((column, index) => {
              const name = formatColumn(column);
              const cell = `${rowIndex + 1}:${index}`;
              const id = `${path}\n${name}`;
              const value = values[index] ?? null;
              const kind = kindOf(column, known);
              const isBoolean =
                column.scope === "note" &&
                (typeof value === "boolean" ||
                  (value === null && kind === "boolean"));
              const text = column.scope === "note" ? toFieldText(value) : null;
              const act = () => {
                if (isBoolean) {
                  onEdit(path, name, value !== true);
                } else if (text === null) {
                  onOpen(path);
                } else {
                  isCancelled.current = false;
                  setEditing(id);
                }
              };
              return (
                <td
                  key={name}
                  data-cell={cell}
                  tabIndex={-1}
                  onDoubleClick={() => {
                    if (!isBoolean && editing !== id) {
                      act();
                    }
                  }}
                  onKeyDown={(event) => {
                    if (
                      event.target === event.currentTarget &&
                      (event.key === "Enter" ||
                        (isBoolean && event.key === " "))
                    ) {
                      event.preventDefault();
                      act();
                    }
                  }}
                  className={`max-w-80 border-b border-line px-3 py-2 align-top ${kind === "number" || kind === "date" ? "tabular-nums whitespace-nowrap" : ""} ${FOCUS}`}
                >
                  {editing === id && text !== null ? (
                    <input
                      autoFocus
                      aria-label={labelOf(column, labels)}
                      type="text"
                      autoCorrect="off"
                      spellCheck={false}
                      placeholder={kind === "date" ? "2026-01-31" : undefined}
                      defaultValue={text}
                      onFocus={(event) => event.target.select()}
                      onKeyDown={(event) => {
                        if (event.nativeEvent.isComposing) {
                          return;
                        }
                        if (event.key === "Enter" || event.key === "Escape") {
                          event.preventDefault();
                          event.stopPropagation();
                          isCancelled.current = event.key === "Escape";
                          event.currentTarget.blur();
                          const [row = 0, position = 0] = cell
                            .split(":")
                            .map(Number);
                          requestAnimationFrame(() => focusCell(row, position));
                        }
                      }}
                      onBlur={(event) => {
                        setEditing(null);
                        const next = event.target.value;
                        if (!isCancelled.current && next !== text) {
                          onEdit(path, name, fromFieldText(next, value, kind));
                        }
                      }}
                      className="-mx-1 w-full min-w-24 rounded border border-field bg-surface px-1 outline-none"
                    />
                  ) : isTitle(column) ? (
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => onOpen(path)}
                      className="min-w-40 text-left font-medium hover:underline"
                    >
                      {titleOf(path)}
                    </button>
                  ) : isBoolean ? (
                    <input
                      type="checkbox"
                      tabIndex={-1}
                      aria-label={labelOf(column, labels)}
                      checked={value === true}
                      onChange={act}
                      className="ui-checkbox block"
                    />
                  ) : (
                    <span className="line-clamp-3 break-words">
                      {describeValue(column, value)}
                    </span>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
