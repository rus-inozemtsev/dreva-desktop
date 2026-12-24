import { Tree } from "@/components/Tree";
import { texts } from "@/lib/messages";
import { describeShortcut } from "@/lib/shortcuts";

/** Properties of the page without an open note. */
interface EmptyStateProps {
  /** True if the opened folder has no notes. */
  isNew: boolean;
  onCreate: () => void;
}

/** Page without an open note: one line about what to do and a button that creates a note. */
export function EmptyState({ isNew, onCreate }: EmptyStateProps) {
  return (
    <section className="m-auto flex max-w-sm flex-col items-center py-10 text-center">
      <Tree className="size-20" isAnimated={false} />
      <p className="mt-4 mb-6 text-base">
        {isNew ? texts.emptyTitle : texts.empty}
      </p>
      <button
        type="button"
        onClick={onCreate}
        className={`ui-button ${isNew ? "ui-button-primary" : "ui-button-secondary"}`}
      >
        {texts.create}
        <kbd aria-hidden="true" className="ui-key">
          {describeShortcut("newNote")}
        </kbd>
      </button>
    </section>
  );
}
