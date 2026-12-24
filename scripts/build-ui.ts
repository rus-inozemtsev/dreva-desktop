/**
 * Builds the pages of the windows.
 *
 * - removes the previous build
 * - builds the pages with their scripts, styles and fonts
 *
 * @see https://bun.sh/docs/bundler
 * @see https://bun.sh/docs/bundler/plugins#onload
 * @see https://tailwindcss.com/docs/installation/tailwind-cli
 */
import { $, type BunPlugin } from "bun";

/** Main style sheet. */
const STYLE_SHEET = /\/ui\/main\.css$/;

/** Bundler plugin that compiles the main style sheet with Tailwind CSS. */
const tailwind: BunPlugin = {
  name: "tailwind",
  setup(build) {
    build.onLoad({ filter: STYLE_SHEET }, async ({ path }) => {
      const { exitCode, stdout, stderr } =
        await $`bunx --no-install @tailwindcss/cli --input ${path}`
          .quiet()
          .nothrow();
      if (exitCode !== 0) {
        throw new Error(stderr.toString());
      }
      return { contents: stdout.toString(), loader: "css" };
    });
  },
};

await $`rm -rf dist`;
await Bun.build({
  entrypoints: ["ui/index.html", "ui/capture.html"],
  outdir: "dist",
  minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [tailwind],
});
