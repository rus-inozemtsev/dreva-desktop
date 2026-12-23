/**
 * @see https://react.dev/reference/react-dom/client/createRoot
 */
import { createRoot } from "react-dom/client";
import { App } from "@/components/App";
import { locale } from "@/lib/messages";

const container = document.getElementById("root");
if (!container) {
  throw new Error("The page has no container for the window");
}
document.documentElement.lang = locale;
createRoot(container).render(<App />);
