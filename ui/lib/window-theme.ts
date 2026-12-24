/**
 * @see https://v2.tauri.app/reference/javascript/api/namespacewindow/#settheme
 * @see https://v2.tauri.app/reference/javascript/api/namespacewindow/#setbackgroundcolor
 */
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isDarkTheme, theme, watchTheme } from "@/lib/theme";
import { DARK_SCHEME, THEME_COLORS } from "@/lib/themes";

/** Gives the native parts and the background of the window the chosen theme. */
function applyWindowTheme(): void {
  const chosen = theme.get();
  const shown = getCurrentWindow();
  Promise.all([
    shown.setTheme(chosen === "system" ? null : chosen),
    shown.setBackgroundColor(
      isDarkTheme() ? THEME_COLORS.dark : THEME_COLORS.light,
    ),
  ]).catch((error) =>
    console.error("Failed to apply the theme to the window:", error),
  );
}

/** Keeps the colors of the page and of its window equal to the chosen theme. */
export function watchWindowTheme(): void {
  theme.subscribe(applyWindowTheme);
  watchTheme();
  window.matchMedia(DARK_SCHEME).addEventListener("change", applyWindowTheme);
}
