import { texts } from "@/lib/messages";
import { undoRemoval, useRemoval } from "@/lib/removal";
import { describeShortcut } from "@/lib/shortcuts";
import { KEY, TOOL_BUTTON } from "@/lib/styles";

/** Message at the bottom of the window with a button that returns the deleted item. */
export function UndoNotice() {
  const { canUndo } = useRemoval();
  if (!canUndo) {
    return null;
  }
  return (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-panel border border-line bg-surface py-1.5 pr-1.5 pl-4 text-sm shadow-lg"
    >
      {texts.deleted}
      <button
        type="button"
        onClick={() => undoRemoval()}
        className={`text-foreground! ${TOOL_BUTTON}`}
      >
        {texts.undo}
        <kbd className={KEY}>{describeShortcut("undo")}</kbd>
      </button>
    </div>
  );
}
