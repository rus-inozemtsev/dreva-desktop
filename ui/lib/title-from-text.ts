import { skipProperties } from "@/lib/front-matter";
import { deriveTitle } from "@/lib/paths";
import { plainText } from "@/lib/plain-text";

/** Characters that some file systems do not allow in a name, and dots at its end. */
const UNSUPPORTED = /[<>"?*]|[.\s]+$/g;

/**
 * Takes the title of a note from its first line with text.
 *
 * - skips the block of properties
 * - removes the marks of Markdown and the characters that a file name cannot have
 * - returns null if the line has no suitable characters
 */
export function titleFromText(text: string): string | null {
  const [line = ""] = skipProperties(text).trim().split("\n", 1);
  const title = deriveTitle(plainText(line))?.title;
  return title?.replace(UNSUPPORTED, "").trim() || null;
}
