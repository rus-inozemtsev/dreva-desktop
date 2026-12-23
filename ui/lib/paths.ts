/**
 * @see https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/normalize
 */

/** Extension of a file with a note or a table. */
const EXTENSION = /\.(?:md|base)$/i;

/** Extension of a file with a table. */
const TABLE_EXTENSION = /\.base$/i;

/** Characters that a name of a file cannot have, because links or file systems use them. */
const RESERVED = /[[\]|#^/\\:\p{Cc}]/gu;

/** Largest number of characters in a title that is taken from a text. */
const MAX_DERIVED_LENGTH = 80;

/** Returns the last part of a path. */
export function fileName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/** Returns true if a path leads to a table. */
export function isTable(path: string): boolean {
  return TABLE_EXTENSION.test(path);
}

/** Returns the folder of a path, or null at the top level. */
export function folderOf(path: string): string | null {
  const index = path.lastIndexOf("/");
  return index === -1 ? null : path.slice(0, index);
}

/** Joins a folder and a name. */
export function joinPath(folder: string | null, name: string): string {
  return folder ? `${folder}/${name}` : name;
}

/** Returns the title of a note by the path of its file. */
export function titleOf(path: string): string {
  return fileName(path).replace(EXTENSION, "");
}

/** Returns the path of a note after a change of its title. Keeps the extension of the file. */
export function withTitle(path: string, title: string): string {
  const [extension = ""] = path.match(EXTENSION) ?? [];
  return joinPath(folderOf(path), `${title}${extension}`);
}

/** Returns the path of an item after a move of an item that is or contains it. */
export function movedPath(path: string, from: string, to: string): string {
  if (path === from) {
    return to;
  }
  return path.startsWith(`${from}/`) ? `${to}${path.slice(from.length)}` : path;
}

/** Returns true if the item is the given one or lies inside it. */
export function isInside(path: string, parent: string): boolean {
  return path === parent || path.startsWith(`${parent}/`);
}

/**
 * Finds the file to which an address in a note leads.
 *
 * - removes the query and the heading
 * - follows the address from the folder of the note
 * - returns null for an address that leads out of the opened folder
 */
export function resolveAddress(note: string, address: string): string | null {
  let path = address.replace(/[?#].*$/, "");
  try {
    path = decodeURIComponent(path);
  } catch {
    return null;
  }
  const parts = path.startsWith("/") ? [] : (folderOf(note)?.split("/") ?? []);
  for (const part of path.split("/")) {
    if (part === "..") {
      if (parts.pop() === undefined) {
        return null;
      }
    } else if (part && part !== ".") {
      parts.push(part);
    }
  }
  return parts.join("/") || null;
}

/** Converts a path or a link to the form in which they are compared. */
function normalize(path: string): string {
  return path
    .replace(/^\/+/, "")
    .replace(EXTENSION, "")
    .normalize("NFC")
    .toLowerCase();
}

/**
 * Finds the file to which a link leads by its name or path.
 *
 * - looks for the full path
 * - otherwise looks for the file with this name whose path ends with the link
 * - with equal names, prefers the shortest path
 */
export function findByLink(paths: string[], link: string): string | undefined {
  const target = normalize(link);
  const matches = paths.filter((path) => {
    const candidate = normalize(path);
    return candidate === target || candidate.endsWith(`/${target}`);
  });
  const depth = (path: string) => path.split("/").length;
  return (
    matches.find((path) => normalize(path) === target) ??
    matches.toSorted((a, b) => depth(a) - depth(b))[0]
  );
}

/**
 * Takes the title of a new note from its text.
 *
 * - takes the first line with text, without the marks of a heading and the reserved characters
 * - shortens a long line
 * - removes the line from the text if the title repeats it in full
 * - returns null if the line has no suitable characters
 */
export function deriveTitle(
  content: string,
): { title: string; content: string } | null {
  const text = content.trim();
  const [line = ""] = text.split("\n", 1);
  const heading = line.replace(/^#{1,6}\s+/, "").trim();
  const clean = heading
    .replace(RESERVED, " ")
    .replace(/\s+/g, " ")
    .replace(/^[.\s]+/, "");
  const title = [...clean].slice(0, MAX_DERIVED_LENGTH).join("").trim();
  if (!title) {
    return null;
  }
  return {
    title,
    content: title === heading ? text.slice(line.length).trim() : text,
  };
}
