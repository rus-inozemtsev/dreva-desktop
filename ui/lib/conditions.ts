/**
 * @see https://obsidian.md/help/bases/syntax
 */
import {
  type Filter,
  formatLiteral,
  formatProperty,
  type Literal,
  type Operator,
  type Property,
  parseExpression,
} from "@/lib/expressions";

/** Kind of the values of a property. */
export type Kind = "text" | "number" | "boolean" | "date" | "list" | "folder";

/** Relation between a property and a value in the form with conditions. */
export type Relation =
  Operator | "notEqual" | "contains" | "notContains" | "isEmpty" | "isFilled";

/** Condition that the form can show and change. */
export interface Condition {
  property: Property;
  relation: Relation;
  value: string;
}

/** Relations that suit each kind of values. */
export const RELATIONS: Record<Kind, Relation[]> = {
  text: ["contains", "notContains", "equal", "notEqual", "isFilled", "isEmpty"],
  number: [
    "equal",
    "notEqual",
    "greater",
    "greaterOrEqual",
    "less",
    "lessOrEqual",
    "isFilled",
    "isEmpty",
  ],
  boolean: ["equal", "notEqual"],
  date: [
    "equal",
    "greater",
    "greaterOrEqual",
    "less",
    "lessOrEqual",
    "isFilled",
    "isEmpty",
  ],
  list: ["contains", "notContains", "isFilled", "isEmpty"],
  folder: ["contains", "notContains"],
};

/** Returns true if a relation needs a value. */
export function hasValue(relation: Relation): boolean {
  return relation !== "isEmpty" && relation !== "isFilled";
}

/** Converts the text of a field to a value of the given kind. */
function toLiteral(
  kind: Kind,
  relation: Relation,
  text: string,
): Literal | null {
  switch (kind) {
    case "number": {
      const value = Number(text.replace(",", "."));
      return text.trim() && Number.isFinite(value)
        ? { type: "number", value }
        : null;
    }
    case "boolean":
      return { type: "boolean", value: text === "true" };
    case "date":
      return relation === "equal"
        ? { type: "text", value: text }
        : { type: "date", value: text };
    default:
      return { type: "text", value: text };
  }
}

/** Converts a condition to an expression. Returns null if the value does not suit the property. */
export function formatCondition(
  { property, relation, value }: Condition,
  kind: Kind,
): string | null {
  const name = formatProperty(property);
  if (!hasValue(relation)) {
    return `${relation === "isFilled" ? "!" : ""}${name}.isEmpty()`;
  }
  const literal = toLiteral(kind, relation, value.trim());
  if (!literal || value.trim() === "") {
    return null;
  }
  const text = formatLiteral(literal);
  if (relation === "contains" || relation === "notContains") {
    const sign = relation === "contains" ? "" : "!";
    if (property.scope === "file" && property.name === "tags") {
      return `${sign}file.hasTag(${text})`;
    }
    if (property.scope === "file" && property.name === "folder") {
      return `${sign}file.inFolder(${text})`;
    }
    return `${sign}${name}.contains(${text})`;
  }
  const sign = {
    equal: "==",
    notEqual: "!=",
    less: "<",
    lessOrEqual: "<=",
    greater: ">",
    greaterOrEqual: ">=",
  }[relation as Operator | "notEqual"];
  return `${name} ${sign} ${text}`;
}

/** Converts a filter to a condition. Returns null if the form cannot show it. */
function toCondition(filter: Filter): Condition | null {
  switch (filter.type) {
    case "not": {
      const condition = toCondition(filter.filter);
      const opposite: Partial<Record<Relation, Relation>> = {
        equal: "notEqual",
        contains: "notContains",
        isEmpty: "isFilled",
      };
      const relation = condition && opposite[condition.relation];
      return relation ? { ...condition, relation } : null;
    }
    case "compare": {
      const { property, operator, value } = filter;
      return value.type === "date" && value.isRelative
        ? null
        : { property, relation: operator, value: String(value.value) };
    }
    case "contains":
      return filter.place === "anywhere" && filter.value.type === "text"
        ? {
            property: filter.property,
            relation: "contains",
            value: filter.value.value,
          }
        : null;
    case "isEmpty":
      return { property: filter.property, relation: "isEmpty", value: "" };
    case "hasTag":
      return {
        property: { scope: "file", name: "tags" },
        relation: "contains",
        value: filter.tag,
      };
    case "inFolder":
      return {
        property: { scope: "file", name: "folder" },
        relation: "contains",
        value: filter.folder,
      };
    default:
      return null;
  }
}

/** Reads a condition from an expression. Returns null if the form cannot show it. */
export function parseCondition(source: string): Condition | null {
  try {
    return toCondition(parseExpression(source));
  } catch {
    return null;
  }
}
