/**
 * @see https://v2.tauri.app/develop/calling-rust/
 * @see https://v2.tauri.app/develop/calling-frontend/
 */
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useEffect, useState } from "react";
import { texts } from "@/lib/messages";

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
export type SyncStatus =
  | { state: "off" | "syncing" }
  | { state: "done"; report: Report }
  | { state: "failed"; error: string };

/** Returns true if a note keeps the local text after a conflict. */
export function isConflict(title: string): boolean {
  return CONFLICT.test(title);
}

/** Returns a short text about the state. */
export function describeSync(status: SyncStatus): string {
  switch (status.state) {
    case "off":
      return texts.sync;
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

/** Returns the state of the synchronization and the actions that change it. */
export function useSync() {
  const [status, setStatus] = useState<SyncStatus>({ state: "off" });

  useEffect(() => {
    const unlisten = listen<SyncStatus>("sync-changed", ({ payload }) =>
      setStatus(payload),
    );
    void unlisten
      .then(() => invoke<SyncStatus>("get_sync_status"))
      .then(setStatus);
    return () => void unlisten.then((stop) => stop());
  }, []);

  return {
    status,
    enable: () => invoke<void>("enable_sync"),
    disable: () => invoke<void>("disable_sync"),
    run: (allowsDeletions: boolean) =>
      invoke<void>("sync_now", { allowsDeletions }),
  };
}
