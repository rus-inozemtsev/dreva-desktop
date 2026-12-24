/**
 * @see https://v2.tauri.app/develop/calling-rust/
 */
import { invoke } from "@tauri-apps/api/core";
import { askUser } from "@/lib/workspace";
import { texts } from "~/lib/messages";
import { canLeave, showError } from "~/lib/open-folder";
import { dialog } from "~/lib/window-stores";

/** Looks for a new version. The library of the updates shows the result. */
export function checkUpdates(): void {
  void invoke("plugin:plotno-updater|check");
}

/** Deletes the data of the app after a question. The notes stay. */
export async function deleteData(): Promise<void> {
  const isConfirmed = await askUser({
    title: texts.deleteDataTitle,
    text: texts.deleteDataText,
    confirm: texts.deleteData,
    isDangerous: true,
  });
  if (isConfirmed && (await canLeave(texts.quitAnyway))) {
    dialog.set(null);
    try {
      localStorage.clear();
      await invoke("delete_data");
    } catch (cause) {
      showError(cause);
    }
  }
}
