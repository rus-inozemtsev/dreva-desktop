/**
 * @see https://react.dev/reference/react-dom/client/createRoot
 */
import { createRoot } from "react-dom/client";
import { takeMacShortcuts } from "@/lib/shortcuts";
import { App } from "~/components/App";
import { locale } from "~/lib/messages";
import { markInactiveWindow } from "~/lib/window-state";

const container = document.getElementById("root");
if (!container) {
  throw new Error("The page has no container for the window");
}
document.documentElement.lang = locale;
takeMacShortcuts();
markInactiveWindow();
createRoot(container).render(<App />);
