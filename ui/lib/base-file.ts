/**
 * @see https://obsidian.md/help/bases/syntax
 * @see https://eemeli.org/yaml/#documents
 */
import { type Document, isMap, isSeq, parseDocument } from "yaml";
import {
  type Filter,
  formatColumn,
  type Property,
  parseColumn,
  parseExpression,
  UnsupportedError,
} from "@/lib/expressions";

/** Way to join the conditions of a view. */
export type Mode = "and" | "or" | "not";

/** Filter in a file: an expression or a group of filters. */
export type FilterNode = string | { [mode in Mode]?: FilterNode[] };

/** Order of the notes of a view. */
export interface SortKey {
  property: Property;
  isDescending: boolean;
}

/** Table with its own filters, columns and order. */
export interface View {
  name: string;
  columns: Property[];
  sort: SortKey[];
  /** Property by which the notes are grouped. */
  group: SortKey | null;
  mode: Mode;
  conditions: FilterNode[];
  limit: number | null;
}

/** Contents of a file with tables. */
export interface BaseFile {
  document: Document;
  views: View[];
  /** Filter of all views. */
  filter: FilterNode | null;
  /** Names of the columns by the names of the properties. */
  labels: Map<string, string>;
}

/** Text of a new file. */
export const NEW_TABLE = `views:
  - type: table
    name: Table
    order:
      - file.name
`;

/** Error about a file that is not a valid table. */
export class InvalidBaseError extends Error {}

/** Converts a value from a file to an object. */
function toRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** Reads the order of the notes. */
function readSort(value: unknown): SortKey[] {
  return (Array.isArray(value) ? value : [value]).flatMap((item) => {
    const { property, direction } = toRecord(item);
    return typeof property === "string"
      ? [
          {
            property: parseColumn(property),
            isDescending: String(direction).toUpperCase() === "DESC",
          },
        ]
      : [];
  });
}

/** Divides a filter into the way to join its conditions and the conditions. */
function readConditions(value: unknown): Pick<View, "mode" | "conditions"> {
  if (typeof value === "string") {
    return { mode: "and", conditions: value.trim() ? [value] : [] };
  }
  const group = toRecord(value);
  const modes = Object.keys(group);
  const [mode] = modes;
  if (
    modes.length === 1 &&
    (mode === "and" || mode === "or" || mode === "not") &&
    Array.isArray(group[mode])
  ) {
    return { mode, conditions: group[mode] as FilterNode[] };
  }
  return {
    mode: "and",
    conditions: modes.length > 0 ? [value as FilterNode] : [],
  };
}

/** Reads a view. */
function readView(value: unknown, index: number): View {
  const { name, order, sort, groupBy, filters, limit } = toRecord(value);
  const columns = (Array.isArray(order) ? order : [])
    .filter((column) => typeof column === "string")
    .map(parseColumn);
  return {
    name: typeof name === "string" && name ? name : `Table ${index + 1}`,
    columns: columns.length > 0 ? columns : [{ scope: "file", name: "name" }],
    sort: readSort(sort),
    group: readSort(groupBy)[0] ?? null,
    limit: typeof limit === "number" && limit > 0 ? limit : null,
    ...readConditions(filters),
  };
}

/** Reads a file with tables. Throws an error if it is not valid. */
export function parseBase(text: string): BaseFile {
  const document = parseDocument(text);
  if (
    document.errors.length > 0 ||
    (document.contents !== null && !isMap(document.contents))
  ) {
    throw new InvalidBaseError();
  }
  const { views, filters, properties } = toRecord(document.toJS());
  const labels = new Map<string, string>();
  for (const [name, options] of Object.entries(toRecord(properties))) {
    const { displayName } = toRecord(options);
    if (typeof displayName === "string") {
      labels.set(formatColumn(parseColumn(name)), displayName);
    }
  }
  const { conditions } = readConditions(filters);
  return {
    document,
    views: (Array.isArray(views) && views.length > 0 ? views : [{}]).map(
      readView,
    ),
    filter: conditions.length > 0 ? (filters as FilterNode) : null,
    labels,
  };
}

/** Changes of a view. */
export type ViewChanges = Partial<
  Pick<View, "columns" | "sort" | "mode" | "conditions">
>;

/**
 * Changes a view and returns the new text of the file.
 *
 * - replaces only the changed keys of the view
 * - removes the keys that become empty
 * - keeps the other keys and the comments
 */
export function updateView(
  text: string,
  index: number,
  changes: ViewChanges,
): string {
  const document = parseDocument(text);
  const current = parseBase(text).views[index];
  if (!isSeq(document.get("views"))) {
    document.set("views", [{ type: "table", name: "Table" }]);
  }
  const set = (key: string, value: unknown) => {
    if (value === null) {
      document.deleteIn(["views", index, key]);
    } else {
      document.setIn(["views", index, key], document.createNode(value));
    }
  };
  if (changes.columns) {
    set("order", changes.columns.map(formatColumn));
  }
  if (changes.sort) {
    set(
      "sort",
      changes.sort.length > 0
        ? changes.sort.map(({ property, isDescending }) => ({
            property: formatColumn(property),
            direction: isDescending ? "DESC" : "ASC",
          }))
        : null,
    );
  }
  if (changes.mode || changes.conditions) {
    const mode = changes.mode ?? current?.mode ?? "and";
    const conditions = changes.conditions ?? current?.conditions ?? [];
    set("filters", conditions.length > 0 ? { [mode]: conditions } : null);
  }
  return document.toString({
    lineWidth: 0,
    flowCollectionPadding: /[[{] /.test(text),
  });
}

/** Converts a filter from a file to a filter for the index. */
export function toFilter(node: FilterNode, now = new Date()): Filter {
  if (typeof node === "string") {
    return parseExpression(node, now);
  }
  const filters = Object.entries(toRecord(node)).map(
    ([mode, items]): Filter => {
      if (!Array.isArray(items)) {
        throw new UnsupportedError(mode);
      }
      const inner = items.map((item: FilterNode) => toFilter(item, now));
      switch (mode) {
        case "and":
        case "or":
          return { type: mode, filters: inner };
        case "not":
          return { type: "not", filter: { type: "or", filters: inner } };
        default:
          throw new UnsupportedError(mode);
      }
    },
  );
  return filters.length === 1 && filters[0]
    ? filters[0]
    : { type: "and", filters };
}

/** Returns the filter of a view together with the filter of all views. */
export function viewFilter({ filter }: BaseFile, view: View): Filter {
  const own = toFilter({ [view.mode]: view.conditions });
  return {
    type: "and",
    filters: [
      ...(filter ? [toFilter(filter)] : []),
      ...(view.conditions.length > 0 ? [own] : []),
    ],
  };
}

/** Returns the text of a filter for the user. */
export function describeFilter(node: FilterNode): string {
  if (typeof node === "string") {
    return node;
  }
  return Object.entries(node)
    .map(([mode, items]) => `${mode}(${items.map(describeFilter).join(", ")})`)
    .join(", ");
}
