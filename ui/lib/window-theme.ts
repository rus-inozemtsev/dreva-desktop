/**
 * @see https://v2.tauri.app/reference/javascript/api/namespacewindow/#settheme
 */
import { getCurrentWindow } from "@tauri-apps/api/window";
import { theme, watchTheme } from "@/lib/theme";

/** Gives the native parts of the window the chosen theme. */
function applyWindowTheme(): void {
  const chosen = theme.get();
  getCurrentWindow()
    .setTheme(chosen === "system" ? null : chosen)
    .catch((error) =>
      console.error("Failed to apply the theme to the window:", error),
    );
}

/** Keeps the colors of the page and of its window equal to the chosen theme. */
export function watchWindowTheme(): void {
  theme.subscribe(applyWindowTheme);
  watchTheme();
}
