import { type AppMessages, appMessages } from "@/lib/app-messages";
import type { ShortcutName } from "@/lib/shortcuts";
import { errorText as commonErrorText } from "@/lib/texts";
import { toAppError } from "~/lib/errors";

/** Names of the keys that only the Mac app has. */
type MacKey = Exclude<ShortcutName, keyof AppMessages["shortcuts"]> | "capture";

/** Texts that only the Mac app has. */
interface MacTexts {
  accountHint: string;
  launch: string;
  launchAtLogin: string;
  changeKeys: string;
  pressKeys: string;
  invalidShortcut: string;
  busyShortcut: string;
  folderPath: string;
  turnedOff: string;
  details: string;
  version: string;
  checkUpdates: string;
  deleteDataTitle: string;
  deleteDataText: string;
  quickNoteHint: string;
  allNotes: string;
  chooseFolder: string;
  continueIn: string;
  draftHint: string;
  draftPlaceholder: string;
  folderGone: string;
  noShortcut: string;
  openAnyway: string;
  quitAnyway: string;
  reveal: string;
  signInCancelled: string;
  signedIn: string;
  signedOut: string;
  signingIn: string;
  syncDone: string;
  updateAnyway: string;
  unsavedTitle: string;
  upload: string;
  uploaded: string;
  uploading: string;
  welcome: string;
  welcomeText: string;
}

/** Common texts that are different in the Mac app. */
type ChangedText =
  | "menu"
  | "onlyHere"
  | "deleteData"
  | "changedElsewhere"
  | "denied"
  | "offline"
  | "syncDeletions"
  | "takeOther";

/** Texts of the Mac app in one language. */
interface MacMessages extends MacTexts, Pick<AppMessages, ChangedText> {
  shortcuts: Record<MacKey | "openFolder" | "sync", string>;
}

