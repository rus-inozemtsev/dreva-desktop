/**
 * @see https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/
 */
import type { KeyboardEvent } from "react";

/** Selector of the elements between which the arrow keys move the focus. */
const ITEMS = "[data-list-item]";

/**
 * Moves the focus between the items of a list with the arrow keys.
 *
 * - finds the focused item among the visible items
 * - moves the focus to the previous or the next one
 */
export function moveFocus(event: KeyboardEvent<HTMLElement>): void {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step || event.altKey || event.ctrlKey || event.metaKey) {
    return;
  }
  const items = [
    ...event.currentTarget.querySelectorAll<HTMLElement>(ITEMS),
  ].filter((item) => item.offsetParent !== null);
  const current = items.indexOf(event.target as HTMLElement);
  const next = items[current + step];
  if (current !== -1 && next) {
    event.preventDefault();
    next.focus();
  }
}
