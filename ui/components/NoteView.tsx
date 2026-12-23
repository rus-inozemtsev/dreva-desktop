/**
 * @see https://react.dev/reference/react/useSyncExternalStore
 * @see https://v2.tauri.app/develop/calling-rust/
 */
import { invoke } from "@tauri-apps/api/core";
import {
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Editor } from "@/components/Editor";
import { Preview } from "@/components/Preview";
import { flattenTree } from "@/lib/folders";
import { errorText, texts } from "@/lib/messages";
import type { NoteSession, Resolution } from "@/lib/note-session";
import {
  fileName,
  findByLink,
  folderOf,
  joinPath,
  titleOf,
  withTitle,
} from "@/lib/paths";
import { useShortcuts } from "@/lib/shortcuts";
import { TEXT_BUTTON } from "@/lib/styles";
import type { Contents } from "@/lib/types";

/** Indentation of one level of the folder list. */
const INDENT = "\u00a0\u00a0\u00a0";

/** Properties of the open note. */
interface NoteViewProps {
  root: string;
  session: NoteSession;
  contents: Contents;
  isEditing: boolean;
  onToggleEditing: () => void;
  onOpen: (path: string) => void;
  onCreate: (title: string, folder: string | null) => void;
  /** Renames or moves the note. Returns false if the user cancels it. */
  onMove: (from: string, to: string) => Promise<boolean>;
  onRemove: () => void;
  /** Copies the note to the account. Absent if the folder is synchronized. */
  onUpload?: () => void;
}

/** Properties of a message with buttons. */
interface ChoiceProps {
  text: string;
  children: ReactNode;
}

/** Message about a note that waits for a decision of the user. */
function Choice({ text, children }: ChoiceProps) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-baseline gap-x-5 gap-y-2 rounded-xl border border-danger/40 p-4"
    >
      <p className="w-full">{text}</p>
      {children}
    </div>
  );
}

