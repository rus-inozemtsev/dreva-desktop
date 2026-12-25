import { FolderTools } from "@/components/FolderTools";
import { Icon } from "@/components/Icon";
import { ListArea } from "@/components/ListArea";
import { SearchRow } from "@/components/SearchRow";
import { SidebarHeader } from "@/components/SidebarHeader";
import { fileName } from "@/lib/paths";
import { useStore } from "@/lib/store";
import { useShortcutText } from "@/lib/use-shortcuts";
import { AccountMenu } from "~/components/AccountMenu";
import { WindowHeader } from "~/components/WindowHeader";
import { texts } from "~/lib/messages";
import { chooseFolder } from "~/lib/open-folder";
import { describeSync, syncStatus } from "~/lib/sync";
import { dialog, root } from "~/lib/window-stores";

/** Button with the name of the opened folder that opens another one. */
function FolderButton() {
  const folder = useStore(root) ?? "";
  const keys = useShortcutText("openFolder");
  return (
    <button
      type="button"
      title={`${folder}\n${texts.shortcuts.openFolder} ${keys}`}
      onClick={() => void chooseFolder()}
      className="ui-button ui-button-quiet min-w-0 shrink px-2 text-foreground"
    >
      <span className="truncate">{fileName(folder)}</span>
      <Icon name="expand" className="text-faint" />
    </button>
  );
}

/** Line with the state of the synchronization that opens its window. The narrow panel shows it only after an error and before a confirmation. */
function SyncLine() {
  const sync = useStore(syncStatus);
  const keys = useShortcutText("sync");
  const isWaiting = sync.state === "done" && sync.report.deletions !== null;
  const hasProblem = sync.state === "failed" || isWaiting;
  return (
    <button
      type="button"
      title={`${describeSync(sync)}\n${texts.shortcuts.sync} ${keys}`}
      onClick={() => dialog.set("sync")}
      className={`flex h-8 shrink-0 items-center gap-2 rounded-control px-2 text-left text-xs outline-none hover:bg-hover compact:h-control compact:justify-center focus-visible:ring-3 focus-visible:ring-foreground/30 ${sync.state === "failed" ? "text-danger" : "text-muted"} ${hasProblem ? "" : "compact:hidden"}`}
    >
      <Icon name="sync" />
      <span className="truncate compact:sr-only">{describeSync(sync)}</span>
    </button>
  );
}

/**
 * Side panel of the window.
 *
 * - shows the opened folder, the search, the folders and the notes
 * - shows the state of the synchronization and the user at the bottom
 * - keeps only the buttons in the narrow form
 */
export function Sidebar() {
  return (
    <aside className="flex w-sidebar shrink-0 flex-col gap-1 pb-3 compact:w-22">
      <WindowHeader isInSidebar />
      <ListArea
        label={texts.notes}
        header={<SidebarHeader place={<FolderButton />} />}
        search={<SearchRow texts={texts} />}
        toolbar={<FolderTools />}
      />
      <div className="flex flex-col gap-1 px-2">
        <SyncLine />
        <AccountMenu />
      </div>
    </aside>
  );
}
