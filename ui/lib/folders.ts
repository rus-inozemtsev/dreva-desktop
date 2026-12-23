import type { Folder } from "@/lib/types";

/** Folder with its depth in the tree. */
export interface TreeItem {
  folder: Folder;
  depth: number;
}

/**
 * Lists the folders in the order of the tree.
 *
 * - starts from the folders of the given parent
 * - places the subfolders of each folder right after it
 * - leaves out the given folder with everything inside it
 */
export function flattenTree(
  folders: Folder[],
  excludedId?: string,
  parentId: string | null = null,
  depth = 0,
): TreeItem[] {
  return folders
    .filter(
      (folder) => folder.parentId === parentId && folder.id !== excludedId,
    )
    .flatMap((folder) => [
      { folder, depth },
      ...flattenTree(folders, excludedId, folder.id, depth + 1),
    ]);
}
