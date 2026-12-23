/**
 * @see https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage
 */
import { useState } from "react";
import { folderOf } from "@/lib/paths";

/** Key under which the open folders are stored. */
const KEY = "open-folders";

/** Reads the stored folders. */
function readFolders(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
  } catch {
    return new Set();
  }
}

/**
 * Remembers which folders of the tree are open.
 *
 * - `toggle` opens or closes a folder
 * - `reveal` opens all folders around an item
 */
export function useOpenFolders() {
  const [folders, setFolders] = useState(readFolders);

  const change = (update: (folders: Set<string>) => void) => {
    setFolders((current) => {
      const next = new Set(current);
      update(next);
      localStorage.setItem(KEY, JSON.stringify([...next]));
      return next;
    });
  };

  return {
    folders,
    toggle: (path: string, isOpen: boolean) =>
      change((next) => {
        if (isOpen) {
          next.add(path);
        } else {
          next.delete(path);
        }
      }),
    reveal: (path: string) =>
      change((next) => {
        for (
          let folder = folderOf(path);
          folder !== null;
          folder = folderOf(folder)
        ) {
          next.add(folder);
        }
      }),
  };
}