/** Open note: the title, the folder, the text and the notes that link to it. */
export function NoteView({
  root,
  session,
  contents,
  isEditing,
  onToggleEditing,
  onOpen,
  onCreate,
  onMove,
  onRemove,
  onUpload,
}: NoteViewProps) {
  const { path, draft, state, revision } = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
  );
  const [title, setTitle] = useState(titleOf(path));
  const [error, setError] = useState("");
  const [backlinks, setBacklinks] = useState<string[]>([]);

  const titleRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLSelectElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => setTitle(titleOf(path)), [path]);

  useEffect(() => {
    let isCurrent = true;
    invoke<string[]>("find_backlinks", { path }).then(
      (found) => {
        if (isCurrent) {
          setBacklinks(found);
        }
      },
      () => undefined,
    );
    return () => {
      isCurrent = false;
    };
  }, [path, contents]);

  /** Runs a change and shows its error. */
  const run = async (change: () => Promise<unknown>) => {
    setError("");
    try {
      await change();
    } catch (cause) {
      setError(errorText(cause));
    }
  };

  const rename = () => {
    const next = title.trim();
    if (!next || next === titleOf(path)) {
      setTitle(titleOf(path));
      return;
    }
    void run(async () => {
      if (!(await onMove(path, withTitle(path, next)))) {
        setTitle(titleOf(path));
      }
    });
  };

  const resolve = (resolution: Resolution) =>
    void run(() => session.resolve(resolution));

  /** Moves the focus to the editor or to the rendered text. */
  const focusContent = () => {
    const content = contentRef.current;
    (content?.querySelector<HTMLElement>(".cm-content") ?? content)?.focus();
  };

  const reveal = () => void run(() => invoke("reveal_item", { path }));

  useShortcuts({
    toggleEditing: () => {
      onToggleEditing();
      contentRef.current?.focus();
    },
    rename: () => titleRef.current?.select(),
    move: () => folderRef.current?.focus(),
    remove: onRemove,
    reveal,
    upload: onUpload,
  });

  const paths = contents.notes.map(({ id }) => id);
  const suggestions = paths
    .filter((item) => item !== path)
    .map((item) =>
      findByLink(paths, titleOf(item)) === item
        ? titleOf(item)
        : item.replace(/\.md$/i, ""),
    );

  const status = {
    saved: texts.saved,
    saving: texts.saving,
    failed: texts.saveFailed,
    conflict: "",
    missing: "",
  }[state];

  return (
    <article className="flex min-w-0 flex-col gap-5">
      <input
        ref={titleRef}
        value={title}
        aria-label={texts.title}
        autoCorrect="off"
        spellCheck={false}
        onChange={(event) => setTitle(event.target.value)}
        onBlur={rename}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            focusContent();
          } else if (event.key === "Escape") {
            setTitle(titleOf(path));
          }
        }}
        className="w-full bg-transparent font-heading text-3xl font-semibold tracking-tight outline-none"
      />
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2 text-base">
        <button type="button" onClick={onToggleEditing} className={TEXT_BUTTON}>
          {isEditing ? texts.read : texts.edit}
        </button>
        <select
          ref={folderRef}
          aria-label={texts.folder}
          value={folderOf(path) ?? ""}
          onChange={(event) => {
            const folder = event.target.value || null;
            void run(() => onMove(path, joinPath(folder, fileName(path))));
          }}
          className="max-w-48 truncate bg-transparent outline-none hover:underline focus-visible:underline"
        >
          <option value="">{texts.noFolder}</option>
          {flattenTree(contents.folders).map(({ folder, depth }) => (
            <option key={folder.id} value={folder.id}>
              {INDENT.repeat(depth)}
              {folder.name}
            </option>
          ))}
        </select>
        <button type="button" onClick={reveal} className={TEXT_BUTTON}>
          {texts.reveal}
        </button>
        {onUpload && (
          <button type="button" onClick={onUpload} className={TEXT_BUTTON}>
            {texts.upload}
          </button>
        )}
        <button type="button" onClick={onRemove} className={TEXT_BUTTON}>
          {texts.remove}
        </button>
        <span
          role="status"
          className={`ml-auto ${state === "failed" ? "text-danger" : "text-muted"}`}
        >
          {status}
        </span>
      </div>

      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      {state === "conflict" && (
        <Choice text={texts.changedElsewhere}>
          <button
            type="button"
            onClick={() => resolve("both")}
            className={TEXT_BUTTON}
          >
            {texts.keepBoth}
          </button>
          <button
            type="button"
            onClick={() => resolve("mine")}
            className={TEXT_BUTTON}
          >
            {texts.keepMine}
          </button>
          <button
            type="button"
            onClick={() => resolve("other")}
            className={TEXT_BUTTON}
          >
            {texts.takeOther}
          </button>
        </Choice>
      )}
      {state === "missing" && (
        <Choice text={texts.fileGone}>
          <button
            type="button"
            onClick={() => resolve("mine")}
            className={TEXT_BUTTON}
          >
            {texts.restoreFile}
          </button>
        </Choice>
      )}

      <div ref={contentRef} tabIndex={-1} className="outline-none">
        {isEditing ? (
          <Editor
            key={revision}
            initialText={draft}
            label={titleOf(path)}
            hint={texts.placeholder}
            takesFocus={revision === 0}
            titles={suggestions}
            onChange={(text) => session.edit(text)}
          />
        ) : (
          <Preview
            root={root}
            path={path}
            text={draft}
            contents={contents}
            onOpen={onOpen}
            onCreate={(target) => onCreate(target, folderOf(path))}
          />
        )}
      </div>

      {backlinks.length > 0 && (
        <section className="mt-6 border-t border-line pt-4">
          <h2 className="text-lg">{texts.backlinks}</h2>
          <ul className="mt-1">
            {backlinks.map((source) => (
              <li key={source}>
                <button
                  type="button"
                  onClick={() => onOpen(source)}
                  className="text-left text-danger outline-none hover:underline focus-visible:underline"
                >
                  {titleOf(source)}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
