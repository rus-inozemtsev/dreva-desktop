import { Dialog } from "@/components/Dialog";
import { texts } from "@/lib/messages";
import { listKeys, SHORTCUTS, type ShortcutName } from "@/lib/shortcuts";
import { ACTION_BUTTON, KEY } from "@/lib/styles";

/** Properties of the list of key combinations. */
interface ShortcutsDialogProps {
  /** Global key combination of the quick note. */
  keys: string;
  onClose: () => void;
}

/** Dialog with the key combinations of the app. */
export function ShortcutsDialog({ keys, onClose }: ShortcutsDialogProps) {
  const rows = [
    { keys: [keys], text: texts.shortcuts.capture },
    ...(Object.keys(SHORTCUTS) as ShortcutName[]).map((name) => ({
      keys: listKeys(name),
      text: texts.shortcuts[name],
    })),
    { keys: ["↑", "↓", "←", "→"], text: texts.shortcuts.arrows },
    { keys: ["↩"], text: texts.shortcuts.cells },
    { keys: ["⌥←", "⌥→"], text: texts.shortcuts.moveColumn },
    { keys: ["[["], text: texts.shortcuts.link },
    { keys: ["⌘↩"], text: texts.shortcuts.submit },
    { keys: ["Esc"], text: texts.shortcuts.close },
    { keys: ["⌥Tab"], text: texts.shortcuts.buttons },
  ];
  return (
    <Dialog title={texts.keyboard} isWide onClose={onClose}>
      <dl
        tabIndex={0}
        autoFocus
        className="-mx-2 my-4 grid max-h-[calc(100vh-13rem)] grid-cols-[auto_1fr] items-baseline gap-x-5 gap-y-2 overflow-y-auto rounded-control px-2 py-1 outline-none focus-visible:ring-3 focus-visible:ring-foreground/30"
      >
        {rows.map((row) => (
          <div key={row.text} className="contents">
            <dt className="flex gap-1">
              {row.keys.filter(Boolean).map((key) => (
                <kbd key={key} className={KEY}>
                  {key}
                </kbd>
              ))}
            </dt>
            <dd>{row.text}</dd>
          </div>
        ))}
      </dl>
      <button type="button" onClick={onClose} className={ACTION_BUTTON}>
        {texts.close}
      </button>
    </Dialog>
  );
}
