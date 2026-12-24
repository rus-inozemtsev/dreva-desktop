/**
 * Removes the marks of Markdown from a short text.
 *
 * - replaces links with their names
 * - removes the marks of headings, quotes, lists and tasks
 * - removes the marks of bold text, code and tables
 * - joins the lines
 */
export function plainText(markdown: string): string {
  return markdown
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/(^|\s)#{1,6}(?=\s)/g, "$1")
    .replace(/(^|\s)[-*+]\s\[[ xX]\](?=\s)/g, "$1")
    .replace(/^\s*(?:>|[-*+])\s/gm, "")
    .replace(/\*\*|__|`|\||-{3,}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
