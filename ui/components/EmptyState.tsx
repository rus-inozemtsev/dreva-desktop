import { Icon, type IconName } from "@/components/Icon";
import { Tree } from "@/components/Tree";
import { texts } from "@/lib/messages";
import { describeShortcut, type ShortcutName } from "@/lib/shortcuts";

/** Action that the user can start without an open note. */
export interface StartAction {
  icon: IconName;
  label: string;
  shortcut: ShortcutName;
  run: () => void;
}

/** Properties of the page without an open note. */
interface EmptyStateProps {
  /** True if the opened folder has no notes. */
  isNew: boolean;
  actions: StartAction[];
}

/** Page without an open note: a list of actions with their key combinations. */
export function EmptyState({ isNew, actions }: EmptyStateProps) {
  return (
    <section className="flex min-h-full flex-col items-center justify-center gap-3 pb-10 text-center">
      <Tree className="size-16" isAnimated={false} />
      <h1 className="mt-1 text-2xl">
        {isNew ? texts.emptyTitle : texts.nothingOpen}
      </h1>
      <p className="max-w-sm text-pretty text-muted">
        {isNew ? texts.emptyText : texts.empty}
      </p>
      <ul className="mt-3 w-full max-w-xs">
        {actions.map(({ icon, label, shortcut, run }) => (
          <li key={shortcut}>
            <button
              type="button"
              onClick={run}
              className="flex w-full items-center gap-3 rounded-md px-3 py-1.5 text-left text-sm font-medium outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-foreground/30"
            >
              <Icon name={icon} className="text-muted" />
              <span className="flex-1">{label}</span>
              <kbd className="font-heading text-muted">
                {describeShortcut(shortcut)}
              </kbd>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
