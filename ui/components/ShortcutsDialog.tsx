import { Dialog } from "@/components/Dialog";
import { ShortcutRows } from "@/components/ShortcutRows";
import { listKeys } from "@/lib/shortcuts";
import { useStore } from "@/lib/store";
import { texts } from "~/lib/messages";
import { status as appStatus } from "~/lib/status";
import { dialog } from "~/lib/window-stores";

/** Returns the keys of each action in the order of the list. Takes the global keys of the quick note. */
function listRows(capture: string[]) {
  return {
    search: listKeys("search"),
    toggleSidebar: listKeys("toggleSidebar"),
    newNote: listKeys("newNote"),
    capture,
    newFolder: listKeys("newFolder"),
    newTable: listKeys("newTable"),
    openFolder: listKeys("openFolder"),
    openDefaultFolder: listKeys("openDefaultFolder"),
    toggleEditing: listKeys("toggleEditing"),
    cells: ["↩"],
    rename: listKeys("rename"),
    move: listKeys("move"),
    editFolder: listKeys("editFolder"),
    submit: ["⌘↩"],
    removeSelected: listKeys("removeSelected"),
    remove: listKeys("remove"),
    removeFolder: listKeys("removeFolder"),
    undo: listKeys("undo"),
    link: ["[["],
    openLink: ["⌥↩"],
    filters: listKeys("filters"),
    columns: listKeys("columns"),
    moveColumn: ["⌥←", "⌥→"],
    reveal: listKeys("reveal"),
    upload: listKeys("upload"),
    sync: listKeys("sync"),
    arrows: ["↑", "↓", "←", "→"],
    buttons: ["⌥Tab"],
    close: ["Esc"],
    settings: listKeys("settings"),
    account: listKeys("account"),
    update: listKeys("update"),
    site: listKeys("site"),
    help: listKeys("help"),
  } satisfies Partial<Record<keyof typeof texts.shortcuts, string[]>>;
}

/** Dialog with the key combinations of the app. */
export function ShortcutsDialog() {
  const status = useStore(appStatus);
  const rows = listRows(status?.hasShortcut ? [status.shortcut] : []);
  const close = () => dialog.set(null);
  return (
    <Dialog title={texts.keyboard} isWide onClose={close}>
      <ShortcutRows rows={rows} names={texts.shortcuts} />
      <div className="ui-dialog-buttons">
        <button
          type="button"
          onClick={close}
          className="ui-button ui-button-primary"
        >
          {texts.close}
        </button>
      </div>
    </Dialog>
  );
}
