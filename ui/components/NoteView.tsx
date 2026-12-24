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
import { Icon } from "@/components/Icon";
import { Preview } from "@/components/Preview";
import { ToolButton } from "@/components/ToolButton";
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
import { LINK_BUTTON } from "@/lib/styles";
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
  /** Runs when the user has finished a line or left the text. */
  onLeaveLine: () => void;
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
      className="flex flex-wrap items-baseline gap-x-5 gap-y-2 rounded-panel border border-danger/40 p-4"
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
  onLeaveLine,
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

  const visibleBacklinks = backlinks.filter((item) => paths.includes(item));

  const status = {
    saved: texts.saved,
    saving: texts.saving,
    failed: texts.saveFailed,
    conflict: "",
    missing: "",
  }[state];

  return (
    <article className="flex min-w-0 flex-col gap-4">
      <div className="-mr-2 -ml-3 flex items-center gap-1">
        <label className="ui-button ui-button-quiet min-w-0 shrink has-focus-visible:ring-3 has-focus-visible:ring-foreground/30">
          <Icon name="folder" />
          <select
            ref={folderRef}
            aria-label={texts.folder}
            value={folderOf(path) ?? ""}
            onChange={(event) => {
              const folder = event.target.value || null;
              void run(() => onMove(path, joinPath(folder, fileName(path))));
            }}
            className="field-sizing-content max-w-40 appearance-none truncate bg-transparent outline-none"
          >
            <option value="">{texts.noFolder}</option>
            {flattenTree(contents.folders).map(({ folder, depth }) => (
              <option key={folder.id} value={folder.id}>
                {INDENT.repeat(depth)}
                {folder.name}
              </option>
            ))}
          </select>
        </label>
        <span
          role="status"
          className={`min-w-0 flex-1 truncate px-2 text-sm ${state === "failed" ? "text-danger" : "text-muted"}`}
        >
          {status}
        </span>
        <ToolButton
          icon={isEditing ? "read" : "edit"}
          label={isEditing ? texts.read : texts.edit}
          shortcut="toggleEditing"
          hasLabel
          onClick={onToggleEditing}
        />
        <ToolButton
          icon="reveal"
          label={texts.reveal}
          shortcut="reveal"
          onClick={reveal}
        />
        {onUpload && (
          <ToolButton
            icon="upload"
            label={texts.upload}
            shortcut="upload"
            onClick={onUpload}
          />
        )}
        <ToolButton
          icon="trash"
          label={texts.remove}
          shortcut="remove"
          onClick={onRemove}
        />
      </div>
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
        className="w-full bg-transparent text-2xl font-semibold tracking-tight outline-none"
      />

      {error && (
        <p role="alert" className="ui-error">
          {error}
        </p>
      )}
      {state === "conflict" && (
        <Choice text={texts.changedElsewhere}>
          <button
            type="button"
            onClick={() => resolve("both")}
            className={LINK_BUTTON}
          >
            {texts.keepBoth}
          </button>
          <button
            type="button"
            onClick={() => resolve("mine")}
            className={LINK_BUTTON}
          >
            {texts.keepMine}
          </button>
          <button
            type="button"
            onClick={() => resolve("other")}
            className={LINK_BUTTON}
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
            className={LINK_BUTTON}
          >
            {texts.restoreFile}
          </button>
        </Choice>
      )}

      <div ref={contentRef} tabIndex={-1} className="text-base outline-none">
        {isEditing ? (
          <Editor
            key={revision}
            initialText={draft}
            label={titleOf(path)}
            hint={texts.placeholder}
            takesFocus={revision === 0}
            titles={suggestions}
            onChange={(text) => session.edit(text)}
            onLeaveLine={onLeaveLine}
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

      {visibleBacklinks.length > 0 && (
        <section className="mt-6 border-t border-line pt-4 text-sm">
          <h2 className="text-sm text-muted">{texts.backlinks}</h2>
          <ul className="mt-2 space-y-1">
            {visibleBacklinks.map((source) => (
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
