/**
 * @see https://v2.tauri.app/develop/calling-rust/
 * @see https://v2.tauri.app/develop/calling-frontend/
 */
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { restoreFolders } from "@/lib/open-folders";
import { notice, question, stage } from "@/lib/state";
import {
  currentNotes,
  refresh,
  scheduleRefresh,
  setTexts,
} from "@/lib/workspace";
import { addMacActions } from "~/lib/mac-actions";
import { texts, withKeys } from "~/lib/messages";
import { canLeave, restoreFolder, showError } from "~/lib/open-folder";
import { refreshStatus } from "~/lib/status";
import { watchSync } from "~/lib/sync";
import { dialog, isStarted } from "~/lib/window-stores";

/** Event that the library of the updates sends before the app restarts. */
const RESTART_EVENT = "plotno-updater:before-restart";

/** Details of the event about the restart. */
interface RestartDetail {
  /** Delays the restart until the promise is settled and cancels it if the result is false. */
  waitUntil: (task: Promise<boolean>) => void;
}

/** Address that opens outside the app. */
const EXTERNAL = /^[a-z][a-z\d+.-]*:/i;

/** Saves the notes before the end of the work. Returns false if the user cancels it or has another question. */
async function prepareEnd(confirm: string): Promise<boolean> {
  return question.get() === null && (await canLeave(confirm));
}

/** Quits the app after the notes are saved. */
async function quit(): Promise<void> {
  if (await prepareEnd(texts.quitAnyway)) {
    await invoke("quit");
  }
}

/** Shows the settings from the menu of the app. */
async function showSettings(): Promise<void> {
  await invoke("show_notes");
  if (question.get() === null) {
    dialog.set("settings");
  }
}

/** Opens a link of a note in the browser instead of the window. */
function openLink(event: MouseEvent): void {
  const link = event.target instanceof Element && event.target.closest("a");
  if (link) {
    event.preventDefault();
    const url = link.getAttribute("href") ?? "";
    if (EXTERNAL.test(url)) {
      invoke("open_link", { url }).catch(showError);
    }
  }
}

/** Loads the state of the app and tells the user if the key of the quick note is taken. */
async function loadFirstStatus(): Promise<void> {
  const { hasShortcut, shortcut } = await refreshStatus();
  if (!hasShortcut) {
    notice.set({ text: withKeys(texts.noShortcut, shortcut) });
  }
}

/**
 * Starts the work of the window.
 *
 * - opens the folder of the previous launch
 * - follows the files, the synchronization and the requests of the app
 * - saves the notes when the window loses the focus and before a restart
 * - returns a function that stops the work
 */
export function startWork(): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  setTexts(texts);
  restoreFolders();
  const stopActions = addMacActions();
  const stopSync = watchSync();
  void restoreFolder().finally(() => isStarted.set(true));
  loadFirstStatus().catch(() => undefined);

  const isReady = () => stage.get() === "ready";
  const listeners = [
    listen("quit-requested", () => void quit()),
    listen("settings-requested", () => void showSettings()),
    listen("folder-changed", () => {
      if (isReady()) {
        scheduleRefresh();
      }
    }),
  ];
  window.addEventListener(
    "focus",
    () => {
      if (isReady()) {
        refresh().catch(showError);
      }
    },
    { signal },
  );
  window.addEventListener(
    "blur",
    () => {
      if (isReady()) {
        void currentNotes().saveAll();
      }
    },
    { signal },
  );
  window.addEventListener(
    RESTART_EVENT,
    (event) => {
      const { detail } = event as CustomEvent<RestartDetail>;
      detail.waitUntil(prepareEnd(texts.updateAnyway));
    },
    { signal },
  );
  document.addEventListener("click", openLink, { signal });

  return () => {
    controller.abort();
    stopActions();
    stopSync();
    for (const unlisten of listeners) {
      void unlisten.then((stop) => stop());
    }
  };
}
