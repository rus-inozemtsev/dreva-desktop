/**
 * @see https://github.com/remarkjs/react-markdown#appendix-b-components
 * @see https://github.com/remarkjs/remark-gfm
 * @see https://v2.tauri.app/reference/javascript/api/namespacecore/#convertfilesrc
 */
import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { readTarget, remarkWikiLinks, stripFrontMatter } from "@/lib/markdown";
import { findByLink, joinPath, resolveAddress } from "@/lib/paths";
import type { Contents } from "@/lib/types";

/** Address with a scheme. */
const EXTERNAL = /^[a-z][a-z\d+.-]*:/i;

/** Properties of the rendered text. */
interface PreviewProps {
  /** Full path of the opened folder. */
  root: string;
  /** Path of the note. */
  path: string;
  text: string;
  contents: Contents;
  onOpen: (path: string) => void;
  /** Handles a link to a note that does not exist. */
  onCreate: (title: string) => void;
}

/** Rendered Markdown with links between notes and local pictures. A link without a note is dashed. */
export function Preview({
  root,
  path,
  text,
  contents,
  onOpen,
  onCreate,
}: PreviewProps) {
  const paths = contents.notes.map(({ id }) => id);

  /** Returns the address of a picture for the window. */
  const pictureSource = (address = "") => {
    if (EXTERNAL.test(address)) {
      return address;
    }
    const target = readTarget("picture", address);
    const file = target
      ? findByLink(contents.pictures, target)
      : resolveAddress(path, address);
    return file ? convertFileSrc(joinPath(root, file)) : undefined;
  };

  return (
    <div className="markdown select-text">
      <Markdown
        remarkPlugins={[remarkGfm, remarkWikiLinks]}
        components={{
          a({ href = "", children }) {
            const target = readTarget("note", href);
            const address = EXTERNAL.test(href)
              ? null
              : resolveAddress(path, href);
            const note = target
              ? findByLink(paths, target)
              : paths.find((item) => item === address);
            if (target || note) {
              return (
                <button
                  type="button"
                  onClick={() => (note ? onOpen(note) : onCreate(target ?? ""))}
                  className={`inline border-b text-left outline-none hover:border-foreground focus-visible:border-foreground ${note ? "border-foreground/30" : "border-dashed border-foreground/50 text-muted"}`}
                >
                  {children}
                </button>
              );
            }
            return (
              <a
                href={href}
                onClick={(event) => {
                  event.preventDefault();
                  if (EXTERNAL.test(href)) {
                    void invoke("open_link", { url: href });
                  }
                }}
              >
                {children}
              </a>
            );
          },
          input({ checked }) {
            return (
              <input
                type="checkbox"
                checked={checked === true}
                readOnly
                aria-readonly
                tabIndex={-1}
                className="ui-checkbox pointer-events-none mr-1.5 align-text-bottom"
              />
            );
          },
          img({ src, alt }) {
            return (
              <img
                src={pictureSource(typeof src === "string" ? src : "")}
                alt={alt}
              />
            );
          },
        }}
      >
        {stripFrontMatter(text)}
      </Markdown>
    </div>
  );
}
