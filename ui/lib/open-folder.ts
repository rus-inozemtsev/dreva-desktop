/**
 * @see https://v2.tauri.app/develop/calling-rust/
 */
import { invoke } from "@tauri-apps/api/core";
import { finishNaming } from "@/lib/note-naming";
import { NoteStore } from "@/lib/note-store";
import { titleOf } from "@/lib/paths";
import { finishRemoval } from "@/lib/removal";
import { allContents, isEditing, notice, stage } from "@/lib/state";
import {
  askUser,
  leaveWorkspace,
  openNotes,
  refresh,
  rememberedFile,
  scheduleRefresh,
  setWorkspace,
  showFile,
} from "@/lib/workspace";
import { FolderFiles } from "~/lib/folder-files";
import { errorText, texts } from "~/lib/messages";
import { root } from "~/lib/window-stores";

/** True while a folder is being opened. */
let isOpening = false;

/** True if the files have changed while the list could not be updated. */
let isStale = false;

/** Shows the error of an action. */
export function showError(cause: unknown): void {
  notice.set({ text: errorText(cause), isError: true });
}

/** Updates the list after a change of the files. While a folder is being opened, the update waits. */
export function followChanges(): void {
  if (stage.get() === "ready") {
    scheduleRefresh();
  } else {
    isStale = true;
  }
}

/**
 * Runs the opening of a folder.
 *
 * - does nothing if another folder is being opened
 * - shows the error
 * - updates the list if the files have changed meanwhile
 */
async function openOnce(action: () => Promise<void>): Promise<void> {
  if (isOpening) {
    return;
  }
  isOpening = true;
  notice.set(null);
  try {
    await action();
  } catch (cause) {
    showError(cause);
  } finally {
    isOpening = false;
  }
  if (isStale && stage.get() === "ready") {
    isStale = false;
    scheduleRefresh();
  }
}

/**
 * Shows the notes of a folder that the app has opened.
 *
 * - loads the list of the files
 * - opens the file of the previous visit if it still exists
 */
async function showFolder(path: string): Promise<void> {
  setWorkspace({ id: path, notes: new NoteStore(new FolderFiles(path)) });
  root.set(path);
  isEditing.set(false);
  await refresh().catch(showError);
  const file = rememberedFile();
  const { notes, tables } = allContents.get();
  if (file && [...notes, ...tables].some(({ id }) => id === file)) {
    await showFile(file).catch(showError);
  }
  stage.set("ready");
}

/**
 * Prepares the notes for the end of the work with the folder.
 *
 * - finishes the deletion that can still be undone
 * - names and saves all notes
 * - if it is impossible, asks whether to lose the unsaved text
 */
export async function canLeave(confirm: string): Promise<boolean> {
  const notes = openNotes();
  if (!notes) {
    return true;
  }
  await finishRemoval();
  await finishNaming();
  const unsaved = await notes.saveAll();
  if (unsaved.length === 0) {
    return true;
  }
  await invoke("show_notes");
  const answer = await askUser({
    title: texts.unsavedTitle,
    text: unsaved.map(titleOf).join(", "),
    confirm,
    isDangerous: true,
  });
  return answer === true;
}

/**
 * Replaces the opened folder with another one.
 *
 * - saves the notes and runs the command that opens the folder
 * - if the command fails, leaves the previous folder with its unsaved text
 */
async function changeFolder(path: string): Promise<void> {
  let opened = path;
  const openFolder = async () => {
    opened = await invoke<string>("open_folder", { path });
  };
  const notes = openNotes();
  await (notes
    ? leaveWorkspace(() => notes.release(openFolder))
    : openFolder());
  await showFolder(opened);
}

/** Lets the user choose a folder and opens it. If it cannot be opened, the previous one stays. */
export function chooseFolder(): Promise<void> {
  return openOnce(async () => {
    const path = await invoke<string | null>("choose_folder");
    if (path && (await canLeave(texts.openAnyway))) {
      await changeFolder(path);
    }
  });
}

/** Opens the folder that the app offers before the first choice. */
export function openDefaultFolder(): Promise<void> {
  return openOnce(async () =>
    showFolder(await invoke<string>("open_default_folder")),
  );
}

/** Opens the folder of the previous launch. */
export function restoreFolder(): Promise<void> {
  return openOnce(async () => {
    const path = await invoke<string | null>("restore_folder").catch(() => {
      notice.set({ text: texts.folderGone, isError: true });
      return null;
    });
    if (path !== null) {
      await showFolder(path);
    }
  });
}
