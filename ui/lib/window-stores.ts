import { createStore } from "@/lib/store";

/** Window over the notes. */
export type DialogName = "settings" | "sync" | "keys";

/** Open window over the notes. */
export const dialog = createStore<DialogName | null>(null);

/** Full path of the opened folder. */
export const root = createStore<string | null>(null);

/** False until the app has tried to open the folder of the previous launch. */
export const isStarted = createStore(false);

/** True if the list is shown over the open file in a narrow window. */
export const isListOpen = createStore(false);
