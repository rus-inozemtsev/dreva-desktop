/**
 * @see https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/
 */
import type { KeyboardEvent } from "react";
import type { DroppedItem } from "@/lib/drag";

/** Selector of the elements between which the arrow keys move the focus. */
const ITEMS = "[data-list-item]";

/**
 * Moves the focus between the items of a list with the arrow keys, Home and End.
 *
 * - finds the focused item among the visible items
 * - moves the focus to the previous, the next, the first or the last one
 * - leaves Home and End to the text of a field
 */
export function moveFocus(event: KeyboardEvent<HTMLElement>): void {
  const isEdge = event.key === "Home" || event.key === "End";
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (
    (!step && !isEdge) ||
    (isEdge && event.target instanceof HTMLInputElement) ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey
  ) {
    return;
  }
  const items = [
    ...event.currentTarget.querySelectorAll<HTMLElement>(ITEMS),
  ].filter((item) => item.offsetParent !== null);
  const current = items.indexOf(event.target as HTMLElement);
  const next = step
    ? items[current + step]
    : items.at(event.key === "Home" ? 0 : -1);
  if (current !== -1 && next) {
    event.preventDefault();
    next.focus();
  }
}

/** Attribute with the kind and the path of a folder or a file of the tree. */
const TREE_ITEM = "data-tree-item";

/** Returns the attribute that marks an item of the tree. */
export function treeItem({ kind, id }: DroppedItem): Record<string, string> {
  return { [TREE_ITEM]: `${kind} ${id}` };
}

/** Returns the item of the tree that has the focus, or null. */
export function focusedTreeItem(): DroppedItem | null {
  const text = document.activeElement?.getAttribute(TREE_ITEM) ?? "";
  const kind = text.slice(0, text.indexOf(" "));
  return kind === "folder" || kind === "note"
    ? { kind, id: text.slice(kind.length + 1) }
    : null;
}

/** Moves the focus to an item of the tree after the next render. */
export function focusTreeItem({ kind, id }: DroppedItem): void {
  setTimeout(() =>
    document
      .querySelector<HTMLElement>(
        `[${TREE_ITEM}="${CSS.escape(`${kind} ${id}`)}"]`,
      )
      ?.focus(),
  );
}

/** Moves the focus from an item of the tree to the nearest item outside it. */
export function leaveTreeItem(): void {
  const node = document.activeElement?.closest("li");
  const items = [...document.querySelectorAll<HTMLElement>(`[${TREE_ITEM}]`)];
  const current = items.findIndex((item) => item === document.activeElement);
  if (current !== -1) {
    const next = items.slice(current + 1).find((item) => !node?.contains(item));
    (next ?? items[current - 1])?.focus();
  }
}
