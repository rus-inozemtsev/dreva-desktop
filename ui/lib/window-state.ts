/**
 * @see https://developer.mozilla.org/en-US/docs/Web/API/Window/blur_event
 */

/**
 * Marks the page while its window is inactive.
 *
 * - reads the state at the start
 * - changes the mark when the window loses or gets the focus
 */
export function markInactiveWindow(): void {
  const { dataset } = document.documentElement;
  const mark = () => {
    dataset.window = "inactive";
  };
  const clear = () => {
    delete dataset.window;
  };
  window.addEventListener("blur", mark);
  window.addEventListener("focus", clear);
  if (!document.hasFocus()) {
    mark();
  }
}
