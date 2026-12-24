/**
 * @see https://react.dev/reference/react/useEffectEvent
 * @see https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code
 */
import { useEffect, useEffectEvent } from "react";

/** Signs of the modifier keys. A key with Shift is named by its character. */
const SIGNS = {
  command: "⌘",
  "shift-command": "⇧⌘",
  "control-option": "⌃⌥",
  shift: "",
  none: "",
} as const;

/** Modifier keys of a combination. */
type Modifiers = keyof typeof SIGNS;

/** Key combination. */
interface Combination {
  /** Physical key. */
  code: string;
  /** Name of the key for the user. A combination without a name is not in the list of keys. */
  key?: string;
  modifiers: Modifiers;
}

/** Key combinations of an action. */
interface Shortcut {
  combinations: Combination[];
  /** Leaves the combinations with Command to the text while the cursor is in a field. */
  isTextCommand?: boolean;
}

/** Key combinations of the window with all notes. */
export const SHORTCUTS = {
  search: {
    combinations: [
      { code: "KeyK", key: "K", modifiers: "command" },
      { code: "Slash", key: "/", modifiers: "none" },
    ],
  },
  newNote: {
    combinations: [
      { code: "KeyN", key: "N", modifiers: "command" },
      { code: "KeyN", key: "N", modifiers: "none" },
    ],
  },
  toggleEditing: {
    combinations: [
      { code: "KeyE", key: "E", modifiers: "command" },
      { code: "KeyE", key: "E", modifiers: "none" },
    ],
  },
  rename: {
    combinations: [{ code: "KeyR", key: "R", modifiers: "control-option" }],
  },
  move: {
    combinations: [{ code: "KeyM", key: "M", modifiers: "control-option" }],
  },
  removeSelected: {
    combinations: [
      { code: "Backspace", key: "⌫", modifiers: "command" },
      { code: "Backspace", key: "⌫", modifiers: "none" },
      { code: "Delete", modifiers: "none" },
    ],
    isTextCommand: true,
  },
  remove: {
    combinations: [
      { code: "Backspace", key: "⌫", modifiers: "control-option" },
    ],
  },
  undo: {
    combinations: [{ code: "KeyZ", key: "Z", modifiers: "command" }],
    isTextCommand: true,
  },
  reveal: {
    combinations: [{ code: "KeyO", key: "O", modifiers: "control-option" }],
  },
  openFolder: {
    combinations: [{ code: "KeyO", key: "O", modifiers: "command" }],
  },
  openDefaultFolder: {
    combinations: [{ code: "KeyD", key: "D", modifiers: "command" }],
  },
  newFolder: {
    combinations: [
      { code: "KeyF", key: "F", modifiers: "none" },
      { code: "KeyF", key: "F", modifiers: "control-option" },
    ],
  },
  editFolder: {
    combinations: [{ code: "KeyG", key: "G", modifiers: "control-option" }],
  },
  removeFolder: {
    combinations: [{ code: "KeyD", key: "D", modifiers: "control-option" }],
  },
  newTable: {
    combinations: [{ code: "KeyT", key: "T", modifiers: "control-option" }],
  },
  filters: {
    combinations: [{ code: "KeyI", key: "I", modifiers: "control-option" }],
  },
  columns: {
    combinations: [{ code: "KeyC", key: "C", modifiers: "control-option" }],
  },
  sync: {
    combinations: [{ code: "KeyS", key: "S", modifiers: "control-option" }],
  },
  upload: {
    combinations: [{ code: "KeyU", key: "U", modifiers: "control-option" }],
  },
  settings: {
    combinations: [{ code: "Comma", key: ",", modifiers: "command" }],
  },
  account: {
    combinations: [{ code: "KeyL", key: "L", modifiers: "shift-command" }],
  },
  update: {
    combinations: [
      { code: "KeyU", key: "U", modifiers: "command" },
      { code: "KeyV", modifiers: "control-option" },
    ],
  },
  site: {
    combinations: [{ code: "KeyO", key: "O", modifiers: "shift-command" }],
  },
  help: {
    combinations: [
      { code: "Slash", key: "?", modifiers: "shift" },
      { code: "Slash", key: "/", modifiers: "command" },
    ],
  },
} as const satisfies Record<string, Shortcut>;

/** Action that has a key combination. */
export type ShortcutName = keyof typeof SHORTCUTS;

/** Action of a key combination. Returns false if there is nothing to do. */
type Action = () => boolean | void;

/** Returns the texts of all key combinations of an action. */
export function listKeys(name: ShortcutName): string[] {
  const { combinations }: Shortcut = SHORTCUTS[name];
  return combinations.flatMap(({ key, modifiers }) =>
    key ? [`${SIGNS[modifiers]}${key}`] : [],
  );
}

/** Returns the text of the first key combination of an action. */
export function describeShortcut(name: ShortcutName): string {
  return listKeys(name)[0] ?? "";
}

/** Returns true if an element takes typed text. */
function isField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.matches("input, select, textarea"))
  );
}

/** Checks the modifier keys of an event. */
function hasModifiers(event: KeyboardEvent, modifiers: Modifiers): boolean {
  const isOption = modifiers === "control-option";
  return (
    event.metaKey === modifiers.endsWith("command") &&
    event.shiftKey === modifiers.startsWith("shift") &&
    event.ctrlKey === isOption &&
    event.altKey === isOption
  );
}

/**
 * Checks that an event belongs to an action.
 *
 * - compares the key and the modifiers with each combination
 * - in a field skips the keys that type or change text
 */
function matches(event: KeyboardEvent, shortcut: Shortcut): boolean {
  const isTyping = isField(event.target);
  return shortcut.combinations.some(({ code, modifiers }) => {
    const isText =
      modifiers === "none" ||
      modifiers === "shift" ||
      (modifiers === "command" && shortcut.isTextCommand);
    return (
      event.code === code &&
      hasModifiers(event, modifiers) &&
      !(isTyping && isText)
    );
  });
}

/**
 * Runs actions on their key combinations while the component is in the window.
 *
 * - finds the action of the pressed combination
 * - does nothing while a dialog is open, unless the actions belong to the dialog
 * - does nothing while a word is being composed or the key is held
 * - keeps a handled event from the editor and the menu
 */
export function useShortcuts(
  actions: Partial<Record<ShortcutName, Action>>,
  { isInDialog = false } = {},
): void {
  const press = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.repeat ||
      event.isComposing ||
      (!isInDialog && document.querySelector("dialog[open]"))
    ) {
      return;
    }
    const names = Object.keys(actions) as ShortcutName[];
    const name = names.find(
      (item) => actions[item] && matches(event, SHORTCUTS[item]),
    );
    if (name && actions[name]?.() !== false) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => press(event);
    document.addEventListener("keydown", listener, true);
    return () => document.removeEventListener("keydown", listener, true);
  }, []);
}
