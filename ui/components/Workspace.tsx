import { EmptyState } from "@/components/EmptyState";
import { FileView } from "@/components/FileView";
import { Sidebar } from "~/components/Sidebar";
import { texts } from "~/lib/messages";

/** Notes of the opened folder: the side panel and the main panel with the open file. */
export function Workspace() {
  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-panel border border-line bg-panel">
        <FileView
          empty={<EmptyState text={texts.emptyTitle} texts={texts} />}
          closed={<EmptyState text={texts.empty} texts={texts} />}
        />
      </main>
    </div>
  );
}
