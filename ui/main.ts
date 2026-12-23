/**
 * @see https://v2.tauri.app/develop/calling-rust/
 * @see https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage
 */
import { invoke } from "@tauri-apps/api/core";
import { locale, texts } from "./messages";

/** Key under which the unsaved text is stored. */
const DRAFT_KEY = "draft";

/** Time during which the result is visible before the window hides, in milliseconds. */
const HIDE_DELAY = 600;

/** Returns an element of the window by its identifier. */
function find<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

const form = find<HTMLFormElement>("form");
const content = find<HTMLTextAreaElement>("content");
const message = find<HTMLParagraphElement>("message");
const saveButton = find<HTMLButtonElement>("save");
const accountButton = find<HTMLButtonElement>("account");
const openButton = find<HTMLButtonElement>("open");

/** Number of the latest action. Results of the previous ones are not shown. */
let latest = 0;

let isSignedIn = false;
let isSaving = false;

/** Shows a message in the footer. */
function show(text: string, isError = false): void {
  message.textContent = text;
  message.classList.toggle("error", isError);
}

/** Updates the buttons. */
function refresh(): void {
  saveButton.disabled = isSaving || content.value.trim() === "";
  accountButton.textContent = isSignedIn ? texts.signOut : texts.signIn;
}

/**
 * Runs an action and shows its error.
 *
 * - replaces the previous action
 * - gives the action a function that shows a message while the action is the latest one
 */
async function run(
  action: (report: (text: string) => void) => Promise<void>,
): Promise<void> {
  latest += 1;
  const number = latest;
  const report = (text: string, isError = false) => {
    if (number === latest) {
      show(text, isError);
    }
  };
  try {
    await action(report);
  } catch (error) {
    const isKnown = error === "signInCancelled" || error === "offline";
    report(isKnown ? texts[error] : texts.failed, true);
  }
  refresh();
}

/** Signs the user in through the browser. */
async function signIn(report: (text: string) => void): Promise<void> {
  isSignedIn = false;
  refresh();
  report(texts.signingIn);
  await invoke("sign_in");
  isSignedIn = true;
  refresh();
}

/**
 * Sends the text to the service.
 *
 * - locks the button and the text during the request
 */
async function send(text: string): Promise<void> {
  isSaving = true;
  content.readOnly = true;
  refresh();
  try {
    await invoke("create_note", { content: text });
    content.value = "";
    localStorage.removeItem(DRAFT_KEY);
  } finally {
    isSaving = false;
    content.readOnly = false;
    refresh();
  }
}

/**
 * Saves the text as a note.
 *
 * - signs the user in if the service asks for it
 * - clears the text and hides the window after a success
 */
function save(): Promise<void> {
  return run(async (report) => {
    report(texts.saving);
    try {
      await send(content.value);
    } catch (error) {
      if (error !== "signedOut") {
        throw error;
      }
      await signIn(report);
      report(texts.saving);
      await send(content.value);
    }
    isSignedIn = true;
    report(texts.saved);
    const saved = latest;
    setTimeout(() => {
      if (latest === saved && content.value === "") {
        show(texts.hint);
        void invoke("hide");
      }
    }, HIDE_DELAY);
  });
}

document.documentElement.lang = locale;
content.placeholder = texts.placeholder;
content.value = localStorage.getItem(DRAFT_KEY) ?? "";
saveButton.textContent = texts.save;
openButton.textContent = texts.openNotes;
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
  } else if (event.code === "KeyL" && event.metaKey && event.shiftKey) {
    event.preventDefault();
    accountButton.click();
  } else if (event.key === "Escape" && !event.isComposing) {
    void invoke("hide");
  }
});

window.addEventListener("focus", () => content.focus());

openButton.addEventListener("click", () => {
  void run(() => invoke("open_notes"));
});

accountButton.addEventListener("click", () => {
  void run(async (report) => {
    if (isSignedIn) {
      isSignedIn = false;
      await invoke("sign_out");
      report(texts.signedOut);
    } else {
      await signIn(report);
      report(texts.signedIn);
    }
  });
});

void run(async (report) => {
  const status = await invoke<{ isSignedIn: boolean; hasShortcut: boolean }>(
    "get_status",
  );
  isSignedIn = status.isSignedIn;
  report(status.hasShortcut ? texts.hint : texts.noShortcut);
});
