/**
 * @see https://v2.tauri.app/develop/calling-rust/
 * @see https://v2.tauri.app/develop/calling-frontend/
 */
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { Notice } from "@/components/App";
import type { Question } from "@/components/ChoiceDialog";
import { EmptyState } from "@/components/EmptyState";
import { FolderDialog, type FolderValues } from "@/components/FolderDialog";
import { Icon } from "@/components/Icon";
import { groupByParent, NoteTree } from "@/components/NoteTree";
import { NoteView } from "@/components/NoteView";
import { SyncDialog } from "@/components/SyncDialog";
import { TableView } from "@/components/TableView";
import { ToolButton } from "@/components/ToolButton";
import { WindowHeader } from "@/components/WindowHeader";
import { NEW_TABLE } from "@/lib/base-file";
import { allowDrop, type DroppedItem, readDrop } from "@/lib/drag";
import { loadContents } from "@/lib/folder";
import {
  focusedTreeItem,
  focusTreeItem,
  leaveTreeItem,
  moveFocus,
} from "@/lib/list-keys";
import { errorText, texts } from "@/lib/messages";
import { finishNaming, nameNote } from "@/lib/note-naming";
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
import {
  finishRemoval,
  startRemoval,
  undoRemoval,
  useRemoval,
} from "@/lib/removal";
import { describeShortcut, useShortcuts } from "@/lib/shortcuts";
import { plainText } from "@/lib/plain-text";
import { ACTION_BUTTON, FIELD, HEADER_BUTTON } from "@/lib/styles";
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
  /** Messages under the header. */
  notices: ReactNode;
  onNotice: (notice: Notice | null) => void;
  ask: (question: Question) => Promise<boolean | null>;
  isSignedIn: boolean;
  onSignIn: () => Promise<void>;
  /** True while the state of the sync is shown. */
  hasSync: boolean;
  onOpenDialog: (dialog: "settings" | "sync" | "keys" | null) => void;
  onChooseFolder: () => void;
}

/** Returns the contents of the folder without the given items and everything inside them. */
function withoutPaths(contents: Contents, paths: string[]): Contents {
  const isVisible = (id: string) => !paths.some((path) => isInside(id, path));
  return {
    folders: contents.folders.filter(({ id }) => isVisible(id)),
    notes: contents.notes.filter(({ id }) => isVisible(id)),
    tables: contents.tables.filter(({ id }) => isVisible(id)),
    pictures: contents.pictures.filter(isVisible),
  };
}

/** Subscription for a window without an open note. */
const subscribeToNothing = () => () => undefined;

