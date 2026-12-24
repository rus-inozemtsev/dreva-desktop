/**
 * Checks the folder of the common interface before a release.
 *
 * - loads the published commits
 * - stops the release if the folder has changes that are not committed
 * - stops the release if its commit is not the latest published one
 *
 * @see https://bun.sh/docs/runtime/shell
 * @see https://git-scm.com/docs/git-status
 */
import { join } from "node:path";
import { $ } from "bun";

/** Folder of the repository with the common interface. */
const COMMON_FOLDER = join(import.meta.dir, "../../dreva");

const git = $.cwd(COMMON_FOLDER);
await git`git fetch --quiet origin main`;
const changes = await git`git status --porcelain`.text();
const current = await git`git rev-parse HEAD`.text();
const published = await git`git rev-parse origin/main`.text();
if (changes !== "" || current !== published) {
  throw new Error(`${COMMON_FOLDER} differs from the published main branch`);
}
