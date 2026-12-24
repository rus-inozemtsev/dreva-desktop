import { Dialog } from "@/components/Dialog";
import { texts } from "@/lib/messages";
import {
  describeShortcut,
  SHORTCUTS,
  type ShortcutName,
} from "@/lib/shortcuts";
import { PRIMARY_BUTTON } from "@/lib/styles";

/** Dialog with the key combinations of the app. */
export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const rows = [
    { keys: "⌃⌥⌘N", text: texts.shortcuts.capture },
    ...(Object.keys(SHORTCUTS) as ShortcutName[]).map((name) => ({
      keys: describeShortcut(name),
      text: texts.shortcuts[name],
    })),
    { keys: "↑ ↓ ← →", text: texts.shortcuts.arrows },
    { keys: "↑ ↓ ← → ↩", text: texts.shortcuts.cells },
    { keys: "⌥← ⌥→", text: texts.shortcuts.moveColumn },
    { keys: "[[", text: texts.shortcuts.link },
    { keys: "⌥Tab", text: texts.shortcuts.buttons },
  ];
  return (
    <Dialog title={texts.keyboard} isWide onClose={onClose}>
      <dl className="mt-4 columns-2 gap-x-8 text-sm">
        {rows.map(({ keys, text }) => (
          <div key={keys} className="flex break-inside-avoid gap-3 py-1">
            <dt className="w-20 shrink-0 font-semibold whitespace-nowrap">
              {keys}
            </dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        autoFocus
        onClick={onClose}
        className={`mt-6 ${PRIMARY_BUTTON}`}
      >
        {texts.close}
      </button>
    </Dialog>
  );
}