/** Notes of the opened folder: the tree, the search and the open note. */
export function Workspace({
  root,
  notices,
  onNotice,
  ask,
  isSignedIn,
  onSignIn,
  hasSync,
  onOpenDialog,
  onChooseFolder,
}: WorkspaceProps) {
  const [allContents, setContents] = useState<Contents>({
    folders: [],
    notes: [],
    tables: [],
    pictures: [],
  });
  const [session, setSession] = useState<NoteSession | null>(null);
  const [table, setTable] = useState<string | null>(null);
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [form, setForm] = useState<{ folder?: Folder } | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [allFound, setFound] = useState<FoundNote[]>([]);
  const [isTreeOpen, setIsTreeOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const sync = useSync();
  const openFolders = useOpenFolders();
  const searchRef = useRef<HTMLInputElement>(null);
  const latestOpening = useRef(0);
  /** Function of the latest render that opens a note. */
  const latestOpen = useRef<(path: string) => void>(() => undefined);

  const sessionPath = useSyncExternalStore(
    session?.subscribe ?? subscribeToNothing,
    () => session?.getSnapshot().path ?? null,
  );
  const { hidden } = useRemoval();
  const contents = useMemo(
    () => withoutPaths(allContents, hidden),
    [allContents, hidden],
  );
  const found = allFound.filter(
    ({ path }) => !hidden.some((item) => isInside(path, item)),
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
      onNotice({ text: errorText(cause), isError: true });
    }
  };

  /** Runs an action and shows its error. */
  const run = async (action: () => Promise<unknown>) => {
    onNotice(null);
    try {
      await action();
    } catch (cause) {
      onNotice({ text: errorText(cause), isError: true });
    }
  };

  /** Opens a note instead of the current one, or closes the current one. */
  const open = (path: string | null) =>
    run(async () => {
      setIsTreeOpen(false);
      latestOpening.current += 1;
      const opening = latestOpening.current;
      const isOpeningTable = path !== null && isTable(path);
      const next =
        path === null || isOpeningTable ? null : await openSession(path);
      if (opening !== latestOpening.current) {
        return;
      }
      if (session && session !== next) {
        void takeName(session).then(() => closeSession(session));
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

  useLayoutEffect(() => {
    latestOpen.current = (path) => void open(path);
  });

  const createNote = (title: string, parent: string | null) =>
    run(async () => {
      await finishRemoval();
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
      await finishRemoval();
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
    await finishRemoval();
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

  /**
   * Moves a note, a table or a folder to the Trash after the time during which the user can return it.
   *
   * - asks about a folder that is not empty
   * - moves the focus to the neighbor in the tree and closes the deleted note
   * - returns the note, the folder and the focus if the deletion is undone
   */
  const remove = async (item: DroppedItem) => {
    const { kind, id } = item;
    const files = [...contents.notes, ...contents.tables, ...contents.folders];
    const isFilled = files.some(
      (file) => file.id !== id && isInside(file.id, id),
    );
    if (
      isFilled &&
      !(await ask({
        title: texts.deleteFolder,
        text: fileName(id),
        confirm: texts.remove,
        isDangerous: true,
      }))
    ) {
      return;
    }
    const current = table ?? session?.getSnapshot().path;
    const openPath = current && isInside(current, id) ? current : null;
    onNotice(null);
    leaveTreeItem();
    startRemoval({
      path: id,
      onCommit: async () => {
        try {
          await trashItem(id);
        } catch (cause) {
          onNotice({ text: errorText(cause), isError: true });
        }
        await refresh();
      },
      onUndo: () => {
        if (openPath) {
          latestOpen.current(openPath);
        }
        if (kind === "folder") {
          setSelectedFolder(id);
        }
        focusTreeItem(item);
      },
    });
    if (openPath) {
      await open(null);
    }
  };

  /** Deletes the open note after it has received its name. */
  const removeNote = async (note: NoteSession) => {
    await finishNaming();
    await remove({ kind: "note", id: note.getSnapshot().path });
  };

  /** Names a note after its first line, stores its new path and updates the list. */
  const takeName = async (note: NoteSession) => {
    const renaming = await nameNote(note);
    if (renaming === null) {
      return;
    }
    const key = `${NOTE_KEY}${root}`;
    if (localStorage.getItem(key) === renaming.from) {
      localStorage.setItem(key, renaming.to);
      openFolders.reveal(renaming.to);
    }
    await refresh();
  };

  const removeFolder = () => {
    if (!folderId) {
      return false;
    }
    void remove({ kind: "folder", id: folderId });
  };

  const saveFolder = async (
    edited: Folder | undefined,
    { name, parentId }: FolderValues,
  ) => {
    await finishRemoval();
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

  /** Sends a copy of the open note to the account. Signs the user in if it is needed. */
  const upload = () =>
    run(async () => {
      if (!session) {
        return;
      }
      const { path, draft } = session.getSnapshot();
      const note = { title: titleOf(path), content: draft };
      onNotice({ text: texts.uploading });
      try {
        await invoke("upload_note", note);
      } catch (cause) {
        if (cause !== "signedOut") {
          throw cause;
        }
        onNotice({ text: texts.signingIn });
        await onSignIn();
        await invoke("upload_note", note);
      }
      onNotice({ text: texts.uploaded });
    });

  const createHere = () => void createNote(texts.newNote, folderId);

  /** Shows the list in a narrow window and selects the text of the search. */
  const focusSearch = () => {
    setIsTreeOpen(true);
    setTimeout(() => searchRef.current?.select());
  };

  useShortcuts({
    search: focusSearch,
    newNote: createHere,
    newTable: () => void createTable(),
    newFolder: () => setForm({}),
    toggleEditing: () => {
      const item = focusedTreeItem();
      const edited = contents.folders.find(({ id }) => id === item?.id);
      if (!edited) {
        return false;
      }
      setForm({ folder: edited });
    },
    editFolder: () => {
      if (!folder) {
        return false;
      }
      setForm({ folder });
    },
    removeSelected: () => {
      const item = focusedTreeItem();
      if (!item) {
        return false;
      }
      void remove(item);
    },
    removeFolder,
    undo: undoRemoval,
    openFolder: onChooseFolder,
    sync: () => onOpenDialog("sync"),
  });

  const start = useEffectEvent(async () => {
    await refresh();
    const path = localStorage.getItem(`${NOTE_KEY}${root}`);
    if (path) {
      await open(path);
      onNotice(null);
    }
    setIsLoaded(true);
  });
  const update = useEffectEvent(() => void refresh());

  useEffect(() => {
    void start();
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

  return (
    <div className="flex h-screen flex-col">
      <WindowHeader>
        <button
          type="button"
          aria-label={texts.menu}
          title={texts.menu}
          onClick={() => setIsTreeOpen(!isTreeOpen)}
          className={`ml-1 lg:hidden ${HEADER_BUTTON}`}
        >
          <Icon name="menu" />
        </button>
        <button
          type="button"
          title={`${root}\n${texts.otherFolder} ${describeShortcut("openFolder")}`}
          onClick={onChooseFolder}
          className={`min-w-0 shrink! lg:ml-1 ${HEADER_BUTTON}`}
        >
          <Icon name="folder" />
          <span className="max-w-60 truncate">{fileName(root)}</span>
          <Icon name="chevron" className="size-3 rotate-90" />
        </button>
        <span data-tauri-drag-region className="h-full flex-1" />
        <ToolButton
          icon="sync"
          label={describeSync(sync.status)}
          shortcut="sync"
          hasLabel
          className="-mr-2 h-7! px-2!"
          onClick={() => onOpenDialog("sync")}
        />
      </WindowHeader>
      {notices}

      <div className="relative flex min-h-0 flex-1">
        {isTreeOpen && (
          <div
            aria-hidden="true"
            onClick={() => setIsTreeOpen(false)}
            className="absolute inset-0 z-10 bg-foreground/30 lg:hidden"
          />
        )}
        <aside
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              if (search) {
                setSearch("");
              } else {
                setIsTreeOpen(false);
              }
            }
            moveFocus(event);
          }}
          className={`w-sidebar shrink-0 flex-col gap-3 border-r border-line bg-background p-3 pt-1 pb-2 max-lg:absolute max-lg:inset-y-0 max-lg:left-0 max-lg:z-20 max-lg:pt-3 max-lg:shadow-xl lg:flex ${isTreeOpen ? "flex" : "hidden"}`}
        >
          <div className="flex gap-2">
            <label className="relative block min-w-0 flex-1">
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
                className={`appearance-none pl-8! ${FIELD}`}
              />
            </label>
            <button
              type="button"
              title={`${texts.newNote} ${describeShortcut("newNote")}`}
              aria-label={texts.newNote}
              onClick={createHere}
              className={`px-2.5! ${ACTION_BUTTON}`}
            >
              <Icon name="plus" />
            </button>
          </div>

          {query ? (
            <ul className="min-h-0 flex-1 overflow-y-auto pb-6">
              {found.map(({ path, excerpt }) => (
                <li key={path}>
                  <button
                    type="button"
                    data-list-item
                    aria-current={path === noteId ? "page" : undefined}
                    onClick={() => void open(path)}
                    className="block w-full rounded-control px-2 py-1.5 text-left text-sm outline-none hover:bg-hover focus-visible:bg-hover aria-[current=page]:bg-line/60"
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
                      onClick={() => void removeFolder()}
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
          <div className="-mb-1 flex border-t border-line pt-1">
            <ToolButton
              icon="keyboard"
              label={texts.keyboard}
              shortcut="help"
              hasLabel
              onClick={() => onOpenDialog("keys")}
            />
            <ToolButton
              icon="settings"
              label={texts.settings}
              shortcut="settings"
              hasLabel
              onClick={() => onOpenDialog("settings")}
            />
          </div>
        </aside>

        <main className="min-w-0 flex-1 overflow-y-auto px-4 pt-1 pb-24 lg:px-10">
          <div
            className={`mx-auto flex min-h-full flex-col ${table ? "" : "max-w-text"}`}
          >
            {table ? (
              <TableView
                path={table}
                contents={contents}
                onOpen={(path) => void open(path)}
                onMove={move}
                onRemove={() => void remove({ kind: "note", id: table })}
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
                onRemove={() => void removeNote(session)}
                onLeaveLine={() => void takeName(session)}
                onUpload={
                  sync.status.state === "off" ? () => void upload() : undefined
                }
              />
            ) : (
              isLoaded && (
                <EmptyState
                  isNew={contents.notes.length + contents.tables.length === 0}
                  onCreate={createHere}
                />
              )
            )}
          </div>
        </main>
      </div>

      {hasSync && (
        <SyncDialog
          status={sync.status}
          conflicts={[...contents.notes, ...contents.tables].filter(
            ({ title }) => isConflict(title),
          )}
          onEnable={async () => {
            if (!isSignedIn) {
              await onSignIn();
            }
            await sync.enable();
          }}
          onSignIn={async () => {
            await onSignIn();
            await sync.run(false);
          }}
          onDisable={sync.disable}
          onRun={sync.run}
          onOpen={(path) => {
            onOpenDialog(null);
            void open(path);
          }}
          onClose={() => onOpenDialog(null)}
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
