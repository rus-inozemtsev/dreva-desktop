/**
 * @see https://v2.tauri.app/learn/window-customization/#manual-implementation-of-data-tauri-drag-region
 */
import type { ReactNode } from "react";
import { useFullScreen } from "~/lib/use-full-screen";

/** Header of the window with the name of the app. It moves the window. */
export function WindowHeader({ children }: { children?: ReactNode }) {
  const isFullScreen = useFullScreen();
  return (
    <header
      data-tauri-drag-region
      className={`window-header ${isFullScreen ? "pl-4!" : ""}`}
    >
      <span data-tauri-drag-region className="window-name compact:hidden">
        Dreva
      </span>
      {children}
    </header>
  );
}
