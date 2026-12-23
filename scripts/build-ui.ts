/**
 * Builds the pages of the windows.
 *
 * - removes the previous build
 * - builds the pages with their scripts, styles and fonts
 *
 * @see https://bun.sh/docs/bundler
 * @see https://bun.sh/docs/bundler/fullstack#tailwindcss-in-html-routes
 */
import { $ } from "bun";
import tailwind from "bun-plugin-tailwind";

await $`rm -rf dist`;
await Bun.build({
  entrypoints: ["ui/index.html", "ui/capture.html"],
  outdir: "dist",
  minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [tailwind],
});
