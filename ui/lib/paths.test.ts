/**
 * @see https://bun.sh/docs/test/writing
 */
import { expect, test } from "bun:test";
import {
  deriveTitle,
  findByLink,
  movedPath,
  resolveAddress,
  withTitle,
} from "@/lib/paths";

test("finds a note by a name and by a path", () => {
  const paths = ["b/Note.md", "Note.md", "a/b/Other.md", "Йод.md"];
  expect(findByLink(paths, "note")).toBe("Note.md");
  expect(findByLink(paths, "b/note.md")).toBe("b/Note.md");
  expect(findByLink(paths, "b/Other")).toBe("a/b/Other.md");
  expect(findByLink(paths, "И\u0306од")).toBe("Йод.md");
  expect(findByLink(paths, "ote")).toBeUndefined();
});

test("resolves addresses inside the folder", () => {
  expect(resolveAddress("a/n.md", "../img/p%20q.png?x#y")).toBe("img/p q.png");
  expect(resolveAddress("a/n.md", "p.png")).toBe("a/p.png");
  expect(resolveAddress("a/n.md", "/p.png")).toBe("p.png");
  expect(resolveAddress("a/n.md", "../../p.png")).toBeNull();
});

test("changes paths", () => {
  expect(withTitle("a/Old.MD", "New")).toBe("a/New.MD");
  expect(movedPath("a/b/c.md", "a", "z")).toBe("z/b/c.md");
  expect(movedPath("ab/c.md", "a", "z")).toBe("ab/c.md");
});

test("takes a title from a text", () => {
  expect(deriveTitle("# Лён\n\nблакітны")).toEqual({
    title: "Лён",
    content: "блакітны",
  });
  expect(deriveTitle("a/b: c\nd")).toEqual({
    title: "a b c",
    content: "a/b: c\nd",
  });
  expect(deriveTitle("...\n")).toBeNull();
});
