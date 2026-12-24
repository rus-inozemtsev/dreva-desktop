import { Tree } from "@/components/Tree";
import { texts } from "@/lib/messages";
import { describeShortcut } from "@/lib/shortcuts";
import { ACTION_BUTTON } from "@/lib/styles";

/** Properties of the page without an open note. */
interface EmptyStateProps {
  /** True if the opened folder has no notes. */
  isNew: boolean;
  onCreate: () => void;
}

/** Page without an open note: one line about what to do and a button that creates a note. */
export function EmptyState({ isNew, onCreate }: EmptyStateProps) {
  return (
    <section className="m-auto flex max-w-sm flex-col items-center gap-5 py-10 text-center">
      <Tree className="size-20" isAnimated={false} />
      <p className="text-base">{isNew ? texts.emptyTitle : texts.empty}</p>
      <button type="button" onClick={onCreate} className={ACTION_BUTTON}>
        {texts.create}
        <kbd
          aria-hidden="true"
          className="font-sans text-xs font-normal opacity-70"
        >
          {describeShortcut("newNote")}
        </kbd>
      </button>
    </section>
  );
}
