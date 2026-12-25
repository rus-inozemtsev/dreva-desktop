/**
 * @see https://react.dev/reference/react-dom/client/createRoot
 * @see https://v2.tauri.app/develop/calling-rust/
 */
import { invoke } from "@tauri-apps/api/core";
import { createRoot } from "react-dom/client";
import { restoreSidebar } from "@/lib/sidebar";
import { takeMacShortcuts } from "@/lib/shortcuts";
import { App } from "~/components/App";
import { locale } from "~/lib/messages";
import { markInactiveWindow } from "~/lib/window-state";
import { watchWindowTheme } from "~/lib/window-theme";

const container = document.getElementById("root");
if (!container) {
  throw new Error("The page has no container for the window");
}
document.documentElement.lang = locale;
takeMacShortcuts();
markInactiveWindow();
restoreSidebar();
createRoot(container).render(<App />);
void watchWindowTheme().then(() => invoke("finish_launch"));
