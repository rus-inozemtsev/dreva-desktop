/**
 * @see https://v2.tauri.app/develop/calling-rust/
 * @see https://v2.tauri.app/develop/calling-frontend/
 */
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Brand } from "@/components/Brand";
import type { Question } from "@/components/ChoiceDialog";
import { FolderDialog, type FolderValues } from "@/components/FolderDialog";
import { groupByParent, NoteTree } from "@/components/NoteTree";
import { NoteView } from "@/components/NoteView";
import { ShortcutsDialog } from "@/components/ShortcutsDialog";
import { SyncDialog } from "@/components/SyncDialog";
import { TableView } from "@/components/TableView";
import { NEW_TABLE } from "@/lib/base-file";
import { allowDrop, type DroppedItem, readDrop } from "@/lib/drag";
import { loadContents } from "@/lib/folder";
import { moveFocus } from "@/lib/list-keys";
import { errorText, texts } from "@/lib/messages";
import {
  checkAll,
  closeSession,
  moveItem,
  type NoteSession,
  openSession,
  saveAll,
  trashItem,
} from "@/lib/note-session";
import { useOpenFolders } from "@/lib/open-folders";
import {
  deriveTitle,
  fileName,
  isInside,
  isTable,
  joinPath,
  movedPath,
  titleOf,
} from "@/lib/paths";
import { describeShortcut, useShortcuts } from "@/lib/shortcuts";
import { FIELD, PRIMARY_BUTTON, TEXT_BUTTON } from "@/lib/styles";
import { describeSync, isConflict, useSync } from "@/lib/sync";
import type { Contents, Folder, FoundNote } from "@/lib/types";
import { useDebounced } from "@/lib/use-debounced";

/** Pause in typing after which the search starts, in milliseconds. */
const SEARCH_DELAY = 200;

/** Key under which the open note is stored, with the path of the opened folder. */
const NOTE_KEY = "note:";

/** Properties of the window with the notes. */
interface WorkspaceProps {
  /** Full path of the opened folder. */
  root: string;
  error: string;
  ask: (question: Question) => Promise<boolean | null>;
  /** Number of a new version of the app. */
  newVersion: string | null;
  onUpdate: () => void;
  onChooseFolder: () => void;
}

/** Subscription for a window without an open note. */
const subscribeToNothing = () => () => undefined;

