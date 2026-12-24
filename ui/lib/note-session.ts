/**
 * @see https://react.dev/reference/react/useSyncExternalStore
 * @see https://v2.tauri.app/develop/calling-rust/
 */
import { invoke } from "@tauri-apps/api/core";
import { folderOf, isInside, movedPath, titleOf, withTitle } from "@/lib/paths";

/** Pause in typing after which the text is saved, in milliseconds. */
const SAVE_DELAY = 400;

/** Pause before a failed save is repeated, in milliseconds. */
const RETRY_DELAY = 5000;

/** Text of a file with the hash of the file. */
interface NoteFile {
  content: string;
  version: string;
}

/** State of the text: saved, waiting to be saved, not saved because of an error, changed by another app, or without a file. */
type SaveState = "saved" | "saving" | "failed" | "conflict" | "missing";

/** Way to resolve a conflict with a change of another app. */
export type Resolution = "mine" | "other" | "both";

/** Data of an open note for the window. */
export interface NoteSnapshot {
  path: string;
  /** Last known contents of the file. */
  file: NoteFile;
  /** Current text of the editor. */
  draft: string;
  state: SaveState;
  /** Number that grows when the text is replaced from outside the editor. */
  revision: number;
}

/** Notes that are open or have unsaved text, by their paths. */
const sessions = new Map<string, NoteSession>();

/** End of the latest operation with files. */
let queue: Promise<unknown> = Promise.resolve();

/** Runs an operation with files after all previous ones. */
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task);
  queue = result.catch(() => undefined);
  return result;
}

/** Number of the notes that have been opened. */
let openedCount = 0;

/** Open note that saves its text to the file. */
export class NoteSession {
  /** Number that stays the same when the file moves. */
  readonly id: number;
  #snapshot: NoteSnapshot;
  #listeners = new Set<() => void>();
  #wasEdited = false;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(path: string, file: NoteFile) {
    openedCount += 1;
    this.id = openedCount;
    this.#snapshot = {
      path,
      file,
      draft: file.content,
      state: "saved",
      revision: 0,
    };
  }

  /** Adds a listener of changes and returns a function that removes it. */
  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** Returns the current data. */
  getSnapshot = (): NoteSnapshot => this.#snapshot;

  /** Returns true if the current text is not saved. */
  get isDirty(): boolean {
    return this.#snapshot.draft !== this.#snapshot.file.content;
  }

  /** Returns true if the user has changed the text since the note was opened. */
  get wasEdited(): boolean {
    return this.#wasEdited;
  }

  /** Replaces the text and saves it after a pause. */
  edit(draft: string): void {
    if (draft === this.#snapshot.draft) {
      return;
    }
    this.#wasEdited = true;
    const { state } = this.#snapshot;
    const isBlocked = state === "conflict" || state === "missing";
    this.update({ draft, state: isBlocked ? state : "saving" });
    this.#schedule(SAVE_DELAY);
  }

  /** Changes the data and notifies the listeners. */
  update(changes: Partial<NoteSnapshot>): void {
    this.#snapshot = { ...this.#snapshot, ...changes };
    for (const listener of this.#listeners) {
      listener();
    }
  }

  /**
   * Saves the current text to the file. Runs inside the queue.
   *
   * - does nothing if the text is saved or waits for a decision of the user
   * - compares the file with the text if another app has changed it
   * - repeats the save later after an error
   */
  async save(): Promise<void> {
    clearTimeout(this.#timer);
    const { path, file, draft, state } = this.#snapshot;
    if (state === "conflict" || state === "missing") {
      return;
    }
    if (!this.isDirty) {
      this.update({ state: "saved" });
      return;
    }
    try {
      const version = await invoke<string>("write_note", {
        path,
        content: draft,
        version: file.version,
      });
      this.update({ file: { content: draft, version } });
      this.update({ state: this.isDirty ? "saving" : "saved" });
    } catch (error) {
      if (error === "changed" || error === "notFound") {
        await this.check();
        return;
      }
      this.update({ state: "failed" });
      this.#schedule(RETRY_DELAY);
    }
  }

  /**
   * Compares the file with the last known contents. Runs inside the queue.
   *
   * - takes the new contents if the text has no unsaved changes
   * - reports a conflict if both the file and the text have changed
   * - reports a missing file
   */
  async check(): Promise<void> {
    let file: NoteFile;
    try {
      file = await invoke<NoteFile>("read_note", {
        path: this.#snapshot.path,
      });
    } catch (error) {
      if (error === "notFound") {
        this.update({ state: "missing" });
      }
      return;
    }
    const { state, draft } = this.#snapshot;
    const isKnown = file.version === this.#snapshot.file.version;
    if (isKnown && state !== "missing" && state !== "conflict") {
      return;
    }
    if (isKnown || file.content === draft) {
      this.update({ file, state: "saved" });
      if (this.isDirty) {
        this.update({ state: "saving" });
        this.#schedule(SAVE_DELAY);
      }
    } else if (this.isDirty) {
      this.update({ state: "conflict" });
    } else {
      this.#replace(file);
    }
  }

  /**
   * Resolves a conflict or creates a missing file again.
   *
   * - "mine" writes the current text over the file
   * - "other" takes the contents of the file
   * - "both" saves the current text as a new note and takes the contents of the file
   */
  resolve(resolution: Resolution): Promise<void> {
    return enqueue(async () => {
      const { path, draft, state } = this.#snapshot;
      if (state === "missing") {
        const version = await invoke<string>("write_note", {
          path,
          content: draft,
          version: null,
        });
        this.update({ file: { content: draft, version }, state: "saving" });
        await this.save();
        return;
      }
      const file = await invoke<NoteFile>("read_note", { path });
      if (resolution === "mine") {
        this.update({ file, state: "saving" });
        await this.save();
        return;
      }
      if (resolution === "both") {
        await invoke("create_note", {
          folder: folderOf(path) ?? "",
          title: titleOf(path),
          content: this.#snapshot.draft,
        });
      }
      this.#replace(file);
    });
  }

  /** Stops the planned save. */
  stop(): void {
    clearTimeout(this.#timer);
  }

  /** Takes the contents of the file as the current text. */
  #replace(file: NoteFile): void {
    this.update({
      file,
      draft: file.content,
      state: "saved",
      revision: this.#snapshot.revision + 1,
    });
  }

  /** Plans a save. */
  #schedule(delay: number): void {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => void enqueue(() => this.save()), delay);
  }
}

