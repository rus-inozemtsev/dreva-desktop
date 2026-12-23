/**
 * @see https://github.com/syntax-tree/mdast-util-find-and-replace#api
 * @see https://unifiedjs.com/learn/guide/create-a-remark-plugin/
 * @see https://help.obsidian.md/embeds
 */
import type { Image, Link, Root } from "mdast";
import { findAndReplace } from "mdast-util-find-and-replace";

/** Link or embedded file, with an optional heading and an optional text. */
const LINK = /(!?)\[\[([^[\]|#\n]+)(#[^[\]|\n]*)?(?:\|([^[\]\n]*))?\]\]/g;

/** Name of a picture. */
const PICTURE = /\.(png|jpe?g|gif|webp|svg|avif|heic)$/i;

/** Properties of a note at the start of its text. */
const FRONT_MATTER = /^---[ \t]*\r?\n[\s\S]*?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/;

/** Starts of the addresses that stand for links between files in the rendered text. */
const PREFIXES = { note: "#note=", picture: "#picture=" };

/** Kind of a link between files. */
type LinkKind = keyof typeof PREFIXES;

/** Removes the byte order mark and the properties from a text. */
export function stripFrontMatter(text: string): string {
  return text.replace(/^\ufeff/, "").replace(FRONT_MATTER, "");
}

/** Remark plugin that turns links between files into Markdown links and pictures. */
export function remarkWikiLinks() {
  return (tree: Root) => {
    findAndReplace(tree, [
      LINK,
      (
        _match: string,
        mark: string,
        name: string,
        heading = "",
        text = "",
      ): Link | Image => {
        const target = name.trim();
        const value = text.trim() || `${target}${heading}`;
        if (mark && PICTURE.test(target)) {
          return {
            type: "image",
            url: `${PREFIXES.picture}${encodeURIComponent(target)}`,
            alt: value,
          };
        }
        return {
          type: "link",
          url: `${PREFIXES.note}${encodeURIComponent(target)}`,
          children: [{ type: "text", value }],
        };
      },
    ]);
  };
}

/** Returns the target of a link between files, or null for another address. */
export function readTarget(
  kind: LinkKind,
  address: string | undefined,
): string | null {
  const prefix = PREFIXES[kind];
  return address?.startsWith(prefix)
    ? decodeURIComponent(address.slice(prefix.length))
    : null;
}
