/**
 * @see https://obsidian.md/help/bases/syntax
 * @see https://obsidian.md/help/bases/functions
 */

/** Property of a file, a note or a formula. */
export interface Property {
  scope: "file" | "note" | "formula";
  name: string;
}

/** Value of an expression. */
export type Literal =
  | { type: "number"; value: number }
  | { type: "boolean"; value: boolean }
  | { type: "text"; value: string }
  | { type: "date"; value: string; isRelative?: boolean };

/** Comparison of a property with a value. */
export type Operator =
  "equal" | "less" | "lessOrEqual" | "greater" | "greaterOrEqual";

/** Condition for notes. */
export type Filter =
  | { type: "and" | "or"; filters: Filter[] }
  | { type: "not"; filter: Filter }
  | { type: "compare"; property: Property; operator: Operator; value: Literal }
  | {
      type: "contains";
      property: Property;
      value: Literal;
      place: "anywhere" | "start" | "end";
    }
  | { type: "isEmpty"; property: Property }
  | { type: "hasProperty"; name: string }
  | { type: "hasTag"; tag: string }
  | { type: "inFolder"; folder: string };

/** Operand of a comparison. */
type Operand =
  | { kind: "property"; property: Property }
  | { kind: "literal"; literal: Literal }
  | { kind: "empty" }
  | { kind: "filter"; filter: Filter };

/** Parts of an expression: a text, a number, a name or a sign. */
const TOKEN =
  /\s*(?:("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\d+(?:\.\d+)?)|([\p{L}_][\p{L}\p{N}_]*)|(&&|\|\||[=!<>]=|[<>!()[\].,+-]))/uy;

/** Name that needs no quotes in an expression. */
const PLAIN_NAME = /^[\p{L}_][\p{L}\p{N}_]*$/u;

/** Words that have a meaning of their own in expressions. */
const RESERVED = new Set([
  "file",
  "note",
  "formula",
  "this",
  "true",
  "false",
  "null",
]);

/** Date with an optional time. */
const DATE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?)?$/;

/** Length of time. */
const DURATION = /^\s*(-?\d+(?:\.\d+)?)\s*([a-zA-Z]+)\s*$/;

/** Comparison for each sign. */
const OPERATORS: Record<string, Operator> = {
  "==": "equal",
  "<": "less",
  "<=": "lessOrEqual",
  ">": "greater",
  ">=": "greaterOrEqual",
};

/** Comparison after the exchange of the operands. */
const MIRRORED: Record<Operator, Operator> = {
  equal: "equal",
  less: "greater",
  lessOrEqual: "greaterOrEqual",
  greater: "less",
  greaterOrEqual: "lessOrEqual",
};

/** Error about an expression that the app cannot calculate. */
export class UnsupportedError extends Error {}

/** Creates a filter that is satisfied if the given one is not. */
export function negate(filter: Filter): Filter {
  return { type: "not", filter };
}

/** Returns a date as a local ISO 8601 text without a time zone. */
export function formatDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()];
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()];
  return `${day.map(pad).join("-")}T${time.map(pad).join(":")}`;
}

/** Adds a length of time to a date. Returns null if the length is not valid. */
function addDuration(date: Date, text: string, sign: number): Date | null {
  const [, digits, unit = ""] = text.match(DURATION) ?? [];
  if (!digits) {
    return null;
  }
  const amount = Number(digits) * sign;
  const result = new Date(date);
  const name = unit === "M" ? unit : unit.toLowerCase().replace(/s$/, "");
  switch (name || "s") {
    case "y":
    case "year":
      result.setFullYear(result.getFullYear() + amount);
      break;
    case "M":
    case "month":
      result.setMonth(result.getMonth() + amount);
      break;
    case "w":
    case "week":
      result.setDate(result.getDate() + amount * 7);
      break;
    case "d":
    case "day":
      result.setDate(result.getDate() + amount);
      break;
    case "h":
    case "hour":
      result.setTime(result.getTime() + amount * 3_600_000);
      break;
    case "m":
    case "minute":
      result.setTime(result.getTime() + amount * 60_000);
      break;
    case "s":
    case "second":
      result.setTime(result.getTime() + amount * 1000);
      break;
    default:
      return null;
  }
  return result;
}

/** Splits an expression into its parts. */
function tokenize(source: string): string[] {
  const tokens: string[] = [];
  TOKEN.lastIndex = 0;
  while (source.slice(TOKEN.lastIndex).trim()) {
    const match = TOKEN.exec(source);
    if (!match) {
      throw new UnsupportedError(source);
    }
    tokens.push(match[0].trim());
  }
  return tokens;
}

/** Reads a text in quotes. */
function unquote(token: string): string {
  return token
    .slice(1, -1)
    .replace(/\\(.)/g, (_, char: string) =>
      char === "n" ? "\n" : char === "t" ? "\t" : char,
    );
}

