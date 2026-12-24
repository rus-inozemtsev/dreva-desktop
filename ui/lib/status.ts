/**
 * @see https://v2.tauri.app/develop/calling-rust/
 */
import { invoke } from "@tauri-apps/api/core";
import { createStore } from "@/lib/store";

/** State of the app for the settings. */
export interface Status {
  isSignedIn: boolean;
  /** Name and email of the signed-in user. */
  profile: { name: string | null; email: string } | null;
  /** Address of the service. */
  server: string;
  /** Global key combination of the quick note. */
  shortcut: string;
  /** False if another app uses the global key combination. */
  hasShortcut: boolean;
  isLaunchedAtLogin: boolean;
  version: string;
  /** Path of the folder that the app offers before the first choice. */
  defaultFolder: string | null;
}

/** Latest loaded state of the app. */
export const status = createStore<Status | null>(null);

/** Loads the state of the app. */
export function loadStatus(): Promise<Status> {
  return invoke<Status>("get_status");
}

/** Loads the state of the app again and returns it. */
export async function refreshStatus(): Promise<Status> {
  const next = await loadStatus();
  status.set(next);
  return next;
}
