import { Dialog } from "@/components/Dialog";
import { texts } from "@/lib/messages";
import { listKeys } from "@/lib/shortcuts";

/** Keys of each action in the order of the list. The keys of the quick note come from the settings. */
const ROWS: Record<keyof typeof texts.shortcuts, string[]> = {
  search: listKeys("search"),
  newNote: listKeys("newNote"),
  capture: [],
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
};

/** Properties of the list of key combinations. */
interface ShortcutsDialogProps {
  /** Global key combination of the quick note. It is empty if there is none. */
  keys: string;
  onClose: () => void;
}

/** Dialog with the key combinations of the app. */
export function ShortcutsDialog({ keys, onClose }: ShortcutsDialogProps) {
  const rows = { ...ROWS, capture: keys ? [keys] : [] };
  return (
    <Dialog title={texts.keyboard} isWide onClose={onClose}>
      <dl
        tabIndex={0}
        autoFocus
        className="ui-keys -mx-2 max-h-[calc(100vh-13rem)] overflow-y-auto rounded-control px-2 py-1 outline-none focus-visible:ring-3 focus-visible:ring-foreground/30"
      >
        {(Object.keys(rows) as (keyof typeof rows)[]).map((name) => (
          <div key={name}>
            <dt>
              {rows[name].map((key) => (
                <kbd key={key} className="ui-key">
                  {key}
                </kbd>
              ))}
            </dt>
            <dd>{texts.shortcuts[name]}</dd>
          </div>
        ))}
      </dl>
      <div className="ui-dialog-buttons">
        <button
          type="button"
          onClick={onClose}
          className="ui-button ui-button-primary"
        >
          {texts.close}
        </button>
      </div>
    </Dialog>
  );
}
