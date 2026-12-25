/**
 * @see https://v2.tauri.app/develop/calling-rust/
 * @see https://v2.tauri.app/develop/calling-frontend/
 * @see https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/RelativeTimeFormat
 */
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { createStore } from "@/lib/store";
import { errorText, locale, texts } from "~/lib/messages";

/** End of the title of a note that keeps the local text after a conflict. */
const CONFLICT = /\(conflict\)( \d+)?$/;

/** Result of a synchronization. */
interface Report {
  /** Paths of the files that cannot be synchronized. */
  skipped: string[];
  /** Numbers of the deletions that wait for a confirmation. */
  deletions: { local: number; remote: number } | null;
}

/** State of the synchronization. */
export type SyncStatus = (
  | { state: "off" | "syncing" }
  | { state: "done"; report: Report }
  | { state: "failed"; error: string }
) & {
  /** Time of the latest successful synchronization in milliseconds. */
  syncedAt: number | null;
};

/** Returns true if a note keeps the local text after a conflict. */
export function isConflict(title: string): boolean {
  return CONFLICT.test(title);
}

/** Returns a short text about the state. */
export function describeSync(status: SyncStatus): string {
  switch (status.state) {
    case "off":
      return texts.syncTitle;
    case "syncing":
      return texts.syncing;
    case "done":
      return status.report.deletions ? texts.syncWaits : texts.synced;
    case "failed":
      if (status.error === "offline") {
        return texts.syncOffline;
      }
      return status.error === "signedOut" || status.error === "otherAccount"
        ? texts.syncWaits
        : texts.syncFailed;
  }
}

/** Returns true if the synchronization has stopped and the user should know about it. */
export function hasProblem(status: SyncStatus): boolean {
  return status.state === "failed"
    ? status.error !== "offline"
    : status.state === "done" && status.report.deletions !== null;
}

/** Returns the number of days between a date and today. */
function countDays(date: Date): number {
  const [from, to] = [date, new Date()].map((day) =>
    Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()),
  );
  return Math.round((to - from) / 86_400_000);
}

/**
 * Returns the text of a time.
 *
 * - names today and yesterday by words
 * - writes other days as dates
 */
export function describeTime(time: number): string {
  const date = new Date(time);
  const days = countDays(date);
  if (days < 0 || days > 1) {
    return date.toLocaleString(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }
  const day = new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
    -days,
    "day",
  );
  return `${day}, ${date.toLocaleTimeString(locale, { timeStyle: "short" })}`;
}

/** Returns the reason why the synchronization has failed. */
export function explainFailure(error: string): string {
  return error === "signedOut" ? texts.signedOutSync : errorText(error);
}

/** Latest state of the synchronization. */
export const syncStatus = createStore<SyncStatus>({
  state: "off",
  syncedAt: null,
});

/**
 * Follows the state of the synchronization.
 *
 * - listens to the changes and loads the current state
 * - returns a function that stops the work
 */
export function watchSync(): () => void {
  const unlisten = listen<SyncStatus>("sync-changed", ({ payload }) =>
    syncStatus.set(payload),
  );
  void unlisten
    .then(() => invoke<SyncStatus>("get_sync_status"))
    .then((next) => syncStatus.set(next));
  return () => void unlisten.then((stop) => stop());
}

/** Turns on the synchronization of the opened folder. */
export function enableSync(): Promise<void> {
  return invoke("enable_sync");
}

/** Turns off the synchronization of the opened folder. */
export function disableSync(): Promise<void> {
  return invoke("disable_sync");
}

/** Synchronizes the opened folder now. */
export function runSync(allowsDeletions: boolean): Promise<void> {
  return invoke("sync_now", { allowsDeletions });
}
