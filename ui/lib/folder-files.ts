/**
 * @see https://v2.tauri.app/develop/calling-rust/
 * @see https://v2.tauri.app/reference/javascript/api/namespacecore/#convertfilesrc
 */
import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { codeOf } from "@/lib/app-error";
import type { NoteFile, NoteFiles } from "@/lib/note-files";
import { fileName, folderOf, joinPath, titleOf, withTitle } from "@/lib/paths";
import type { KnownProperty, TableRows } from "@/lib/table-data";
import type { Contents, FoundNote, NoteSummary } from "@/lib/types";
import type { TableQuery } from "@/lib/vault/note-index";
import { toAppError } from "~/lib/errors";

/** Paths of the items of the opened folder. */
interface FolderPaths {
  folders: string[];
  notes: string[];
  tables: string[];
  pictures: string[];
}

/** Runs a command of the app. An error gets the form that the common interface can explain. */
async function call<T>(
  command: string,
  values?: Record<string, unknown>,
): Promise<T> {
  try {
    return await invoke<T>(command, values);
  } catch (cause) {
    throw toAppError(cause);
  }
}

/** Describes a file by its path. */
function summarize(id: string): NoteSummary {
  return { id, folderId: folderOf(id), title: titleOf(id) };
}

/** Notes in the opened folder of the Mac. The app reads the files again for each request. */
export class FolderFiles implements NoteFiles {
  /** Full path of the folder. */
  readonly #root: string;

  constructor(root: string) {
    this.#root = root;
  }

  invalidate(): void {}

  async list(): Promise<Contents> {
    const paths = await call<FolderPaths>("list_folder");
    return {
      folders: paths.folders.map((id) => ({
        id,
        parentId: folderOf(id),
        name: fileName(id),
      })),
      notes: paths.notes.map(summarize),
      tables: paths.tables.map(summarize),
      pictures: paths.pictures,
    };
  }

  read(path: string): Promise<NoteFile> {
    return call("read_note", { path });
  }

  write(path: string, content: string, version: string): Promise<string> {
    return call("write_note", { path, content, version });
  }

  restore(path: string, content: string): Promise<string> {
    return call("write_note", { path, content, version: null });
  }

  duplicate(path: string, content: string): Promise<string> {
    return this.create(folderOf(path), titleOf(path), content);
  }

  create(
    folder: string | null,
    title: string,
    content: string,
  ): Promise<string> {
    return call("create_note", { folder: folder ?? "", title, content });
  }

  createTable(
    folder: string | null,
    title: string,
    content: string,
  ): Promise<string> {
    return call("create_table", { folder: folder ?? "", title, content });
  }

  createFolder(parent: string | null, name: string): Promise<string> {
    return call("create_folder", { parent: parent ?? "", name });
  }

  countLinkUpdates(from: string, to: string): Promise<number> {
    return call("count_link_updates", { from, to });
  }

  move(from: string, to: string, updatesLinks: boolean): Promise<void> {
    return call("move_item", { from, to, updatesLinks });
  }

  async rename(path: string, title: string): Promise<string> {
    for (let number = 1; ; number += 1) {
      const to = withTitle(path, number === 1 ? title : `${title} ${number}`);
      if (to === path) {
        return path;
      }
      try {
        await this.move(path, to, true);
        return to;
      } catch (error) {
        if (codeOf(error) !== "exists") {
          throw error;
        }
      }
    }
  }

  remove(path: string): Promise<void> {
    return call("trash_item", { path });
  }

  search(query: string): Promise<FoundNote[]> {
    return call("search_notes", { query });
  }

  findBacklinks(path: string): Promise<string[]> {
    return call("find_backlinks", { path });
  }

  query(query: TableQuery): Promise<TableRows> {
    return call("query_notes", { query });
  }

  listProperties(): Promise<KnownProperty[]> {
    return call("list_properties");
  }

  async pictureUrl(path: string): Promise<string> {
    return convertFileSrc(joinPath(this.#root, path));
  }
}