/** Notes of the opened folder: the tree, the search and the open note. */
export function Workspace({
  root,
  error,
  ask,
  newVersion,
  onUpdate,
  onChooseFolder,
}: WorkspaceProps) {
  const [contents, setContents] = useState<Contents>({
    folders: [],
    notes: [],
    tables: [],
    pictures: [],
  });
  const [session, setSession] = useState<NoteSession | null>(null);
  const [table, setTable] = useState<string | null>(null);
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [form, setForm] = useState<{ folder?: Folder } | null>(null);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<FoundNote[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [hasHelp, setHasHelp] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [hasSync, setHasSync] = useState(false);
  const sync = useSync();
  const openFolders = useOpenFolders();
  const searchRef = useRef<HTMLInputElement>(null);
  const latestOpening = useRef(0);

  const sessionPath = useSyncExternalStore(
    session?.subscribe ?? subscribeToNothing,
    () => session?.getSnapshot().path ?? null,
  );
  /** Path of the open note or table. */
  const noteId = table ?? sessionPath;
  const branches = useMemo(() => groupByParent(contents), [contents]);
  const folder = contents.folders.find(({ id }) => id === selectedFolder);
  const folderId = folder?.id ?? null;
  const settledSearch = useDebounced(search.trim(), SEARCH_DELAY);
  const query = search.trim() && settledSearch;

  /** Loads the list of files and compares the open notes with their files. */
  const refresh = async () => {
    try {
      setContents(await loadContents());
      await checkAll();
    } catch (cause) {
      setNotice(errorText(cause));
    }
  };

  /** Runs an action and shows its error. */
  const run = async (action: () => Promise<unknown>) => {
    setNotice("");
    try {
      await action();
    } catch (cause) {
      setNotice(errorText(cause));
    }
  };

  /** Opens a note instead of the current one, or closes the current one. */
  const open = (path: string | null) =>
    run(async () => {
      latestOpening.current += 1;
      const opening = latestOpening.current;
      const isOpeningTable = path !== null && isTable(path);
      const next =
        path === null || isOpeningTable ? null : await openSession(path);
      if (opening !== latestOpening.current) {
        return;
      }
      if (session && session !== next) {
        void closeSession(session);
      }
      setSession(next);
      setTable(isOpeningTable ? path : null);
      if (path === null) {
        localStorage.removeItem(`${NOTE_KEY}${root}`);
      } else {
        localStorage.setItem(`${NOTE_KEY}${root}`, path);
        openFolders.reveal(path);
      }
    });

  const createNote = (title: string, parent: string | null) =>
    run(async () => {
      const path = await invoke<string>("create_note", {
        folder: parent ?? "",
        title,
        content: "",
      });
      setSearch("");
      setIsEditing(true);
      setContents(await loadContents());
      await open(path);
    });

  const createTable = () =>
    run(async () => {
      const path = await invoke<string>("create_table", {
        folder: folderId ?? "",
        title: texts.tableTitle,
        content: NEW_TABLE,
      });
      setSearch("");
      setContents(await loadContents());
      await open(path);
    });

  /** Creates the note to which a link leads. A path in the link becomes the folder if it exists. */
  const createLinked = (target: string, parent: string | null) => {
    const name = fileName(target);
    const path = target.slice(0, -name.length - 1);
    const isKnown = contents.folders.some(({ id }) => id === path);
    void createNote(
      deriveTitle(titleOf(name))?.title ?? texts.untitled,
      isKnown ? path : parent,
    );
  };

  /**
   * Renames or moves a note or a folder.
   *
   * - asks whether to update the links in other notes
   * - returns false if the user cancels the action
   */
  const move = async (from: string, to: string) => {
    if (from === to) {
      return true;
    }
    await saveAll();
    const count = await invoke<number>("count_link_updates", { from, to });
    const answer =
      count > 0
        ? await ask({
            title: texts.updateLinksTitle,
            text: `${texts.updateLinksText} ${count}`,
            confirm: texts.updateLinks,
            decline: texts.leaveLinks,
          })
        : false;
    if (answer === null) {
      return false;
    }
    await moveItem(from, to, answer);
    setSelectedFolder((current) => current && movedPath(current, from, to));
    if (noteId) {
      const path = movedPath(noteId, from, to);
      setTable((current) => current && path);
      localStorage.setItem(`${NOTE_KEY}${root}`, path);
      openFolders.reveal(path);
    }
    await refresh();
    return true;
  };

  const remove = (path: string, title: string) =>
    run(async () => {
      if (await ask({ title, text: titleOf(path), confirm: texts.toTrash })) {
        await trashItem(path);
        if (noteId && isInside(noteId, path)) {
          setSession(null);
          setTable(null);
          localStorage.removeItem(`${NOTE_KEY}${root}`);
        }
        await refresh();
      }
    });

  const removeFolder = () => {
    if (folderId) {
      void remove(folderId, texts.deleteFolder);
    }
  };

  const saveFolder = async (
    edited: Folder | undefined,
    { name, parentId }: FolderValues,
  ) => {
    if (edited) {
      await move(edited.id, joinPath(parentId, name));
      return;
    }
    const path = await invoke<string>("create_folder", {
      parent: parentId ?? "",
      name,
    });
    openFolders.reveal(path);
    setSelectedFolder(path);
    await refresh();
  };

  const drop = ({ id }: DroppedItem, target: string | null) => {
    if (target === null || !isInside(target, id)) {
      void run(() => move(id, joinPath(target, fileName(id))));
    }
  };

  const signIn = async () => {
    setNotice(texts.signingIn);
    await invoke("sign_in");
    setIsSignedIn(true);
    setNotice(texts.signedIn);
  };

  const toggleAccount = () =>
    run(async () => {
      if (isSignedIn) {
        setIsSignedIn(false);
        await invoke("sign_out");
        setNotice(texts.signedOut);
      } else {
        await signIn();
      }
    });

  /** Sends a copy of the open note to the account. Signs the user in if it is needed. */
  const upload = () =>
    run(async () => {
      if (!session) {
        return;
      }
      const { path, draft } = session.getSnapshot();
      const note = { title: titleOf(path), content: draft };
      setNotice(texts.uploading);
      try {
        await invoke("upload_note", note);
      } catch (cause) {
        if (cause !== "signedOut") {
          throw cause;
        }
        await signIn();
        await invoke("upload_note", note);
      }
      setIsSignedIn(true);
      setNotice(texts.uploaded);
    });

  useShortcuts({
    search: () => searchRef.current?.select(),
    newNote: () => void createNote(texts.newNote, folderId),
    newTable: () => void createTable(),
    newFolder: () => setForm({}),
    editFolder: () => folder && setForm({ folder }),
    removeFolder,
    openFolder: onChooseFolder,
    account: () => void toggleAccount(),
    help: () => setHasHelp(true),
    sync: () => setHasSync(true),
    update: onUpdate,
  });

  const start = useEffectEvent(async () => {
    await refresh();
    const path = localStorage.getItem(`${NOTE_KEY}${root}`);
    if (path) {
      await open(path);
      setNotice("");
    }
  });
  const update = useEffectEvent(() => void refresh());

  useEffect(() => {
    void start();
    invoke<{ isSignedIn: boolean; hasShortcut: boolean }>("get_status").then(
      (status) => {
        setIsSignedIn(status.isSignedIn);
        if (!status.hasShortcut) {
          setNotice(texts.noShortcut);
        }
      },
      () => undefined,
    );
    const unlisten = listen("folder-changed", () => update());
    const onFocus = () => update();
    const onBlur = () => void saveAll();
    window.addEventListener("focus", onFocus);
    window.addEventListener("blur", onBlur);
    return () => {
      void unlisten.then((stop) => stop());
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  useEffect(() => {
    if (!query) {
      return;
    }
    let isCurrent = true;
    invoke<FoundNote[]>("search_notes", { query }).then(
      (notes) => {
        if (isCurrent) {
          setFound(notes);
        }
      },
      () => undefined,
    );
    return () => {
      isCurrent = false;
    };
  }, [query, contents]);

  const message = notice || error;

  return (
    <div className="flex h-screen flex-col">
      <header
        data-tauri-drag-region
        className="flex shrink-0 items-center gap-5 pt-2.5 pr-6 pb-2 pl-22 text-base"
      >
        <span className="pointer-events-none">
          <Brand />
        </span>
        <button
          type="button"
          title={root}
          onClick={onChooseFolder}
          className={`max-w-72 truncate ${TEXT_BUTTON}`}
        >
          {fileName(root)}
        </button>
        <span data-tauri-drag-region className="flex-1" />
        {newVersion && (
          <button type="button" onClick={onUpdate} className={TEXT_BUTTON}>
            {texts.update} {newVersion}
          </button>
        )}
        <button
          type="button"
          onClick={() => setHasHelp(true)}
          className={TEXT_BUTTON}
        >
          {texts.keyboard} {describeShortcut("help")}
        </button>
        <button
          type="button"
          onClick={() => setHasSync(true)}
          className={TEXT_BUTTON}
        >
          {describeSync(sync.status)}
        </button>
        <button
          type="button"
          onClick={() => void toggleAccount()}
          className={TEXT_BUTTON}
        >
          {isSignedIn ? texts.signOut : texts.signIn}
        </button>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[17rem_minmax(0,1fr)]">
        <aside
          onKeyDown={moveFocus}
          className="flex min-h-0 flex-col gap-4 border-r border-line px-4 pt-3"
        >
          <input
            ref={searchRef}
            data-list-item
            type="search"
            autoCorrect="off"
            spellCheck={false}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.nativeEvent.isComposing &&
                query === search.trim() &&
                found[0]
              ) {
                void open(found[0].path);
              }
            }}
            placeholder={`${texts.search} ${describeShortcut("search")}`}
            aria-label={texts.search}
            className={FIELD}
          />
          <button
            type="button"
            onClick={() => void createNote(texts.newNote, folderId)}
            className={`self-start ${PRIMARY_BUTTON}`}
          >
            {texts.newNote} {describeShortcut("newNote")}
          </button>

          {query ? (
            <ul className="min-h-0 flex-1 overflow-y-auto pb-6">
              {found.map(({ path, excerpt }) => (
                <li key={path}>
                  <button
                    type="button"
                    data-list-item
                    aria-current={path === noteId ? "page" : undefined}
                    onClick={() => void open(path)}
                    className="block w-full rounded-lg px-2 py-1.5 text-left outline-none hover:bg-hover focus-visible:bg-hover aria-[current=page]:bg-line/60"
                  >
                    <span className="block truncate">{titleOf(path)}</span>
                    <span className="line-clamp-2 text-base leading-snug text-muted">
                      {excerpt}
                    </span>
                  </button>
                </li>
              ))}
              {found.length === 0 && (
                <li className="px-2 text-muted">{texts.nothingFound}</li>
              )}
            </ul>
          ) : (
            <nav
              aria-label={texts.notes}
              onDragOver={allowDrop}
              onDrop={(event) => {
                const item = readDrop(event);
                if (item) {
                  drop(item, null);
                }
              }}
              className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pb-6"
            >
              <NoteTree
                branches={branches}
                noteId={noteId}
                folderId={folderId}
                openFolders={openFolders.folders}
                onToggleFolder={openFolders.toggle}
                onOpenNote={(path) => void open(path)}
                onSelectFolder={(id) =>
                  setSelectedFolder(id === folderId ? null : id)
                }
                onDropItem={drop}
              />
              <div className="flex flex-wrap gap-x-5 gap-y-2 px-2">
                <button
                  type="button"
                  onClick={() => setForm({})}
                  className={TEXT_BUTTON}
                >
                  {texts.newFolder}
                </button>
                <button
                  type="button"
                  onClick={() => void createTable()}
                  className={TEXT_BUTTON}
                >
                  {texts.newTable}
                </button>
                {folder && (
                  <>
                    <button
                      type="button"
                      onClick={() => setForm({ folder })}
                      className={TEXT_BUTTON}
                    >
                      {texts.editFolder}
                    </button>
                    <button
                      type="button"
                      onClick={removeFolder}
                      className={TEXT_BUTTON}
                    >
                      {texts.remove}
                    </button>
                  </>
                )}
              </div>
            </nav>
          )}
        </aside>

        <main className="min-w-0 overflow-y-auto px-10 pt-3 pb-10">
          <div className={`mx-auto ${table ? "max-w-6xl" : "max-w-3xl"}`}>
            {message && (
              <p role="status" className="mb-4 text-danger">
                {message}
              </p>
            )}
            {table ? (
              <TableView
                path={table}
                contents={contents}
                onOpen={(path) => void open(path)}
                onMove={move}
                onRemove={() => void remove(table, texts.deleteTable)}
              />
            ) : session && noteId ? (
              <NoteView
                key={session.id}
                root={root}
                session={session}
                contents={contents}
                isEditing={isEditing}
                onToggleEditing={() => setIsEditing(!isEditing)}
                onOpen={(path) => void open(path)}
                onCreate={createLinked}
                onMove={move}
                onRemove={() => void remove(noteId, texts.deleteNote)}
                onUpload={
                  sync.status.state === "off" ? () => void upload() : undefined
                }
              />
            ) : (
              <p className="text-muted">{texts.empty}</p>
            )}
          </div>
        </main>
      </div>

      {hasHelp && <ShortcutsDialog onClose={() => setHasHelp(false)} />}
      {hasSync && (
        <SyncDialog
          status={sync.status}
          conflicts={[...contents.notes, ...contents.tables].filter(
            ({ title }) => isConflict(title),
          )}
          onEnable={async () => {
            if (!isSignedIn) {
              await signIn();
              setNotice("");
            }
            await sync.enable();
          }}
          onSignIn={async () => {
            await signIn();
            setNotice("");
            await sync.run(false);
          }}
          onDisable={sync.disable}
          onRun={sync.run}
          onOpen={(path) => {
            setHasSync(false);
            void open(path);
          }}
          onClose={() => setHasSync(false)}
        />
      )}
      {form && (
        <FolderDialog
          folders={contents.folders}
          folder={form.folder}
          parentId={folderId}
          onSave={(values) => saveFolder(form.folder, values)}
          onClose={() => setForm(null)}
        />
      )}
    </div>
  );
}
