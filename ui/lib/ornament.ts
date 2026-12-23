/** Rows of the ornament "Dreva". Each X is a cross-stitch. */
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

/** Number of columns of the ornament. */
export const ORNAMENT_WIDTH = ROWS[0].length;

/** Number of rows of the ornament. */
export const ORNAMENT_HEIGHT = ROWS.length;

/** Column and row of each cross. */
export const CROSSES = ROWS.flatMap((row, y) =>
  [...row].flatMap((cell, x) => (cell === "X" ? [{ x, y }] : [])),
);
