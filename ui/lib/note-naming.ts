import { texts } from "@/lib/messages";
import { type NoteSession, renameSession } from "@/lib/note-session";
import { titleOf } from "@/lib/paths";
import { isRemoved } from "@/lib/removal";
import { titleFromText } from "@/lib/title-from-text";

/** Paths of a note before and after it has received a name. */
interface Renaming {
  from: string;
  to: string;
}

/** Number that is added to a taken name. */
const NUMBER = / \d+$/;

/** Titles that the open notes have taken from their texts. */
const takenTitles = new WeakMap<NoteSession, string>();

/** End of the latest naming. */
let latest: Promise<unknown> = Promise.resolve();

/** Returns true if the user has chosen the title of a note. */
function hasOwnTitle(session: NoteSession): boolean {
  const title = titleOf(session.getSnapshot().path);
  const { newNote } = texts;
  return (
    title !== takenTitles.get(session) &&
    title !== newNote &&
    title.replace(NUMBER, "") !== newNote
  );
}

/**
 * Gives a note the title from its text.
 *
 * - skips a note without changes, with a title from the user or with a deletion that can be undone
 * - renames the file and updates the links to it
 * - returns null if the name has not changed
 */
async function applyName(session: NoteSession): Promise<Renaming | null> {
  const { path, draft } = session.getSnapshot();
  const title = titleFromText(draft);
  if (
    !title ||
    !session.wasEdited ||
    isRemoved(path) ||
    hasOwnTitle(session) ||
    [titleOf(path), titleOf(path).replace(NUMBER, "")].includes(title)
  ) {
    return null;
  }
  const to = await renameSession(session, title);
  if (to === null) {
    return null;
  }
  takenTitles.set(session, titleOf(to));
  return { from: path, to };
}

/** Names a note after its first line when the user has finished the line or left the note. */
export function nameNote(session: NoteSession): Promise<Renaming | null> {
  const result = latest
    .then(() => applyName(session))
    .catch((error) => {
      console.error("Failed to name the note:", error);
      return null;
    });
  latest = result;
  return result;
}

/** Waits until the notes have their names. */
export async function finishNaming(): Promise<void> {
  await latest;
}