/** Reader of one expression. */
class Parser {
  readonly #tokens: string[];
  readonly #source: string;
  readonly #now: Date;
  #position = 0;

  constructor(source: string, now: Date) {
    this.#source = source;
    this.#tokens = tokenize(source);
    this.#now = now;
  }

  /** Reads the whole expression. */
  parse(): Filter {
    const filter = this.#or();
    if (this.#peek() !== undefined) {
      this.#fail();
    }
    return filter;
  }

  #fail(): never {
    throw new UnsupportedError(this.#source);
  }

  #peek(): string | undefined {
    return this.#tokens[this.#position];
  }

  /** Skips the next part if it is equal to the given one. */
  #take(token: string): boolean {
    if (this.#peek() !== token) {
      return false;
    }
    this.#position += 1;
    return true;
  }

  #expect(token: string): void {
    if (!this.#take(token)) {
      this.#fail();
    }
  }

  #next(): string {
    const token = this.#peek() ?? this.#fail();
    this.#position += 1;
    return token;
  }

  #or(): Filter {
    const filters = [this.#and()];
    while (this.#take("||")) {
      filters.push(this.#and());
    }
    return filters.length === 1 && filters[0]
      ? filters[0]
      : { type: "or", filters };
  }

  #and(): Filter {
    const filters = [this.#not()];
    while (this.#take("&&")) {
      filters.push(this.#not());
    }
    return filters.length === 1 && filters[0]
      ? filters[0]
      : { type: "and", filters };
  }

  #not(): Filter {
    if (this.#take("!")) {
      return negate(this.#not());
    }
    if (this.#take("(")) {
      const filter = this.#or();
      this.#expect(")");
      return filter;
    }
    return this.#comparison();
  }

  /** Reads a comparison, a function with a yes or no answer, or a property with such a value. */
  #comparison(): Filter {
    const left = this.#operand();
    const sign = this.#peek() ?? "";
    if (sign !== "!=" && !OPERATORS[sign]) {
      if (left.kind === "filter") {
        return left.filter;
      }
      if (left.kind === "property") {
        return {
          type: "compare",
          property: left.property,
          operator: "equal",
          value: { type: "boolean", value: true },
        };
      }
      return this.#fail();
    }
    this.#position += 1;
    const right = this.#operand();
    const operator = OPERATORS[sign] ?? "equal";
    const filter = this.#compare(left, operator, right);
    return sign === "!=" ? negate(filter) : filter;
  }

  #compare(left: Operand, operator: Operator, right: Operand): Filter {
    if (left.kind !== "property") {
      return right.kind === "property"
        ? this.#compare(right, MIRRORED[operator], left)
        : this.#fail();
    }
    const { property } = left;
    if (right.kind === "empty" && operator === "equal") {
      return { type: "isEmpty", property };
    }
    if (right.kind !== "literal") {
      return this.#fail();
    }
    let value = right.literal;
    if (value.type === "text" && operator !== "equal") {
      if (!DATE.test(value.value)) {
        return this.#fail();
      }
      value = { type: "date", value: value.value };
    }
    return { type: "compare", property, operator, value };
  }

  #operand(): Operand {
    const token = this.#next();
    if (/^["']/.test(token)) {
      return {
        kind: "literal",
        literal: { type: "text", value: unquote(token) },
      };
    }
    if (/^\d/.test(token)) {
      return {
        kind: "literal",
        literal: { type: "number", value: Number(token) },
      };
    }
    if (token === "-" && /^\d/.test(this.#peek() ?? "")) {
      return {
        kind: "literal",
        literal: { type: "number", value: -Number(this.#next()) },
      };
    }
    if (token === "true" || token === "false") {
      return {
        kind: "literal",
        literal: { type: "boolean", value: token === "true" },
      };
    }
    if (token === "null") {
      return { kind: "empty" };
    }
    if (!PLAIN_NAME.test(token)) {
      return this.#fail();
    }
    if (this.#peek() === "(") {
      return this.#date(token);
    }
    return this.#property(token);
  }

  /** Reads a date and the lengths of time that are added to it. */
  #date(name: string): Operand {
    const args = this.#arguments();
    let date = new Date(this.#now);
    if (name === "today" && args.length === 0) {
      date.setHours(0, 0, 0, 0);
    } else if (name === "date" && args[0]?.type === "text") {
      const text = args[0].value;
      if (!DATE.test(text)) {
        return this.#fail();
      }
      date = new Date(text.length === 10 ? `${text}T00:00` : text);
      if (!/^[+-]$/.test(this.#peek() ?? "")) {
        return { kind: "literal", literal: { type: "date", value: text } };
      }
    } else if (name !== "now" || args.length > 0) {
      return this.#fail();
    }
    for (;;) {
      const sign = this.#take("+") ? 1 : this.#take("-") ? -1 : 0;
      if (!sign) {
        break;
      }
      const token = this.#next();
      const next = /^["']/.test(token)
        ? addDuration(date, unquote(token), sign)
        : null;
      date = next ?? this.#fail();
    }
    return {
      kind: "literal",
      literal: { type: "date", value: formatDate(date), isRelative: true },
    };
  }

  /** Reads the values in the parentheses of a function. */
  #arguments(): Literal[] {
    const args: Literal[] = [];
    this.#expect("(");
    while (!this.#take(")")) {
      if (args.length > 0) {
        this.#expect(",");
      }
      const operand = this.#operand();
      args.push(operand.kind === "literal" ? operand.literal : this.#fail());
    }
    return args;
  }

  /** Reads a property and the function after it. */
  #property(first: string): Operand {
    let property: Property = { scope: "note", name: first };
    if (first === "file" || first === "note" || first === "formula") {
      if (this.#take("[")) {
        property = { scope: first, name: unquote(this.#next()) };
        this.#expect("]");
      } else {
        this.#expect(".");
        property = { scope: first, name: this.#next() };
      }
      if (this.#peek() === "(") {
        return first === "file"
          ? this.#fileFunction(property.name)
          : this.#fail();
      }
    }
    if (property.scope === "formula") {
      return this.#fail();
    }
    if (this.#take(".")) {
      return this.#function(property, this.#next());
    }
    return { kind: "property", property };
  }

  #fileFunction(name: string): Operand {
    const texts = this.#arguments().map((value) =>
      value.type === "text" ? value.value : this.#fail(),
    );
    const [first] = texts;
    if (first === undefined) {
      return this.#fail();
    }
    switch (name) {
      case "hasTag": {
        const filters: Filter[] = texts.map((tag) => ({ type: "hasTag", tag }));
        return {
          kind: "filter",
          filter:
            filters.length === 1 && filters[0]
              ? filters[0]
              : { type: "or", filters },
        };
      }
      case "inFolder":
        return { kind: "filter", filter: { type: "inFolder", folder: first } };
      case "hasProperty":
        return { kind: "filter", filter: { type: "hasProperty", name: first } };
      default:
        return this.#fail();
    }
  }

  #function(property: Property, name: string): Operand {
    const args = this.#arguments();
    const search = (
      value: Literal,
      place: "anywhere" | "start" | "end" = "anywhere",
    ): Filter =>
      property.scope === "file" && property.name === "tags"
        ? value.type === "text" && place === "anywhere"
          ? { type: "hasTag", tag: value.value }
          : this.#fail()
        : { type: "contains", property, value, place };
    const [first] = args;
    if (name === "isEmpty" && !first) {
      return { kind: "filter", filter: { type: "isEmpty", property } };
    }
    if (!first) {
      return this.#fail();
    }
    switch (name) {
      case "contains":
        return { kind: "filter", filter: search(first) };
      case "startsWith":
        return { kind: "filter", filter: search(first, "start") };
      case "endsWith":
        return { kind: "filter", filter: search(first, "end") };
      case "containsAny":
        return {
          kind: "filter",
          filter: { type: "or", filters: args.map((value) => search(value)) },
        };
      case "containsAll":
        return {
          kind: "filter",
          filter: { type: "and", filters: args.map((value) => search(value)) },
        };
      default:
        return this.#fail();
    }
  }
}

/** Converts an expression to a filter. Throws an error if the app cannot calculate the expression. */
export function parseExpression(source: string, now = new Date()): Filter {
  return new Parser(source, now).parse();
}

/** Returns the text of a property for an expression. */
export function formatProperty({ scope, name }: Property): string {
  if (scope !== "note") {
    return PLAIN_NAME.test(name)
      ? `${scope}.${name}`
      : `${scope}[${JSON.stringify(name)}]`;
  }
  return PLAIN_NAME.test(name) && !RESERVED.has(name)
    ? name
    : `note[${JSON.stringify(name)}]`;
}

/** Returns the text of a value for an expression. */
export function formatLiteral({ type, value }: Literal): string {
  return type === "date"
    ? `date(${JSON.stringify(value)})`
    : JSON.stringify(value);
}

/** Reads the name of a column. */
export function parseColumn(column: string): Property {
  const [, scope, name] = column.match(/^(file|note|formula)\.(.+)$/su) ?? [];
  return scope && name
    ? { scope: scope as Property["scope"], name }
    : { scope: "note", name: column };
}

/** Returns the name of a column. */
export function formatColumn({ scope, name }: Property): string {
  return scope === "note" && !/^(file|note|formula)\./.test(name)
    ? name
    : `${scope}.${name}`;
}
