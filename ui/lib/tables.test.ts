/**
 * @see https://bun.sh/docs/test/writing
 */
import { expect, test } from "bun:test";
import { parse } from "yaml";
import { parseBase, toFilter, updateView, viewFilter } from "@/lib/base-file";
import { formatCondition, parseCondition } from "@/lib/conditions";
import { parseColumn, parseExpression } from "@/lib/expressions";
import { setProperty } from "@/lib/front-matter";

const NOW = new Date("2026-03-10T15:30:00");

const BASE = `# My tables
filters:
  and:
    - file.hasTag("book")
formulas:
  x: "price * 2"
properties:
  note.rating:
    displayName: Score
views:
  - type: table
    name: Best
    order: [file.name, rating, formula.x]
    sort:
      - property: rating
        direction: DESC
    filters:
      or:
        - rating > 7
        - not: ['status == "done"']
    columnSize:
      file.name: 200 # wide
`;

test("reads expressions", () => {
  const rating = { scope: "note", name: "rating" } as const;
  expect(parseExpression("rating > 7")).toEqual({
    type: "compare",
    property: rating,
    operator: "greater",
    value: { type: "number", value: 7 },
  });
  expect(parseExpression('7.5 >= note["rating"]')).toMatchObject({
    property: rating,
    operator: "lessOrEqual",
  });
  expect(
    parseExpression('!done && (автор != "Я\\"" || file.inFolder("a/b"))'),
  ).toMatchObject({
    type: "and",
    filters: [
      { type: "not", filter: { value: { value: true } } },
      {
        type: "or",
        filters: [
          { type: "not", filter: { value: { value: 'Я"' } } },
          { type: "inFolder", folder: "a/b" },
        ],
      },
    ],
  });
  expect(parseExpression('file.mtime > now() - "1 week"', NOW)).toMatchObject({
    value: { type: "date", value: "2026-03-03T15:30:00" },
  });
  expect(parseExpression('due < today() + "1M"', NOW)).toMatchObject({
    value: { value: "2026-04-10T00:00:00" },
  });
  expect(parseExpression('file.tags.containsAny("a", "b")')).toEqual({
    type: "or",
    filters: [
      { type: "hasTag", tag: "a" },
      { type: "hasTag", tag: "b" },
    ],
  });
  for (const source of [
    "",
    "a >",
    "a + 1 > 2",
    "formula.x > 1",
    'file.hasLink("a")',
    "a > b",
    "a.length > 1",
    "file.name > 'b'",
    "(a",
    "a b",
    "a @ 1",
  ]) {
    expect(() => parseExpression(source)).toThrow();
  }
});

test("converts conditions to expressions and back", () => {
  const cases = [
    ["rating", "greater", "7,5", "number", "rating > 7.5"],
    [
      "my prop",
      "notContains",
      'a"b',
      "text",
      '!note["my prop"].contains("a\\"b")',
    ],
    ["file.tags", "contains", "book", "list", 'file.hasTag("book")'],
    ["file.folder", "notContains", "a", "folder", '!file.inFolder("a")'],
    ["due", "less", "2026-01-02", "date", 'due < date("2026-01-02")'],
    ["done", "equal", "true", "boolean", "done == true"],
    ["true", "isFilled", "", "text", '!note["true"].isEmpty()'],
  ] as const;
  for (const [column, relation, value, kind, expected] of cases) {
    const property = parseColumn(column);
    const source = formatCondition({ property, relation, value }, kind) ?? "";
    expect(source).toBe(expected);
    expect(parseCondition(source)).toEqual({
      property,
      relation,
      value: value.replace(",", "."),
    });
  }
  const rating = { scope: "note", name: "rating" } as const;
  expect(
    formatCondition(
      { property: rating, relation: "less", value: "x" },
      "number",
    ),
  ).toBeNull();
  expect(parseCondition('due > now() - "7d"')).toBeNull();
});

test("reads and changes a file with tables", () => {
  const base = parseBase(BASE);
  const [view] = base.views;
  expect(view).toMatchObject({
    name: "Best",
    mode: "or",
    sort: [{ property: { name: "rating" }, isDescending: true }],
  });
  expect(view?.columns.map(({ scope }) => scope)).toEqual([
    "file",
    "note",
    "formula",
  ]);
  expect(base.labels.get("rating")).toBe("Score");
  expect(view && viewFilter(base, view)).toMatchObject({
    type: "and",
    filters: [{ type: "and", filters: [{ type: "hasTag" }] }, { type: "or" }],
  });

  const updated = updateView(BASE, 0, {
    sort: [],
    mode: "and",
    conditions: ["rating > 8"],
  });
  expect(updated).toContain("# My tables");
  expect(updated).toContain("# wide");
  const { sort, filters, columnSize } = parse(updated).views[0];
  expect(sort).toBeUndefined();
  expect(filters).toEqual({ and: ["rating > 8"] });
  expect(columnSize).toEqual({ "file.name": 200 });
  expect(parse(updated).formulas).toEqual({ x: "price * 2" });

  const created = updateView("", 0, { conditions: ["a"] });
  expect(parse(created).views[0].filters).toEqual({ and: ["a"] });
  expect(() => parseBase("- a\n")).toThrow();
  expect(() => parseBase("a: [")).toThrow();
  expect(() => toFilter({ xor: [] } as never)).toThrow();
});

test("changes only one property of a note", () => {
  const note = `---
# comment
rating: 7 # score
tags:
  - a
  - b
Name:   'x'
empty:
last: 1
---
rating: 1
---
`;
  expect(setProperty(note, "rating", 8)).toBe(
    note.replace("rating: 7 #", "rating: 8 #"),
  );
  expect(setProperty(note, "tags", ["c", "d, e"])).toBe(
    note.replace("tags:\n  - a\n  - b\n", 'tags: [c, "d, e"]\n'),
  );
  expect(setProperty(note, "name", "a: b")).toBe(
    note.replace("Name:   'x'", 'Name: "a: b"'),
  );
  expect(setProperty(note, "empty", true)).toBe(
    note.replace("empty:", "empty: true"),
  );
  expect(setProperty(note, "last", null)).toBe(
    note.replace("last: 1", "last:"),
  );
  expect(setProperty(note, "новае", "5")).toBe(
    note.replace("last: 1\n", 'last: 1\nновае: "5"\n'),
  );
  expect(setProperty("text\n---\n", "a", 1)).toBe(
    "---\na: 1\n---\ntext\n---\n",
  );
  expect(setProperty("---\n---\n", "a", 1)).toBe("---\na: 1\n---\n");
  expect(() => setProperty("---\na: [\n---\n", "b", 1)).toThrow();
});
