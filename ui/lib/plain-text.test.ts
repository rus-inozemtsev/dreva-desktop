/**
 * @see https://bun.sh/docs/test
 */
import { expect, test } from "bun:test";
import { plainText } from "@/lib/plain-text";

test("removes the marks of Markdown and keeps the words", () => {
  expect(
    plainText(
      "## План\n- [x] Письмо, см. [[Дом/Письмо|письмо]] и [сайт](https://a.b)\n> **Важно** 2 - 1 = `1`",
    ),
  ).toBe("План Письмо, см. письмо и сайт Важно 2 - 1 = 1");
});
