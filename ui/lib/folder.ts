/**
 * @see https://v2.tauri.app/develop/calling-rust/
 */
import { invoke } from "@tauri-apps/api/core";
import { fileName, folderOf, titleOf } from "@/lib/paths";
import type { Contents, NoteSummary } from "@/lib/types";

/** Describes a file by its path. */
function summarize(id: string): NoteSummary {
  return { id, folderId: folderOf(id), title: titleOf(id) };
}

/** Loads the contents of the opened folder. */
export async function loadContents(): Promise<Contents> {
  const { folders, notes, tables, pictures } = await invoke<{
    folders: string[];
    notes: string[];
    tables: string[];
    pictures: string[];
  }>("list_folder");
  return {
    folders: folders.map((id) => ({
      id,
      parentId: folderOf(id),
      name: fileName(id),
    })),
    notes: notes.map(summarize),
    tables: tables.map(summarize),
    pictures,
  };
}
