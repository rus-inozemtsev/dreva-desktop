/**
 * @see https://react.dev/reference/react/useSyncExternalStore
 */
import { useSyncExternalStore } from "react";
import { isInside } from "@/lib/paths";

/** Time during which a deletion can be undone, in milliseconds. */
const UNDO_TIME = 10_000;

/** Deletion that the user can undo. */
interface Removal {
  /** Path of the deleted item. */
  path: string;
  /** Deletes the item. */
  onCommit: () => Promise<void>;
  /** Runs after the user returns the item. */
  onUndo: () => void;
}

/** Data about the deletions for the window. */
interface RemovalSnapshot {
  /** Paths of the items that are hidden until their deletion ends. */
  hidden: string[];
  canUndo: boolean;
}

/** Deletion that waits for the end of the time. */
let removal: Removal | null = null;

/** Timer of the waiting deletion. */
let timer: ReturnType<typeof setTimeout> | undefined;

/** Current data for the window. */
let snapshot: RemovalSnapshot = { hidden: [], canUndo: false };

/** Listeners of changes. */
const listeners = new Set<() => void>();

/** Replaces the hidden paths and notifies the listeners. */
function update(hidden: string[]): void {
  snapshot = { hidden, canUndo: removal !== null };
  for (const listener of listeners) {
    listener();
  }
}

/** Returns true if an item is hidden or lies inside a hidden one. */
export function isRemoved(path: string): boolean {
  return snapshot.hidden.some((item) => isInside(path, item));
}

/** Shows an item again. */
function show(path: string): void {
  update(snapshot.hidden.filter((item) => item !== path));
}

/** Deletes the item that waits for the end of the time. */
export async function finishRemoval(): Promise<void> {
  const current = removal;
  if (!current) {
    return;
  }
  clearTimeout(timer);
  removal = null;
  update(snapshot.hidden);
  await current.onCommit();
  show(current.path);
}

/**
 * Hides an item and deletes it later, so that the user can undo it.
 *
 * - deletes the item that waited before
 * - hides the new item and starts its time
 */
export function startRemoval(next: Removal): void {
  void finishRemoval();
  removal = next;
  timer = setTimeout(() => void finishRemoval(), UNDO_TIME);
  update([...snapshot.hidden, next.path]);
}

/** Returns the hidden item. The result is false if there is no such item. */
export function undoRemoval(): boolean {
  const current = removal;
  if (!current) {
    return false;
  }
  clearTimeout(timer);
  removal = null;
  show(current.path);
  current.onUndo();
  return true;
}

/** Adds a listener of changes and returns a function that removes it. */
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Returns the hidden paths and whether a deletion can be undone. */
export function useRemoval(): RemovalSnapshot {
  return useSyncExternalStore(subscribe, () => snapshot);
}
