/**
 * @see https://v2.tauri.app/develop/calling-rust/
 * @see https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage
 */
import { invoke } from "@tauri-apps/api/core";
import { errorText, locale, texts, withKeys } from "~/lib/messages";
import { deriveTitle } from "@/lib/paths";
import { loadStatus } from "~/lib/status";
import { markInactiveWindow } from "~/lib/window-state";
import { watchWindowTheme } from "~/lib/window-theme";

/** Key under which the unsaved text is stored. */
const DRAFT_KEY = "draft";

/** Time during which the result is visible before the window hides, in milliseconds. */
const HIDE_DELAY = 500;

/** Returns an element of the window by its identifier. */
function find<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

const form = find<HTMLFormElement>("form");
const content = find<HTMLTextAreaElement>("content");
const message = find<HTMLParagraphElement>("message");
const saveButton = find<HTMLButtonElement>("save");
const openButton = find<HTMLButtonElement>("open");

let isSaving = false;

/** Text about the key combination that opens the window. */
let hint = "";

/** Shows a message in the footer. */
function show(text: string, isError = false): void {
  message.textContent = text;
  message.classList.toggle("error", isError);
}

/** Shows the key combination that opens the window. */
async function loadHint(): Promise<void> {
  const { shortcut, hasShortcut } = await loadStatus();
  hint = hasShortcut ? withKeys(texts.draftHint, shortcut) : "";
  show(hint);
}

/** Updates the button and locks the text during a save. */
function refresh(): void {
  content.readOnly = isSaving;
  saveButton.disabled = isSaving || content.value.trim() === "";
}

/**
 * Saves the text as a file in the opened folder.
 *
 * - takes the name of the file from the first line
 * - clears the text and hides the window after a success
 * - keeps the text after an error
 */
async function save(): Promise<void> {
  isSaving = true;
  refresh();
  const note = deriveTitle(content.value) ?? {
    title: texts.untitled,
    content: content.value,
  };
  try {
    await invoke("create_note", { folder: "", ...note });
    content.value = "";
    localStorage.removeItem(DRAFT_KEY);
    show(texts.saved);
    setTimeout(() => {
      show(hint);
      if (content.value === "") {
        void invoke("hide");
      }
    }, HIDE_DELAY);
  } catch (error) {
    show(errorText(error), true);
  }
  isSaving = false;
  refresh();
}

document.documentElement.lang = locale;
content.placeholder = texts.draftPlaceholder;
content.value = localStorage.getItem(DRAFT_KEY) ?? "";
find("save-label").textContent = texts.save;
find("open-label").textContent = texts.allNotes;
markInactiveWindow();
void watchWindowTheme();
void loadHint();
refresh();

content.addEventListener("input", () => {
  localStorage.setItem(DRAFT_KEY, content.value);
  refresh();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!saveButton.disabled) {
    void save();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && event.metaKey) {
    event.preventDefault();
    form.requestSubmit();
  } else if (event.code === "KeyO" && event.metaKey && !event.shiftKey) {
    event.preventDefault();
    openButton.click();
  } else if (event.key === "Escape" && !event.isComposing) {
    void invoke("hide");
  }
});

window.addEventListener("focus", () => {
  content.focus();
  void loadHint();
});

openButton.addEventListener("click", () => void invoke("show_notes"));
