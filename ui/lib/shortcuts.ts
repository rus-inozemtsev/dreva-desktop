/**
 * @see https://react.dev/reference/react/useEffectEvent
 * @see https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code
 */
import { useEffect, useEffectEvent } from "react";

/** Sign of each modifier key. */
const MODIFIERS = {
  command: "⌘",
  "shift-command": "⇧⌘",
  "control-option": "⌃⌥",
} as const;

/** Key combination. */
interface Shortcut {
  /** Physical key. */
  code: string;
  /** Name of the key for the user. */
  key: string;
  modifiers: keyof typeof MODIFIERS;
}

/** Key combinations of the window with all notes. */
export const SHORTCUTS = {
  search: { code: "KeyK", key: "K", modifiers: "command" },
  newNote: { code: "KeyN", key: "N", modifiers: "command" },
  toggleEditing: { code: "KeyE", key: "E", modifiers: "command" },
  rename: { code: "KeyR", key: "R", modifiers: "control-option" },
  move: { code: "KeyM", key: "M", modifiers: "control-option" },
  remove: { code: "Backspace", key: "⌫", modifiers: "control-option" },
  reveal: { code: "KeyO", key: "O", modifiers: "control-option" },
  newFolder: { code: "KeyF", key: "F", modifiers: "control-option" },
  editFolder: { code: "KeyG", key: "G", modifiers: "control-option" },
  removeFolder: { code: "KeyD", key: "D", modifiers: "control-option" },
  openFolder: { code: "KeyO", key: "O", modifiers: "command" },
  upload: { code: "KeyU", key: "U", modifiers: "control-option" },
  newTable: { code: "KeyT", key: "T", modifiers: "control-option" },
  filters: { code: "KeyI", key: "I", modifiers: "control-option" },
  columns: { code: "KeyC", key: "C", modifiers: "control-option" },
  sync: { code: "KeyS", key: "S", modifiers: "control-option" },
  update: { code: "KeyV", key: "V", modifiers: "control-option" },
  account: { code: "KeyL", key: "L", modifiers: "shift-command" },
  help: { code: "Slash", key: "/", modifiers: "command" },
} as const satisfies Record<string, Shortcut>;

/** Action that has a key combination. */
export type ShortcutName = keyof typeof SHORTCUTS;

/** Returns the text of a key combination. */
export function describeShortcut(name: ShortcutName): string {
  const { key, modifiers } = SHORTCUTS[name];
  return `${MODIFIERS[modifiers]}${key}`;
}

/** Checks that an event is a key combination. */
function matches(event: KeyboardEvent, { code, modifiers }: Shortcut): boolean {
  const isOption = modifiers === "control-option";
  return (
    event.code === code &&
    event.metaKey === !isOption &&
    event.ctrlKey === isOption &&
    event.altKey === isOption &&
    event.shiftKey === (modifiers === "shift-command")
  );
}

/**
 * Runs actions on their key combinations while the component is in the window.
 *
 * - finds the action of the pressed combination
 * - does nothing while a dialog is open
 * - keeps the event from the editor
 */
export function useShortcuts(
  actions: Partial<Record<ShortcutName, () => void>>,
): void {
  const press = useEffectEvent((event: KeyboardEvent) => {
    const names = Object.keys(actions) as ShortcutName[];
    const name = names.find((item) => matches(event, SHORTCUTS[item]));
    if (!name || document.querySelector("dialog[open]")) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    actions[name]?.();
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => press(event);
    document.addEventListener("keydown", listener, true);
    return () => document.removeEventListener("keydown", listener, true);
  }, []);
}
