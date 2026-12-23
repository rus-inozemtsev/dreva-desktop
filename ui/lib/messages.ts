/** Texts of the window in one language. */
interface Messages {
  placeholder: string;
  save: string;
  hint: string;
  noShortcut: string;
  saving: string;
  saved: string;
  signIn: string;
  signOut: string;
  signingIn: string;
  signedIn: string;
  signedOut: string;
  openNotes: string;
  signInCancelled: string;
  offline: string;
  failed: string;
}

/** Texts of the window in each language. */
const MESSAGES: Record<"en" | "be" | "ru", Messages> = {
  en: {
    placeholder: "What is on your mind?",
    save: "Save ⌘↩",
    hint: "⌃⌥⌘N opens this window from any app",
    noShortcut: "Another app uses ⌃⌥⌘N. Open the window from the Dock.",
    saving: "Saving…",
    saved: "Saved",
    signIn: "Sign in ⇧⌘L",
    signOut: "Sign out ⇧⌘L",
    signingIn: "Finish the sign-in in the browser",
    signedIn: "You are signed in",
    signedOut: "You are signed out",
    openNotes: "All notes ⌘O",
    signInCancelled: "Not signed in. Your text is still here.",
    offline: "No connection. Your text is still here.",
    failed: "Something went wrong. Your text is still here.",
  },
  be: {
    placeholder: "Пра што думаеце?",
    save: "Захаваць ⌘↩",
    hint: "⌃⌥⌘N адкрывае гэта акно з любой праграмы",
    noShortcut: "⌃⌥⌘N занята іншай праграмай. Адкрывайце акно праз Dock.",
    saving: "Захоўваем…",
    saved: "Захавана",
    signIn: "Увайсці ⇧⌘L",
    signOut: "Выйсці ⇧⌘L",
    signingIn: "Завяршыце ўваход у браўзеры",
    signedIn: "Вы ўвайшлі",
    signedOut: "Вы выйшлі",
    openNotes: "Усе нататкі ⌘O",
    signInCancelled: "Уваход не завершаны. Тэкст застаўся тут.",
    offline: "Няма сувязі. Тэкст застаўся тут.",
    failed: "Не атрымалася. Тэкст застаўся тут.",
  },
  ru: {
    placeholder: "О чём думаете?",
    save: "Сохранить ⌘↩",
    hint: "⌃⌥⌘N открывает это окно из любой программы",
    noShortcut: "⌃⌥⌘N занято другой программой. Открывайте окно через Dock.",
    saving: "Сохраняем…",
    saved: "Сохранено",
    signIn: "Войти ⇧⌘L",
    signOut: "Выйти ⇧⌘L",
    signingIn: "Завершите вход в браузере",
    signedIn: "Вы вошли",
    signedOut: "Вы вышли",
    openNotes: "Все заметки ⌘O",
    signInCancelled: "Вход не завершён. Текст остался здесь.",
    offline: "Нет связи. Текст остался здесь.",
    failed: "Не получилось. Текст остался здесь.",
  },
};

/** Language of the window. */
export const locale = navigator.language.startsWith("be")
  ? "be"
  : navigator.language.startsWith("ru")
    ? "ru"
    : "en";

/** Texts in the language of the system. */
export const texts = MESSAGES[locale];
