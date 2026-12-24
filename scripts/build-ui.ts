/**
 * Builds the pages of the windows.
 *
 * - removes the previous build
 * - builds the pages with their scripts, styles and fonts
 *
 * @see https://bun.sh/docs/bundler
 * @see https://bun.sh/docs/bundler/plugins#onload
 * @see https://bun.sh/docs/bundler/plugins#onresolve
 * @see https://tailwindcss.com/docs/installation/tailwind-cli
 */
import { join } from "node:path";
import { $, type BunPlugin } from "bun";

/** Folder of the interface that is common with the browser. */
const WEB_FOLDER = join(import.meta.dir, "../../dreva/web");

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

/** Packages that the common interface uses. */
const COMMON_PACKAGES = /^(react|react-dom)(\/|$)/;

/** Bundler plugin that takes the packages of the common interface from its folder, so that the bundle has one copy of them. */
const commonPackages: BunPlugin = {
  name: "common-packages",
  setup(build) {
    build.onResolve({ filter: COMMON_PACKAGES }, ({ path }) => ({
      path: Bun.resolveSync(path, WEB_FOLDER),
    }));
  },
};

await $`rm -rf dist`;
await Bun.build({
  entrypoints: ["ui/index.html", "ui/capture.html"],
  outdir: "dist",
  minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [tailwind, commonPackages],
});
