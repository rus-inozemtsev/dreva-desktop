/**
 * @see https://v2.tauri.app/develop/calling-rust/
 */
import { invoke } from "@tauri-apps/api/core";
import { addActions } from "@/lib/actions";
import { type FileAction, fileActions } from "@/lib/file-actions";
import { focusSearch } from "@/lib/sidebar";
import { uploadNote } from "~/lib/account-actions";
import { texts } from "~/lib/messages";
import { showError } from "~/lib/open-folder";
import { syncStatus } from "~/lib/sync";
import { dialog } from "~/lib/window-stores";

/** Action that shows the open file in Finder. */
const REVEAL: FileAction = {
  name: "reveal",
  icon: "reveal",
  label: texts.reveal,
  run: (path) => invoke("reveal_item", { path }).catch(showError),
};

/** Action that copies the open note to the account. */
const UPLOAD: FileAction = {
  name: "upload",
  icon: "upload",
  label: texts.upload,
  isForNotes: true,
  run: uploadNote,
};

/** Offers a copy to the account only while the folder is not synchronized. */
function updateFileActions(): void {
  const isOff = syncStatus.get().state === "off";
  fileActions.set(isOff ? [REVEAL, UPLOAD] : [REVEAL]);
}

/** Adds the actions that only the Mac app has. Returns a function that stops their updates. */
export function addMacActions(): () => void {
  addActions({
    openSettings: () => dialog.set("settings"),
    openShortcuts: () => dialog.set("keys"),
    search: focusSearch,
    sync: () => dialog.set("sync"),
  });
  updateFileActions();
  return syncStatus.subscribe(updateFileActions);
}
