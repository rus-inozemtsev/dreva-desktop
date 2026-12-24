/**
 * @see https://bun.sh/docs/test/mocks
 */
import { beforeEach, expect, mock, test } from "bun:test";

/** Files of the folders on the disk. */
let disk: Record<string, Map<string, string>> = {};

/** Folder with which the commands work. */
let folder = "";

/** Folder that the user chooses. */
let chosen = "";

/** Operation that the command waits for before it opens a folder. */
let beforeOpening: () => Promise<void> = async () => {};

/** Arguments of the commands. */
type Values = Record<string, string>;

/** Commands of the app that work with the files in memory. */
const commands: Record<string, (values: Values) => unknown> = {
  choose_folder: () => chosen,
  open_folder: async ({ path }) => {
    await beforeOpening();
    if (!disk[path!]) {
      throw new Error("denied");
    }
    folder = path!;
    return path;
  },
  open_default_folder: () => {
    folder = "/first";
    return folder;
  },
  list_folder: () => ({
    folders: [],
    notes: [...disk[folder]!.keys()],
    tables: [],
    pictures: [],
  }),
  read_note: ({ path }) => {
    const content = disk[folder]!.get(path!);
    if (content === undefined) {
      throw "notFound";
    }
    return { content, version: content };
  },
  write_note: ({ path, content, version }) => {
    if (disk[folder]!.get(path!) !== version) {
      throw "changed";
    }
    disk[folder]!.set(path!, content!);
    return content;
  },
};

mock.module("@tauri-apps/api/core", () => ({
  convertFileSrc: (path: string) => path,
  invoke: async (command: string, values: Values = {}) =>
    commands[command]?.(values),
}));

/** Values of the storage of the window. */
const stored = new Map<string, string>();
Object.defineProperty(navigator, "language", { value: "en" });
Object.assign(globalThis, {
  localStorage: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  },
});

const { canLeave, chooseFolder, openDefaultFolder } =
  await import("~/lib/open-folder");
const { openFile, question, stage } = await import("@/lib/state");
const { openNotes, setTexts, showFile } = await import("@/lib/workspace");
const { texts } = await import("~/lib/messages");
const { root } = await import("~/lib/window-stores");

/** Answers the next question of the app. */
function answerNext(answer: boolean): void {
  const stop = question.subscribe(() => {
    const current = question.get();
    if (current) {
      stop();
      queueMicrotask(() => current.onAnswer(answer));
    }
  });
}

beforeEach(async () => {
  disk = {
    "/first": new Map([["A.md", "one"]]),
    "/second": new Map([["A.md", "other"]]),
  };
  beforeOpening = async () => {};
  openNotes()?.forgetAll();
  openFile.set(null);
  setTexts(texts);
  await openDefaultFolder();
  await showFile("A.md");
});

test("saves the text before another folder is opened", async () => {
  openFile.get()!.session!.edit("two");
  chosen = "/second";
  await chooseFolder();
  expect(root.get()).toBe("/second");
  expect(disk["/first"]!.get("A.md")).toBe("two");
  expect(disk["/second"]!.get("A.md")).toBe("other");
});

test("keeps the unsaved text if the folder cannot be opened", async () => {
  const { session } = openFile.get()!;
  session!.edit("mine");
  disk["/first"]!.set("A.md", "theirs");
  chosen = "/missing";
  answerNext(true);
  await chooseFolder();
  expect(root.get()).toBe("/first");
  expect(stage.get()).toBe("ready");
  expect(openFile.get()?.session).toBe(session);
  expect(session!.getSnapshot().draft).toBe("mine");
  expect(disk["/first"]!.get("A.md")).toBe("theirs");
});

test("lets the app quit while a folder is being opened", async () => {
  const opening = Promise.withResolvers<void>();
  beforeOpening = () => opening.promise;
  chosen = "/second";
  const change = chooseFolder();
  await Bun.sleep(1);
  const leaving = canLeave("Quit");
  opening.resolve();
  expect(await leaving).toBe(true);
  await change;
  expect(root.get()).toBe("/second");
});

test("opens one folder at a time", async () => {
  await Promise.all([openDefaultFolder(), openDefaultFolder()]);
  await showFile("A.md");
  openFile.get()!.session!.edit("two");
  expect(await openNotes()!.saveAll()).toEqual([]);
  expect(disk["/first"]!.get("A.md")).toBe("two");
});

test("asks about the unsaved text before the end", async () => {
  openFile.get()!.session!.edit("mine");
  disk["/first"]!.set("A.md", "theirs");
  answerNext(false);
  expect(await canLeave("Quit")).toBe(false);
});
