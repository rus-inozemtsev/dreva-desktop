/**
 * @see https://obsidian.md/help/properties
 * @see https://eemeli.org/yaml/#parsing-documents
 */
import { isMap, isNode, isScalar, parseDocument, stringify } from "yaml";

/** Value of a property. */
export type PropertyValue = string | number | boolean | null | PropertyValue[];

/** Block of properties at the start of a note. */
const BLOCK = /^(\uFEFF?---[ \t]*\n)([\s\S]*?)(^---[ \t]*(?:\n|$))/m;

/** Error about properties that are not valid. */
export class InvalidPropertiesError extends Error {}

/** Returns the text of a note after its block of properties. */
export function skipProperties(text: string): string {
  const match = text.match(BLOCK);
  return match?.index === 0 ? text.slice(match[0].length) : text;
}

/** Returns the text of a value in one line. */
function formatValue(value: PropertyValue): string {
  if (value === null || value === "") {
    return "";
  }
  return stringify(value, {
    collectionStyle: "flow",
    flowCollectionPadding: false,
    lineWidth: 0,
  }).trim();
}

/**
 * Changes one property of a note and returns the new text.
 *
 * - replaces only the value of the property
 * - adds the property to the end of the block if the note does not have it
 * - adds the block if the note does not have it
 */
export function setProperty(
  text: string,
  name: string,
  value: PropertyValue,
): string {
  const formatted = formatValue(value);
  const line = `${stringify(name).trim()}:${formatted && ` ${formatted}`}\n`;
  const match =
    text.startsWith("---") || text.startsWith("\uFEFF---")
      ? text.match(BLOCK)
      : null;
  if (!match || match.index !== 0) {
    const mark = text.startsWith("\uFEFF") ? "\uFEFF" : "";
    return `${mark}---\n${line}---\n${text.slice(mark.length)}`;
  }
  const [, open = "", front = "", close = ""] = match;
  const rest = text.slice(open.length + front.length + close.length);
  const document = parseDocument(front);
  const { contents } = document;
  if (document.errors.length > 0 || (contents !== null && !isMap(contents))) {
    throw new InvalidPropertiesError();
  }
  const pair = contents?.items.find(
    ({ key }) =>
      isScalar(key) &&
      String(key.value).normalize("NFC").toLowerCase() ===
        name.normalize("NFC").toLowerCase(),
  );
  if (!pair) {
    if (contents?.flow) {
      throw new InvalidPropertiesError();
    }
    const end = front && !front.endsWith("\n") ? "\n" : "";
    return `${open}${front}${end}${line}${close}${rest}`;
  }
  const keyEnd = isNode(pair.key) ? pair.key.range?.[1] : undefined;
  if (keyEnd === undefined) {
    throw new InvalidPropertiesError();
  }
  const start = front.indexOf(":", keyEnd) + 1;
  const valueEnd = isNode(pair.value) ? pair.value.range?.[1] : undefined;
  const end = Math.max(start, valueEnd ?? start);
  const tail = front.slice(end);
  const updated = `${front.slice(0, start)}${formatted && ` ${formatted}`}${
    tail.startsWith("\n") || tail === "" || /^[ \t]/.test(tail) ? "" : "\n"
  }${tail}`;
  if (parseDocument(updated).errors.length > 0) {
    throw new InvalidPropertiesError();
  }
  return `${open}${updated}${close}${rest}`;
}
