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
import type { Question } from "@/components/ChoiceDialog";
import { EmptyState, type StartAction } from "@/components/EmptyState";
import { FolderDialog, type FolderValues } from "@/components/FolderDialog";
import { Icon } from "@/components/Icon";
import { groupByParent, NoteTree } from "@/components/NoteTree";
import { NoteView } from "@/components/NoteView";
import { ShortcutsDialog } from "@/components/ShortcutsDialog";
import { SyncDialog } from "@/components/SyncDialog";
import { TableView } from "@/components/TableView";
import { ToolButton } from "@/components/ToolButton";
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
import { plainText } from "@/lib/plain-text";
import { FIELD, OUTLINE_BUTTON, TOOL_BUTTON } from "@/lib/styles";
import { describeSync, isConflict, useSync } from "@/lib/sync";
import type { Contents, Folder, FoundNote } from "@/lib/types";
import { useDebounced } from "@/lib/use-debounced";
import { useFullScreen } from "@/lib/use-full-screen";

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
  const [isLoaded, setIsLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<FoundNote[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [hasHelp, setHasHelp] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [hasSync, setHasSync] = useState(false);
  const sync = useSync();
  const isFullScreen = useFullScreen();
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
    setIsLoaded(true);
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

  const startActions: StartAction[] = [
    {
      icon: "plus",
      label: texts.newNote,
      shortcut: "newNote",
      run: () => void createNote(texts.newNote, folderId),
    },
    {
      icon: "search",
      label: texts.search,
      shortcut: "search",
      run: () => searchRef.current?.select(),
    },
    {
      icon: "table",
      label: texts.newTable,
      shortcut: "newTable",
      run: () => void createTable(),
    },
    {
      icon: "folder",
      label: texts.otherFolder,
      shortcut: "openFolder",
      run: onChooseFolder,
    },
    {
      icon: "keyboard",
      label: texts.keyboard,
      shortcut: "help",
      run: () => setHasHelp(true),
    },
  ];

  return (
    <div className="flex h-screen flex-col">
      <header
        data-tauri-drag-region
        className={`flex h-14 shrink-0 items-center gap-1 border-b border-line pr-3 ${isFullScreen ? "pl-4" : "pl-22"}`}
      >
        <span className="pointer-events-none text-sm font-semibold">Dreva</span>
        <button
          type="button"
          title={`${root}\n${texts.otherFolder} ${describeShortcut("openFolder")}`}
          onClick={onChooseFolder}
          className={`ml-2 min-w-0 shrink! ${TOOL_BUTTON}`}
        >
          <Icon name="folder" />
          <span className="max-w-60 truncate">{fileName(root)}</span>
          <Icon name="chevron" className="size-3 rotate-90" />
        </button>
        <span data-tauri-drag-region className="h-full flex-1" />
        {newVersion && (
          <button
            type="button"
            onClick={onUpdate}
            className={`mr-1 ${OUTLINE_BUTTON}`}
          >
            <Icon name="download" />
            {texts.update} {newVersion}
          </button>
        )}
        <ToolButton
          icon="keyboard"
          label={texts.keyboard}
          shortcut="help"
          onClick={() => setHasHelp(true)}
        />
        <ToolButton
          icon="sync"
          label={describeSync(sync.status)}
          shortcut="sync"
          hasLabel
          isCompact
          onClick={() => setHasSync(true)}
        />
        <button
          type="button"
          title={describeShortcut("account")}
          onClick={() => void toggleAccount()}
          className={TOOL_BUTTON}
        >
          {isSignedIn ? texts.signOut : texts.signIn}
        </button>
      </header>
      {message && (
        <p
          role="status"
          className="shrink-0 border-b border-line bg-white px-4 py-2 text-sm text-danger select-text"
        >
          {message}
        </p>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-[16rem_minmax(0,1fr)]">
        <aside
          onKeyDown={moveFocus}
          className="flex min-h-0 min-w-0 flex-col gap-3 border-r border-line bg-hover/40 px-3 pt-3"
        >
          <label className="relative block">
            <Icon
              name="search"
              className="absolute top-1/2 left-2.5 -translate-y-1/2 text-muted"
            />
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
              className={`appearance-none py-1.5! pl-8! text-sm ${FIELD}`}
            />
          </label>

          {query ? (
            <ul className="min-h-0 flex-1 overflow-y-auto pb-6">
              {found.map(({ path, excerpt }) => (
                <li key={path}>
                  <button
                    type="button"
                    data-list-item
                    aria-current={path === noteId ? "page" : undefined}
                    onClick={() => void open(path)}
                    className="block w-full rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-hover focus-visible:bg-hover aria-[current=page]:bg-line/60"
                  >
                    <span className="block truncate font-medium">
                      {titleOf(path)}
                    </span>
                    <span className="line-clamp-2 leading-snug text-muted">
                      {plainText(excerpt)}
                    </span>
                  </button>
                </li>
              ))}
              {found.length === 0 && (
                <li className="px-2 text-sm text-muted">
                  {texts.nothingFound}
                </li>
              )}
            </ul>
          ) : (
            <>
              <div className="flex items-center">
                <h2 className="mr-auto truncate px-2 text-sm text-muted">
                  {folder ? folder.name : texts.notes}
                </h2>
                {folder && (
                  <>
                    <ToolButton
                      icon="edit"
                      label={texts.editFolder}
                      shortcut="editFolder"
                      onClick={() => setForm({ folder })}
                    />
                    <ToolButton
                      icon="trash"
                      label={texts.removeFolder}
                      shortcut="removeFolder"
                      onClick={removeFolder}
                    />
                  </>
                )}
                <ToolButton
                  icon="newFolder"
                  label={texts.newFolder}
                  shortcut="newFolder"
                  onClick={() => setForm({})}
                />
                <ToolButton
                  icon="table"
                  label={texts.newTable}
                  shortcut="newTable"
                  onClick={() => void createTable()}
                />
                <ToolButton
                  icon="plus"
                  label={texts.newNote}
                  shortcut="newNote"
                  onClick={() => void createNote(texts.newNote, folderId)}
                />
              </div>
              <nav
                aria-label={texts.notes}
                onDragOver={allowDrop}
                onDrop={(event) => {
                  const item = readDrop(event);
                  if (item) {
                    drop(item, null);
                  }
                }}
                className="min-h-0 flex-1 overflow-y-auto pb-6"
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
              </nav>
            </>
          )}
        </aside>

        <main className="min-w-0 overflow-y-auto px-6 pt-3 pb-10 lg:px-10">
          <div className={`mx-auto h-full ${table ? "" : "max-w-3xl"}`}>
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
              isLoaded && (
                <EmptyState
                  isNew={contents.notes.length + contents.tables.length === 0}
                  actions={startActions}
                />
              )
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
