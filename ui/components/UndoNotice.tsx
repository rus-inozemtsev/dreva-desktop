import { texts } from "@/lib/messages";
import { undoRemoval, useRemoval } from "@/lib/removal";
import { describeShortcut } from "@/lib/shortcuts";

/** Message at the bottom of the window with a button that returns the deleted item. */
export function UndoNotice() {
  const { canUndo } = useRemoval();
  if (!canUndo) {
    return null;
  }
  return (
    <div
      role="status"
      className="ui-notice fixed bottom-4 left-1/2 z-40 -translate-x-1/2"
    >
      {texts.deleted}
      <button
        type="button"
        onClick={() => undoRemoval()}
        className="ui-button ui-button-quiet"
      >
        {texts.undo}
        <kbd className="ui-key">{describeShortcut("undo")}</kbd>
      </button>
    </div>
  );
}