/** Texts of the Mac app in each language. The other texts are common with the browser. */
const MESSAGES: Record<"en" | "be" | "ru", MacMessages> = {
  en: {
    menu: "Show the list",
    accountHint: "You need an account only for the sync.",
    launch: "Launch",
    launchAtLogin: "Launch at login",
    changeKeys: "Change",
    pressKeys: "Press the keys",
    invalidShortcut: "Use a letter or a digit with at least two of ⌃ ⌥ ⇧ ⌘.",
    busyShortcut: "This combination is taken. Try another one.",
    onlyHere: "The data is only on this Mac",
    folderPath: "Folder",
    turnedOff: "Turned off",
    details: "Details",
    version: "Version",
    checkUpdates: "Check for updates",
    deleteData: "Delete app data",
    deleteDataTitle: "Delete the data of Dreva on this Mac?",
    deleteDataText:
      "The settings, the index, the state of the sync and the sign-in will be deleted. Your notes stay in their folder and in the account.",
    quickNoteHint: "{keys} opens a quick note from any app",
    allNotes: "All notes",
    changedElsewhere:
      "Another app changed this file. Your text is not saved yet.",
    chooseFolder: "Choose a folder",
    continueIn: "or continue in {folder}",
    denied:
      "macOS does not allow access to this file. Check System Settings → Privacy & Security → Files and Folders.",
    draftHint: "{keys} opens this window from any app",
    draftPlaceholder: "What is on your mind?",
    folderGone: "The last folder is not available. Choose a folder.",
    noShortcut:
      "Another app uses {keys}, so quick notes will not open with it.",
    offline: "No connection. Your notes on this Mac still work.",
    openAnyway: "Open without saving",
    quitAnyway: "Quit without saving",
    reveal: "Show in Finder",
    signInCancelled: "You are not signed in. Notes work without an account.",
    signedIn: "You are signed in",
    signedOut: "You are signed out",
    signingIn: "Finish the sign-in in the browser",
    syncDone: "The folder and the account are the same.",
    syncDeletions:
      "Many notes have disappeared. Files that would go to the Trash / notes that would be deleted from the account:",
    updateAnyway: "Update without saving",
    takeOther: "Take the file",
    unsavedTitle: "Some text is not saved",
    upload: "Copy to account",
    uploaded: "A copy is in your account on dreva.plotno.by",
    uploading: "Copying…",
    welcome: "Your notes are files",
    welcomeText:
      "Choose any folder with Markdown files or create a new one. The app works in it without the internet or an account.",
    shortcuts: {
      account: "Sign in or out",
      capture: "Quick note from any app",
      openDefaultFolder: "Continue in the offered folder on the first screen",
      openFolder: "Open another folder",
      reveal: "Show in Finder",
      site: "Open dreva.plotno.by",
      sync: "Sync of the folder",
      update: "Check for updates and install them",
      upload: "Copy the note to the account",
    },
  },
  be: {
    menu: "Паказаць спіс",
    accountHint: "Акаўнт патрэбны толькі для сінхранізацыі.",
    launch: "Запуск",
    launchAtLogin: "Запускаць пры ўваходзе ў сістэму",
    changeKeys: "Змяніць",
    pressKeys: "Націсніце клавішы",
    invalidShortcut:
      "Патрэбныя літара або лічба і хаця б дзве клавішы з ⌃ ⌥ ⇧ ⌘.",
    busyShortcut: "Гэта спалучэнне занятае. Паспрабуйце іншае.",
    onlyHere: "Даныя толькі на гэтым Mac",
    folderPath: "Папка",
    turnedOff: "Выключана",
    details: "Падрабязнасці",
    version: "Версія",
    checkUpdates: "Праверыць абнаўленні",
    deleteData: "Выдаліць даныя праграмы",
    deleteDataTitle: "Выдаліць даныя Dreva на гэтым Mac?",
    deleteDataText:
      "Выдаляцца налады, індэкс, стан сінхранізацыі і ўваход. Нататкі застануцца ў сваёй папцы і ў акаўнце.",
    quickNoteHint: "{keys} адкрывае хуткую нататку з любой праграмы",
    allNotes: "Усе нататкі",
    changedElsewhere:
      "Іншая праграма змяніла гэты файл. Ваш тэкст яшчэ не захаваны.",
    chooseFolder: "Выбраць папку",
    continueIn: "або працягнуць у {folder}",
    denied:
      "macOS не дае доступу да гэтага файла. Праверце Сістэмныя налады → Прыватнасць і бяспека → Файлы і папкі.",
    draftHint: "{keys} адкрывае гэта акно з любой праграмы",
    draftPlaceholder: "Пра што думаеце?",
    folderGone: "Апошняя папка недаступная. Выберыце папку.",
    noShortcut:
      "{keys} занята іншай праграмай, хуткая нататка па ёй не адкрыецца.",
    offline: "Няма сувязі. Нататкі на гэтым Mac працуюць і без яе.",
    openAnyway: "Адкрыць без захавання",
    quitAnyway: "Выйсці без захавання",
    reveal: "Паказаць у Finder",
    signInCancelled: "Вы не ўвайшлі. Нататкі працуюць і без акаўнта.",
    signedIn: "Вы ўвайшлі",
    signedOut: "Вы выйшлі",
    signingIn: "Завяршыце ўваход у браўзеры",
    syncDone: "Папка і акаўнт аднолькавыя.",
    syncDeletions:
      "Знікла шмат нататак. Файлаў пойдзе ў сметніцу / нататак будзе выдалена з акаўнта:",
    updateAnyway: "Абнавіць без захавання",
    takeOther: "Узяць тэкст з файла",
    unsavedTitle: "Частка тэксту не захаваная",
    upload: "Копія ў акаўнт",
    uploaded: "Копія ў вашым акаўнце на dreva.plotno.by",
    uploading: "Капіюем…",
    welcome: "Вашы нататкі — гэта файлы",
    welcomeText:
      "Выберыце любую папку з файламі Markdown або стварыце новую. Праграма працуе ў ёй без інтэрнэту і акаўнта.",
    shortcuts: {
      account: "Увайсці або выйсці",
      capture: "Хуткая нататка з любой праграмы",
      openDefaultFolder: "Працягнуць у прапанаванай папцы на першым экране",
      openFolder: "Адкрыць іншую папку",
      reveal: "Паказаць у Finder",
      site: "Адкрыць dreva.plotno.by",
      sync: "Сінхранізацыя папкі",
      update: "Праверыць і ўсталяваць абнаўленні",
      upload: "Скапіяваць нататку ў акаўнт",
    },
  },
  ru: {
    menu: "Показать список",
    accountHint: "Аккаунт нужен только для синхронизации.",
    launch: "Запуск",
    launchAtLogin: "Запускать при входе в систему",
    changeKeys: "Изменить",
    pressKeys: "Нажмите клавиши",
    invalidShortcut: "Нужны буква или цифра и хотя бы две клавиши из ⌃ ⌥ ⇧ ⌘.",
    busyShortcut: "Это сочетание занято. Попробуйте другое.",
    onlyHere: "Данные только на этом Mac",
    folderPath: "Папка",
    turnedOff: "Выключена",
    details: "Подробности",
    version: "Версия",
    checkUpdates: "Проверить обновления",
    deleteData: "Удалить данные приложения",
    deleteDataTitle: "Удалить данные Dreva на этом Mac?",
    deleteDataText:
      "Удалятся настройки, индекс, состояние синхронизации и вход. Заметки останутся в своей папке и в аккаунте.",
    quickNoteHint: "{keys} открывает быструю заметку из любой программы",
    allNotes: "Все заметки",
    changedElsewhere:
      "Другая программа изменила этот файл. Ваш текст ещё не сохранён.",
    chooseFolder: "Выбрать папку",
    continueIn: "или продолжить в {folder}",
    denied:
      "macOS не даёт доступа к этому файлу. Проверьте Системные настройки → Конфиденциальность и безопасность → Файлы и папки.",
    draftHint: "{keys} открывает это окно из любой программы",
    draftPlaceholder: "О чём думаете?",
    folderGone: "Последняя папка недоступна. Выберите папку.",
    noShortcut:
      "{keys} занято другой программой, быстрая заметка по нему не откроется.",
    offline: "Нет связи. Заметки на этом Mac работают и без неё.",
    openAnyway: "Открыть без сохранения",
    quitAnyway: "Выйти без сохранения",
    reveal: "Показать в Finder",
    signInCancelled: "Вы не вошли. Заметки работают и без аккаунта.",
    signedIn: "Вы вошли",
    signedOut: "Вы вышли",
    signingIn: "Завершите вход в браузере",
    syncDone: "Папка и аккаунт одинаковые.",
    syncDeletions:
      "Пропало много заметок. Файлов уйдёт в Корзину / заметок удалится из аккаунта:",
    updateAnyway: "Обновить без сохранения",
    takeOther: "Взять текст из файла",
    unsavedTitle: "Часть текста не сохранена",
    upload: "Копия в аккаунт",
    uploaded: "Копия в вашем аккаунте на dreva.plotno.by",
    uploading: "Копируем…",
    welcome: "Ваши заметки — это файлы",
    welcomeText:
      "Выберите любую папку с файлами Markdown или создайте новую. Приложение работает в ней без интернета и аккаунта.",
    shortcuts: {
      account: "Войти или выйти",
      capture: "Быстрая заметка из любой программы",
      openDefaultFolder: "Продолжить в предложенной папке на первом экране",
      openFolder: "Открыть другую папку",
      reveal: "Показать в Finder",
      site: "Открыть dreva.plotno.by",
      sync: "Синхронизация папки",
      update: "Проверить и установить обновления",
      upload: "Скопировать заметку в аккаунт",
    },
  },
};

/** Codes of the errors that only the Mac app has. */
const ERRORS = ["busyShortcut", "invalidShortcut", "signInCancelled"] as const;

/** Language of the windows. */
export const locale = navigator.language.startsWith("be")
  ? "be"
  : navigator.language.startsWith("ru")
    ? "ru"
    : "en";

/** Texts in the language of the system. */
export const texts = {
  ...appMessages[locale],
  ...MESSAGES[locale],
  shortcuts: {
    ...appMessages[locale].shortcuts,
    ...MESSAGES[locale].shortcuts,
  },
};

/** Returns the text of an error for the user. */
export function errorText(error: unknown): string {
  const code = ERRORS.find((item) => item === error);
  return code ? texts[code] : commonErrorText(texts, toAppError(error));
}

/** Puts a key combination into a text. */
export function withKeys(text: string, keys: string): string {
  return text.replace("{keys}", keys);
}
