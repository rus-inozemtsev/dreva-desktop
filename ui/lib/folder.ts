/**
 * @see https://v2.tauri.app/develop/calling-rust/
 */
import { invoke } from "@tauri-apps/api/core";
import { fileName, folderOf, titleOf } from "@/lib/paths";
import type { Contents } from "@/lib/types";

/** Loads the contents of the opened folder. */
export async function loadContents(): Promise<Contents> {
  const { folders, notes, pictures } = await invoke<{
    folders: string[];
    notes: string[];
    pictures: string[];
  }>("list_folder");
  return {
    folders: folders.map((id) => ({
      id,
      parentId: folderOf(id),
      name: fileName(id),
    })),
    notes: notes.map((id) => ({
      id,
      folderId: folderOf(id),
      title: titleOf(id),
    })),
    pictures,
  };
}
