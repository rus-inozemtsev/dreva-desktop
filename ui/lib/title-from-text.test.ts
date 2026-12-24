/**
 * @see https://bun.sh/docs/test/writing
 */
import { expect, test } from "bun:test";
import { titleFromText } from "@/lib/title-from-text";

test("takes the title from the first line with text", () => {
  expect(titleFromText("\n## What to **buy**?\n\nMilk")).toBe("What to buy");
  expect(titleFromText("- [ ] Call [[Ann]]")).toBe("Call Ann");
  expect(titleFromText("---\ntags: [a]\n---\nПлан...\n")).toBe("План");
  expect(titleFromText("---\ntags: [a]\n---\n")).toBeNull();
  expect(titleFromText("---\nopen")).toBeNull();
});