/** Returns true if a note has a text that is only in memory. */
function isUnsaved(session: NoteSession): boolean {
  return session.isDirty;
}

/** Opens a note. Returns the same session if the note is open or has unsaved text. */
export function openSession(path: string): Promise<NoteSession> {
  return enqueue(async () => {
    const opened = sessions.get(path);
    if (opened) {
      return opened;
    }
    const file = await invoke<NoteFile>("read_note", { path });
    const session = new NoteSession(path, file);
    sessions.set(path, session);
    return session;
  });
}

/** Saves a note and forgets it if its text is saved. */
export function closeSession(session: NoteSession): Promise<void> {
  return enqueue(async () => {
    await session.save();
    if (!isUnsaved(session)) {
      session.stop();
      sessions.delete(session.getSnapshot().path);
    }
  });
}

/** Saves all notes and returns the paths of those that could not be saved. */
export function saveAll(): Promise<string[]> {
  return enqueue(async () => {
    for (const session of sessions.values()) {
      await session.save();
    }
    return [...sessions.values()]
      .filter(isUnsaved)
      .map((session) => session.getSnapshot().path);
  });
}

/** Compares all open notes with their files. */
export function checkAll(): Promise<void> {
  return enqueue(async () => {
    for (const session of sessions.values()) {
      await session.check();
    }
  });
}

/** Forgets all notes. */
export function forgetAll(): void {
  for (const session of sessions.values()) {
    session.stop();
  }
  sessions.clear();
}

/** Saves the notes inside an item. Throws an error if one of them cannot be saved. */
async function saveInside(path: string): Promise<NoteSession[]> {
  const inside = [...sessions.values()].filter((session) =>
    isInside(session.getSnapshot().path, path),
  );
  for (const session of inside) {
    await session.save();
    if (isUnsaved(session)) {
      throw "unsaved";
    }
  }
  return inside;
}

/**
 * Renames or moves a note or a folder.
 *
 * - saves all notes, because the links in them can change
 * - moves the item and updates the links if it is asked to
 * - gives the open notes their new paths and contents
 */
export function moveItem(
  from: string,
  to: string,
  updatesLinks: boolean,
): Promise<void> {
  return enqueue(async () => {
    for (const session of sessions.values()) {
      await session.save();
    }
    const inside = await saveInside(from);
    await invoke("move_item", { from, to, updatesLinks });
    for (const session of inside) {
      const { path } = session.getSnapshot();
      sessions.delete(path);
      const next = movedPath(path, from, to);
      sessions.set(next, session);
      session.update({ path: next });
    }
    for (const session of sessions.values()) {
      await session.check();
    }
  });
}

/** Moves a note to a new title, updates the links to it and returns its path. Adds a number to a taken name. */
async function moveToTitle(path: string, title: string): Promise<string> {
  for (let number = 1; ; number += 1) {
    const to = withTitle(path, number === 1 ? title : `${title} ${number}`);
    if (to === path) {
      return path;
    }
    try {
      await invoke("move_item", { from: path, to, updatesLinks: true });
      return to;
    } catch (error) {
      if (error !== "exists") {
        throw error;
      }
    }
  }
}

/**
 * Gives an open note another title and updates the links to it.
 *
 * - saves all notes, because the links in them can change
 * - returns null if the note is closed or cannot be saved
 * - moves the file, keeps the text that is typed during the move and returns the new path
 */
export function renameSession(
  session: NoteSession,
  title: string,
): Promise<string | null> {
  return enqueue(async () => {
    for (const item of sessions.values()) {
      await item.save();
    }
    const { path, state } = session.getSnapshot();
    if (
      sessions.get(path) !== session ||
      (state !== "saved" && state !== "saving")
    ) {
      return null;
    }
    const next = await moveToTitle(path, title);
    sessions.delete(path);
    sessions.set(next, session);
    session.update({ path: next });
    for (const item of sessions.values()) {
      await item.check();
    }
    return next;
  });
}

/** Moves a note or a folder to the Trash and forgets the notes inside it. */
export function trashItem(path: string): Promise<void> {
  return enqueue(async () => {
    const inside = await saveInside(path);
    await invoke("trash_item", { path });
    for (const session of inside) {
      session.stop();
      sessions.delete(session.getSnapshot().path);
    }
  });
}
