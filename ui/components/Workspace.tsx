/**
 * @see https://react.dev/reference/react/useEffect
 */
import { type KeyboardEvent, useEffect } from "react";
import { CreateButton } from "@/components/CreateButton";
import { CreateTools } from "@/components/CreateTools";
import { EmptyState } from "@/components/EmptyState";
import { FileView } from "@/components/FileView";
import { FolderTools } from "@/components/FolderTools";
import { Icon } from "@/components/Icon";
import { ListArea } from "@/components/ListArea";
import { SearchBox } from "@/components/SearchBox";
import { SidebarFooter } from "@/components/SidebarFooter";
import { ToolButton } from "@/components/ToolButton";
import { fileName } from "@/lib/paths";
import { openFile, searchText } from "@/lib/state";
import { useStore } from "@/lib/store";
import { useShortcutText } from "@/lib/use-shortcuts";
import { WindowHeader } from "~/components/WindowHeader";
import { texts } from "~/lib/messages";
import { chooseFolder } from "~/lib/open-folder";
import { describeSync, syncStatus } from "~/lib/sync";
import { closeList, LIST_BUTTON, openList } from "~/lib/list-panel";
import { dialog, isListOpen, root } from "~/lib/window-stores";

/** Header of the window with the opened folder and the state of the synchronization. */
function Header() {
  const folder = useStore(root) ?? "";
  const isOpen = useStore(isListOpen);
  const sync = useStore(syncStatus);
  const openKeys = useShortcutText("openFolder");
  return (
    <WindowHeader>
      <button
        type="button"
        aria-label={texts.menu}
        title={texts.menu}
        id={LIST_BUTTON}
        aria-expanded={isOpen}
        onClick={isOpen ? closeList : openList}
        className="ui-button ui-button-quiet ui-button-icon ml-1 size-7 lg:hidden"
      >
        <Icon name="menu" />
      </button>
      <button
        type="button"
        title={`${folder}\n${texts.shortcuts.openFolder} ${openKeys}`}
        onClick={() => void chooseFolder()}
        className="ui-button ui-button-quiet h-7 min-w-0 shrink px-2 lg:ml-1"
      >
        <Icon name="folder" />
        <span className="max-w-60 truncate">{fileName(folder)}</span>
        <Icon name="expand" />
      </button>
      <span data-tauri-drag-region className="h-full flex-1" />
      <ToolButton
        icon="sync"
        label={describeSync(sync)}
        shortcut="sync"
        hasLabel
        className="-mr-2 h-7 px-2"
        onClick={() => dialog.set("sync")}
      />
    </WindowHeader>
  );
}

/** Panel with the search, the folders and the notes. In a narrow window it opens over the note. */
function Sidebar() {
  const isOpen = useStore(isListOpen);

  /** Closes the panel if there is no search that the key clears first. */
  const handleKeys = (event: KeyboardEvent) => {
    if (event.key === "Escape" && !searchText.get()) {
      closeList();
    }
  };

  return (
    <>
      {isOpen && (
        <div
          aria-hidden="true"
          onClick={closeList}
          className="absolute inset-0 z-10 bg-foreground/30 lg:hidden"
        />
      )}
      <aside
        onKeyDownCapture={handleKeys}
        className={`w-sidebar shrink-0 flex-col border-r border-line bg-background max-lg:absolute max-lg:inset-y-0 max-lg:left-0 max-lg:z-20 max-lg:shadow-xl lg:flex ${isOpen ? "flex" : "hidden"}`}
      >
        <ListArea
          label={texts.notes}
          search={
            <div className="flex gap-2 pt-1 max-lg:pt-3">
              <SearchBox label={texts.search} />
              <CreateButton
                aria-label={texts.newNote}
                title={texts.newNote}
                className="ui-button-icon"
              >
                <Icon name="plus" />
              </CreateButton>
            </div>
          }
          toolbar={
            <>
              <div className="flex items-center">
                <h2 className="mr-auto truncate px-2 text-sm text-muted">
                  {texts.notes}
                </h2>
                <CreateTools texts={texts} />
              </div>
              <FolderTools />
            </>
          }
        />
        <SidebarFooter texts={texts} />
      </aside>
    </>
  );
}

/** Notes of the opened folder: the list and the open file. */
export function Workspace() {
  const file = useStore(openFile);

  useEffect(() => isListOpen.set(false), [file]);

  return (
    <div className="flex h-screen flex-col">
      <Header />
      <div className="relative flex min-h-0 flex-1">
        <Sidebar />
        <main className="min-w-0 flex-1 overflow-y-auto px-4 pt-1 pb-24 lg:px-10">
          <div className="flex min-h-full flex-col">
            <FileView
              empty={
                <EmptyState text={texts.emptyTitle} texts={texts} isMain />
              }
              closed={<EmptyState text={texts.empty} texts={texts} />}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
