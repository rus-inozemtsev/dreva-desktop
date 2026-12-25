/**
 * @see https://v2.tauri.app/learn/window-customization/#manual-implementation-of-data-tauri-drag-region
 */
import { useFullScreen } from "~/lib/use-full-screen";

/** Properties of the header. */
interface WindowHeaderProps {
  /** True if the header has the width of the side panel. */
  isInSidebar?: boolean;
}

/** Header of the window with the name of the app. It moves the window. The narrow side panel hides the name. */
export function WindowHeader({ isInSidebar = false }: WindowHeaderProps) {
  const isFullScreen = useFullScreen();
  return (
    <header
      data-tauri-drag-region
      className={`window-header ${isFullScreen ? "pl-4!" : ""}`}
    >
      <span
        data-tauri-drag-region
        className={`window-name ${isInSidebar ? "compact:hidden" : ""}`}
      >
        Dreva
      </span>
    </header>
  );
}
