/**
 * @see https://v2.tauri.app/develop/calling-rust/
 */
import { invoke } from "@tauri-apps/api/core";
import { finishNaming } from "@/lib/note-naming";
import { NoteStore } from "@/lib/note-store";
import { titleOf } from "@/lib/paths";
import { finishRemoval } from "@/lib/removal";
import { allContents, notice, stage } from "@/lib/state";
import {
  askUser,
  currentNotes,
  leaveWorkspace,
  refresh,
  rememberedFile,
  setWorkspace,
  showFile,
} from "@/lib/workspace";
import { FolderFiles } from "~/lib/folder-files";
import { errorText, texts } from "~/lib/messages";
import { root } from "~/lib/window-stores";

/** Shows the error of an action. */
export function showError(cause: unknown): void {
  notice.set({ text: errorText(cause), isError: true });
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
  if (root.get() === null) {
    return true;
  }
  await finishRemoval();
  await finishNaming();
  const unsaved = await currentNotes().saveAll();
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

/** Lets the user choose a folder and opens it. If it cannot be opened, the previous one stays. */
export async function chooseFolder(): Promise<void> {
  notice.set(null);
  try {
    const path = await invoke<string | null>("choose_folder");
    if (!path || !(await canLeave(texts.openAnyway))) {
      return;
    }
    const previous = root.get();
    await leaveWorkspace();
    try {
      await showFolder(await invoke<string>("open_folder", { path }));
    } catch (cause) {
      if (previous !== null) {
        await showFolder(previous);
      }
      throw cause;
    }
  } catch (cause) {
    showError(cause);
  }
}

/** Opens the folder that the app offers before the first choice. */
export async function openDefaultFolder(): Promise<void> {
  notice.set(null);
  try {
    await showFolder(await invoke<string>("open_default_folder"));
  } catch (cause) {
    showError(cause);
  }
}

/** Opens the folder of the previous launch. */
export async function restoreFolder(): Promise<void> {
  try {
    const path = await invoke<string | null>("restore_folder");
    if (path !== null) {
      await showFolder(path);
    }
  } catch {
    notice.set({ text: texts.folderGone, isError: true });
  }
}
