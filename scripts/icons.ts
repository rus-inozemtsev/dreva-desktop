/**
 * Generates the icons of the app from the "Dreva" ornament.
 *
 * - draws the app icon
 * - draws the icon of the menu bar with a smaller tree
 * - converts the picture to the formats that Tauri needs
 *
 * @see https://v2.tauri.app/develop/icons/
 * @see https://bun.sh/docs/runtime/shell
 * @see https://bun.sh/docs/runtime/file-io
 */
import { $ } from "bun";

const ICONS_DIR = "src-tauri/icons";

/** Rows of the ornament. Each X is a cross. */
const ROWS = [
  "....X....",
  "...XXX...",
  "..X.X.X..",
  ".X..X..X.",
  "X..XXX..X",
  "..X.X.X..",
  ".X..X..X.",
  "X...X...X",
  "....X....",
  "...XXX...",
];

/** Rows of the smaller tree for the menu bar. */
const TRAY_ROWS = [
  "...X...",
  "..XXX..",
  ".X.X.X.",
  "X.XXX.X",
  "..X.X..",
  ".X...X.",
  "...X...",
];

/** Position of the first cross, distance between crosses and size of a cross. */
interface Stitch {
  left: number;
  top: number;
  step: number;
  size: number;
}

/** Returns the path data of all crosses of an ornament. */
function draw(rows: string[], { left, top, step, size }: Stitch): string {
  return rows
    .flatMap((row, y) =>
      [...row].flatMap((cell, x) =>
        cell === "X"
          ? [
              `M${left + x * step} ${top + y * step}l${size} ${size}m0 ${-size}l${-size} ${size}`,
            ]
          : [],
      ),
    )
    .join("");
}

const appPath = draw(ROWS, { left: 188, top: 150.5, step: 75, size: 48 });
const appIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect x="100" y="100" width="824" height="824" rx="185" fill="#009966"/><path d="${appPath}" stroke="#fff7ed" stroke-width="22" stroke-linecap="round" fill="none"/></svg>`;

const trayPath = draw(TRAY_ROWS, { left: 2, top: 2, step: 6, size: 4 });
const trayIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44"><path d="${trayPath}" stroke="#000" stroke-width="2" stroke-linecap="round" fill="none"/></svg>`;

await Bun.write(`${ICONS_DIR}/icon.svg`, appIcon);
await Bun.write(`${ICONS_DIR}/tray.svg`, trayIcon);
await $`bun tauri icon ${ICONS_DIR}/icon.svg --output ${ICONS_DIR}`;
await $`bun tauri icon ${ICONS_DIR}/tray.svg --output ${ICONS_DIR} --png 44`;
await $`mv ${ICONS_DIR}/44x44.png ${ICONS_DIR}/tray.png`;
await $`rm -rf ${ICONS_DIR}/android ${ICONS_DIR}/ios`;
