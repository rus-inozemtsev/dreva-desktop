/**
 * @see https://v2.tauri.app/reference/javascript/api/namespacewindow/#settheme
 * @see https://v2.tauri.app/reference/javascript/api/namespacewindow/#setbackgroundcolor
 */
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isDarkTheme, theme, watchTheme } from "@/lib/theme";
import { DARK_SCHEME, THEME_COLORS } from "@/lib/themes";

/** Gives the native parts and the background of the window the chosen theme. */
async function applyWindowTheme(): Promise<void> {
  const chosen = theme.get();
  const shown = getCurrentWindow();
  await Promise.all([
    shown.setTheme(chosen === "system" ? null : chosen),
    shown.setBackgroundColor(
      isDarkTheme() ? THEME_COLORS.dark : THEME_COLORS.light,
    ),
  ]).catch((error) =>
    console.error("Failed to apply the theme to the window:", error),
  );
}

/**
 * Keeps the colors of the page and of its window equal to the chosen theme.
 *
 * - applies the stored theme and waits until the window has it
 * - follows the choice and the color scheme of the system
 */
export async function watchWindowTheme(): Promise<void> {
  watchTheme();
  theme.subscribe(applyWindowTheme);
  window.matchMedia(DARK_SCHEME).addEventListener("change", applyWindowTheme);
  await applyWindowTheme();
}
