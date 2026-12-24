/**
 * @see https://react.dev/reference/react-dom/components/common#capture-phase-events
 */
import type { KeyboardEvent } from "react";
import { FolderTools } from "@/components/FolderTools";
import { Icon } from "@/components/Icon";
import { ListArea } from "@/components/ListArea";
import { ListButton } from "@/components/ListButton";
import { SearchRow } from "@/components/SearchRow";
import { fileName } from "@/lib/paths";
import { searchText } from "@/lib/state";
import { useStore } from "@/lib/store";
import { useShortcutText } from "@/lib/use-shortcuts";
import { AccountMenu } from "~/components/AccountMenu";
import { WindowHeader } from "~/components/WindowHeader";
import { closeList } from "~/lib/list-panel";
import { texts } from "~/lib/messages";
import { chooseFolder } from "~/lib/open-folder";
import { describeSync, syncStatus } from "~/lib/sync";
import { dialog, isListOpen, root } from "~/lib/window-stores";

/** Line with the name of the opened folder and the button that creates a note. */
function FolderLine() {
  const folder = useStore(root) ?? "";
  const keys = useShortcutText("openFolder");
  return (
    <div className="flex shrink-0 items-center gap-1 max-lg:pt-2">
      <button
        type="button"
        title={`${folder}\n${texts.shortcuts.openFolder} ${keys}`}
        onClick={() => void chooseFolder()}
        className="ui-button ui-button-quiet min-w-0 shrink px-2 text-foreground"
      >
        <span className="truncate">{fileName(folder)}</span>
        <Icon name="expand" className="text-faint" />
      </button>
      <span className="ml-auto flex shrink-0">
        <ListButton
          action="createNote"
          icon="plus"
          label={texts.newNote}
          shortcut="newNote"
        />
      </span>
    </div>
  );
}

/** Line with the state of the synchronization that opens its window. */
function SyncLine() {
  const sync = useStore(syncStatus);
  const keys = useShortcutText("sync");
  return (
    <button
      type="button"
      title={`${texts.shortcuts.sync} ${keys}`}
      onClick={() => dialog.set("sync")}
      className={`flex h-8 shrink-0 items-center gap-2 rounded-control px-2 text-left text-xs outline-none hover:bg-hover focus-visible:ring-3 focus-visible:ring-foreground/30 ${sync.state === "failed" ? "text-danger" : "text-muted"}`}
    >
      <Icon name="sync" />
      <span className="truncate">{describeSync(sync)}</span>
    </button>
  );
}

/**
 * Side panel of the window.
 *
 * - shows the opened folder, the search, the folders and the notes
 * - shows the state of the synchronization and the user at the bottom
 * - opens over the note in a narrow window
 */
export function Sidebar() {
  const isOpen = useStore(isListOpen);

  /** Closes the panel if there is no menu or search that the key closes first. */
  const handleKeys = (event: KeyboardEvent) => {
    const hasMenu = document.querySelector(":popover-open") !== null;
    if (event.key === "Escape" && !hasMenu && !searchText.get()) {
      closeList();
    }
  };

  return (
    <>
      {isOpen && (
        <div
          aria-hidden="true"
          onClick={closeList}
          className="absolute inset-0 z-10 bg-background/60 lg:hidden"
        />
      )}
      <aside
        onKeyDownCapture={handleKeys}
        className={`w-sidebar shrink-0 flex-col pb-2 max-lg:absolute max-lg:inset-y-0 max-lg:left-0 max-lg:z-20 max-lg:rounded-r-panel max-lg:border-y max-lg:border-r max-lg:border-line max-lg:bg-surface max-lg:shadow-lg lg:flex ${isOpen ? "flex" : "hidden"}`}
      >
        <div className="max-lg:hidden">
          <WindowHeader />
        </div>
        <ListArea
          label={texts.notes}
          header={<FolderLine />}
          search={<SearchRow texts={texts} />}
          toolbar={<FolderTools />}
        />
        <div className="flex flex-col gap-1 px-2 pt-1">
          <SyncLine />
          <AccountMenu />
        </div>
      </aside>
    </>
  );
}
