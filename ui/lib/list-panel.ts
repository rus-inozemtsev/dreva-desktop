/**
 * @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLInputElement/select
 */
import { SEARCH_FIELD } from "@/lib/element-ids";
import { isListOpen } from "~/lib/window-stores";

/** Identifier of the button that opens the list in a narrow window. */
export const LIST_BUTTON = "list-button";

/** Shows the list in a narrow window and selects the text of the search. */
export function openList(): void {
  isListOpen.set(true);
  setTimeout(() => {
    const field = document.getElementById(SEARCH_FIELD) as HTMLInputElement;
    field.select();
  });
}

/** Hides the list in a narrow window and returns the focus to its button. */
export function closeList(): void {
  isListOpen.set(false);
  document.getElementById(LIST_BUTTON)?.focus();
}
