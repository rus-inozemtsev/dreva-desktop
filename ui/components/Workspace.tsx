/**
 * @see https://react.dev/reference/react/useEffect
 */
import { useEffect } from "react";
import { EmptyState } from "@/components/EmptyState";
import { FileView } from "@/components/FileView";
import { Icon } from "@/components/Icon";
import { openFile } from "@/lib/state";
import { useStore } from "@/lib/store";
import { Sidebar } from "~/components/Sidebar";
import { WindowHeader } from "~/components/WindowHeader";
import { closeList, LIST_BUTTON, openList } from "~/lib/list-panel";
import { texts } from "~/lib/messages";
import { isListOpen } from "~/lib/window-stores";

/** Header of a narrow window with the button that opens the list. */
function NarrowHeader() {
  const isOpen = useStore(isListOpen);
  return (
    <div className="lg:hidden">
      <WindowHeader>
        <button
          type="button"
          aria-label={texts.menu}
          title={texts.menu}
          id={LIST_BUTTON}
          aria-expanded={isOpen}
          onClick={isOpen ? closeList : openList}
          className="ui-button ui-button-quiet ui-button-icon ml-2 size-7"
        >
          <Icon name="menu" />
        </button>
      </WindowHeader>
    </div>
  );
}

/** Notes of the opened folder: the list and the panel with the open file. */
export function Workspace() {
  const file = useStore(openFile);

  useEffect(() => isListOpen.set(false), [file]);

  return (
    <div className="flex h-screen flex-col">
      <NarrowHeader />
      <div className="relative flex min-h-0 flex-1">
        <Sidebar />
        <main className="mb-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-panel border border-line bg-panel max-lg:mx-2 lg:mt-2 lg:mr-2">
          <FileView
            empty={<EmptyState text={texts.emptyTitle} texts={texts} />}
            closed={<EmptyState text={texts.empty} texts={texts} />}
          />
        </main>
      </div>
    </div>
  );
}
