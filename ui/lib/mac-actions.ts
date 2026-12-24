/**
 * @see https://v2.tauri.app/develop/calling-rust/
 */
import { invoke } from "@tauri-apps/api/core";
import { addActions } from "@/lib/actions";
import { SEARCH_FIELD } from "@/lib/element-ids";
import { type FileAction, fileActions } from "@/lib/file-actions";
import { uploadNote } from "~/lib/account-actions";
import { texts } from "~/lib/messages";
import { showError } from "~/lib/open-folder";
import { syncStatus } from "~/lib/sync";
import { dialog, isListOpen } from "~/lib/window-stores";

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

/** Shows the list in a narrow window and selects the text of the search. */
function search(): void {
  isListOpen.set(true);
  setTimeout(() => {
    const field = document.getElementById(SEARCH_FIELD) as HTMLInputElement;
    field.select();
  });
}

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
    search,
    sync: () => dialog.set("sync"),
  });
  updateFileActions();
  return syncStatus.subscribe(updateFileActions);
}
