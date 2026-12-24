/**
 * @see https://v2.tauri.app/reference/javascript/api/namespacewindow/#isfullscreen
 * @see https://developer.mozilla.org/en-US/docs/Web/API/Window/resize_event
 */
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useEffect, useState } from "react";

/**
 * Tells whether the window takes the full screen.
 *
 * - reads the state when the component appears
 * - reads it again after each change of the window size
 */
export function useFullScreen(): boolean {
  const [isFullScreen, setIsFullScreen] = useState(false);

  useEffect(() => {
    const read = () =>
      void getCurrentWindow()
        .isFullscreen()
        .then(setIsFullScreen, () => undefined);
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);

  return isFullScreen;
}
