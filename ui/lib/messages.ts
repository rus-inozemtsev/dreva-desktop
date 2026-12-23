import type { ShortcutName } from "@/lib/shortcuts";

/** Texts of the windows in one language. */
interface Messages {
  allNotes: string;
  backlinks: string;
  cancel: string;
  changedElsewhere: string;
  chooseFolder: string;
  close: string;
  deleteFolder: string;
  deleteNote: string;
  denied: string;
  draftHint: string;
  draftPlaceholder: string;
  edit: string;
  editFolder: string;
  empty: string;
  exists: string;
  failed: string;
  fileGone: string;
  folder: string;
  folderGone: string;
  invalidName: string;
  keepBoth: string;
  keepMine: string;
  keyboard: string;
  leaveLinks: string;
  name: string;
  newFolder: string;
  newNote: string;
  noFolder: string;
  noShortcut: string;
  notFound: string;
  notText: string;
  notes: string;
  nothingFound: string;
  offline: string;
  openAnyway: string;
  parent: string;
  placeholder: string;
  quitAnyway: string;
  read: string;
  remove: string;
  restoreFile: string;
  reveal: string;
  save: string;
  saveFailed: string;
  saved: string;
  saving: string;
  search: string;
  shortcuts: Record<
    ShortcutName | "arrows" | "buttons" | "capture" | "link",
    string
  >;
  signIn: string;
  signInCancelled: string;
  signOut: string;
  signedIn: string;
  signedOut: string;
  signingIn: string;
  sync: string;
  syncOff: string;
  syncOn: string;
  stopSync: string;
  syncing: string;
  synced: string;
  syncWaits: string;
  syncFailed: string;
  syncOffline: string;
  syncNow: string;
  syncAbout: string;
  syncDone: string;
  syncConflicts: string;
  syncSkipped: string;
  syncDeletions: string;
  syncDelete: string;
  syncRestore: string;
  otherAccount: string;
  signedOutSync: string;
  update: string;
  updating: string;
  upToDate: string;
  updateTitle: string;
  updateText: string;
  install: string;
  updateAnyway: string;
  takeOther: string;
  title: string;
  toTrash: string;
  topLevel: string;
  unsaved: string;
  unsavedTitle: string;
  untitled: string;
  updateLinks: string;
  updateLinksText: string;
  updateLinksTitle: string;
  upload: string;
  uploaded: string;
  uploading: string;
  welcome: string;
  welcomeText: string;
}

/** Texts of the windows in each language. */
const MESSAGES: Record<"en" | "be" | "ru", Messages> = {
  en: {
    allNotes: "All notes ⌘O",
    backlinks: "Linked from",
    cancel: "Cancel",
    changedElsewhere:
      "Another app changed this file. Your text is not saved yet.",
    chooseFolder: "Choose a folder",
    close: "Close",
    deleteFolder: "Move the folder with everything in it to the Trash?",
    deleteNote: "Move the note to the Trash?",
    denied:
      "macOS does not allow access to this file. Check System Settings → Privacy & Security → Files and Folders.",
    draftHint: "⌃⌥⌘N opens this window from any app",
    draftPlaceholder: "What is on your mind?",
    edit: "Edit",
    editFolder: "Edit folder",
    empty: "Create a note or choose one from the list.",
    exists: "This name is already taken.",
    failed: "Something went wrong. Please try again.",
    fileGone: "The file was moved or deleted. Its text is still here.",
    folder: "Folder",
    folderGone: "The last folder is not available. Choose a folder.",
    invalidName: "A name cannot start with a dot or contain [ ] | # ^ / \\ :",
    keepBoth: "Keep both",
    keepMine: "Keep my text",
    keyboard: "Shortcuts",
    leaveLinks: "Leave as is",
    name: "Name",
    newFolder: "New folder",
    newNote: "New note",
    noFolder: "No folder",
    noShortcut: "Another app uses ⌃⌥⌘N, so quick notes will not open with it.",
    notFound: "This file no longer exists.",
    notText: "This file is not a UTF-8 text or is too large.",
    notes: "Notes",
    nothingFound: "Nothing found.",
    offline: "No connection. Your notes on this Mac still work.",
    openAnyway: "Open without saving",
    parent: "Inside folder",
    placeholder: "Write in Markdown. Link to a note: [[title]]",
    quitAnyway: "Quit without saving",
    read: "Read",
    remove: "Delete",
    restoreFile: "Create the file again",
    reveal: "Show in Finder",
    save: "Save",
    saveFailed: "Not saved, trying again",
    saved: "Saved",
    saving: "Saving…",
    search: "Search",
    shortcuts: {
      account: "Sign in or out",
      arrows: "Move through the list, open and close folders",
      buttons: "Go to the next button",
      capture: "Quick note from any app",
      editFolder: "Edit the selected folder",
      help: "This list",
      link: "Link to a note with suggestions",
      move: "Move to a folder",
      newFolder: "New folder",
      newNote: "New note",
      openFolder: "Open another folder",
      remove: "Delete the note",
      removeFolder: "Delete the selected folder",
      rename: "Rename the note",
      reveal: "Show in Finder",
      search: "Search",
      update: "Check for updates and install them",
      sync: "Sync of the folder",
      toggleEditing: "Edit or read",
      upload: "Copy the note to the account",
    },
    signIn: "Sign in",
    signInCancelled: "You are not signed in. Notes work without an account.",
    signOut: "Sign out",
    signedIn: "You are signed in",
    signedOut: "You are signed out",
    signingIn: "Finish the sign-in in the browser",
    sync: "Sync",
    syncOff: "Sync is off",
    syncOn: "Turn on sync",
    stopSync: "Turn off sync",
    syncing: "Syncing…",
    synced: "Synced",
    syncWaits: "Sync needs you",
    syncFailed: "Sync failed",
    syncOffline: "Offline",
    syncNow: "Sync now",
    syncAbout:
      "Notes in this folder and in your account will be joined and stay the same on all your devices. Nothing is deleted at the start. Pictures and other files are not synced yet. The notes are stored on our server without end-to-end encryption.",
    syncDone: "The folder and the account are the same.",
    syncConflicts:
      "Changed in two places. Your text is in these notes, the text from the server is in the originals:",
    syncSkipped:
      "Not synced: the file is not a text, is too large or has a name that the server does not accept:",
    syncDeletions:
      "Many notes have disappeared. Files that would go to the Trash / notes that would be deleted from the account:",
    syncDelete: "Delete them everywhere",
    syncRestore: "Bring them back",
    otherAccount:
      "This folder was synced with another account. Turn sync off and on again to use the current one.",
    signedOutSync: "Sign in to continue the sync.",
    update: "Update to",
    updating: "Installing the update. The app will restart…",
    upToDate: "This is the latest version.",
    updateTitle: "A new version is ready",
    updateText: "The app will save your notes, install the update and restart.",
    install: "Install",
    updateAnyway: "Update without saving",
    takeOther: "Take the file",
    title: "Note title",
    toTrash: "Move to Trash",
    topLevel: "At the top level",
    unsaved: "First decide what to do with the unsaved text of the note.",
    unsavedTitle: "Some text is not saved",
    untitled: "Untitled",
    updateLinks: "Update links",
    updateLinksText: "Notes with links to update:",
    updateLinksTitle: "Update links in other notes?",
    upload: "Copy to account",
    uploaded: "A copy is in your account on dreva.plotno.by",
    uploading: "Copying…",
    welcome: "Your notes are files",
    welcomeText:
      "Choose any folder with Markdown files or create a new one. The app works in it without the internet or an account.",
  },
  be: {
    allNotes: "Усе нататкі ⌘O",
    backlinks: "Спасылаюцца сюды",
    cancel: "Скасаваць",
    changedElsewhere:
      "Іншая праграма змяніла гэты файл. Ваш тэкст яшчэ не захаваны.",
    chooseFolder: "Выбраць папку",
    close: "Закрыць",
    deleteFolder: "Перанесці папку з усім змесцівам у сметніцу?",
    deleteNote: "Перанесці нататку ў сметніцу?",
    denied:
      "macOS не дае доступу да гэтага файла. Праверце Сістэмныя налады → Прыватнасць і бяспека → Файлы і папкі.",
    draftHint: "⌃⌥⌘N адкрывае гэта акно з любой праграмы",
    draftPlaceholder: "Пра што думаеце?",
    edit: "Правіць",
    editFolder: "Змяніць папку",
    empty: "Стварыце нататку або выберыце яе ў спісе.",
    exists: "Такая назва ўжо занятая.",
    failed: "Не атрымалася. Паспрабуйце яшчэ раз.",
    fileGone: "Файл перанеслі або выдалілі. Яго тэкст застаўся тут.",
    folder: "Папка",
    folderGone: "Апошняя папка недаступная. Выберыце папку.",
    invalidName:
      "Назва не можа пачынацца з кропкі і мець знакі [ ] | # ^ / \\ :",
    keepBoth: "Пакінуць абодва",
    keepMine: "Пакінуць мой тэкст",
    keyboard: "Клавішы",
    leaveLinks: "Пакінуць як ёсць",
    name: "Назва",
    newFolder: "Новая папка",
    newNote: "Новая нататка",
    noFolder: "Без папкі",
    noShortcut:
      "⌃⌥⌘N занята іншай праграмай, хуткая нататка па ёй не адкрыецца.",
    notFound: "Гэтага файла больш няма.",
    notText: "Гэты файл не тэкст у UTF-8 або занадта вялікі.",
    notes: "Нататкі",
    nothingFound: "Нічога не знайшлося.",
    offline: "Няма сувязі. Нататкі на гэтым Mac працуюць і без яе.",
    openAnyway: "Адкрыць без захавання",
    parent: "Унутры папкі",
    placeholder: "Пішыце ў Markdown. Спасылка на нататку: [[назва]]",
    quitAnyway: "Выйсці без захавання",
    read: "Чытаць",
    remove: "Выдаліць",
    restoreFile: "Стварыць файл зноў",
    reveal: "Паказаць у Finder",
    save: "Захаваць",
    saveFailed: "Не захавана, спрабуем яшчэ раз",
    saved: "Захавана",
    saving: "Захоўваем…",
    search: "Пошук",
    shortcuts: {
      account: "Увайсці або выйсці",
      arrows: "Рухацца па спісе, адкрываць і закрываць папкі",
      buttons: "Да наступнай кнопкі",
      capture: "Хуткая нататка з любой праграмы",
      editFolder: "Змяніць выбраную папку",
      help: "Гэты спіс",
      link: "Спасылка на нататку з падказкамі",
      move: "Перанесці ў папку",
      newFolder: "Новая папка",
      newNote: "Новая нататка",
      openFolder: "Адкрыць іншую папку",
      remove: "Выдаліць нататку",
      removeFolder: "Выдаліць выбраную папку",
      rename: "Змяніць назву",
      reveal: "Паказаць у Finder",
      search: "Пошук",
      update: "Праверыць і ўсталяваць абнаўленні",
      sync: "Сінк папкі",
      toggleEditing: "Правіць або чытаць",
      upload: "Скапіяваць нататку ў акаўнт",
    },
    signIn: "Увайсці",
    signInCancelled: "Вы не ўвайшлі. Нататкі працуюць і без акаўнта.",
    signOut: "Выйсці",
    signedIn: "Вы ўвайшлі",
    signedOut: "Вы выйшлі",
    signingIn: "Завяршыце ўваход у браўзеры",
    sync: "Сінк",
    syncOff: "Сінк выключаны",
    syncOn: "Уключыць сінк",
    stopSync: "Выключыць сінк",
    syncing: "Сінхранізуем…",
    synced: "Сінхранізавана",
    syncWaits: "Сінк чакае вас",
    syncFailed: "Сінк не атрымаўся",
    syncOffline: "Без сувязі",
    syncNow: "Сінхранізаваць",
    syncAbout:
      "Нататкі з гэтай папкі і з акаўнта аб’яднаюцца і будуць аднолькавыя на ўсіх вашых прыладах. На пачатку нічога не выдаляецца. Малюнкі і іншыя файлы пакуль не сінхранізуюцца. Нататкі ляжаць на нашым серверы без скразнога шыфравання.",
    syncDone: "Папка і акаўнт аднолькавыя.",
    syncConflicts:
      "Змененыя ў двух месцах. Ваш тэкст у гэтых нататках, тэкст з сервера ў арыгіналах:",
    syncSkipped:
      "Не сінхранізаваныя: файл не тэкст, занадта вялікі або мае назву, якую сервер не прымае:",
    syncDeletions:
      "Знікла шмат нататак. Файлаў пойдзе ў сметніцу / нататак будзе выдалена з акаўнта:",
    syncDelete: "Выдаліць усюды",
    syncRestore: "Вярнуць",
    otherAccount:
      "Гэтую папку сінхранізавалі з іншым акаўнтам. Выключыце сінк і ўключыце зноў, каб узяць цяперашні.",
    signedOutSync: "Увайдзіце, каб працягнуць сінк.",
    update: "Абнавіць да",
    updating: "Усталёўваем абнаўленне. Праграма перазапусціцца…",
    upToDate: "Гэта апошняя версія.",
    updateTitle: "Ёсць новая версія",
    updateText:
      "Праграма захавае нататкі, усталюе абнаўленне і перазапусціцца.",
    install: "Усталяваць",
    updateAnyway: "Абнавіць без захавання",
    takeOther: "Узяць тэкст з файла",
    title: "Назва нататкі",
    toTrash: "У сметніцу",
    topLevel: "На верхнім узроўні",
    unsaved: "Спачатку вырашыце, што рабіць з незахаваным тэкстам нататкі.",
    unsavedTitle: "Частка тэксту не захаваная",
    untitled: "Без назвы",
    updateLinks: "Абнавіць спасылкі",
    updateLinksText: "Нататак са спасылкамі:",
    updateLinksTitle: "Абнавіць спасылкі ў іншых нататках?",
    upload: "Копія ў акаўнт",
    uploaded: "Копія ў вашым акаўнце на dreva.plotno.by",
    uploading: "Капіюем…",
    welcome: "Вашы нататкі — гэта файлы",
    welcomeText:
      "Выберыце любую папку з файламі Markdown або стварыце новую. Праграма працуе ў ёй без інтэрнэту і акаўнта.",
  },
  ru: {
    allNotes: "Все заметки ⌘O",
    backlinks: "Ссылаются сюда",
    cancel: "Отмена",
    changedElsewhere:
      "Другая программа изменила этот файл. Ваш текст ещё не сохранён.",
    chooseFolder: "Выбрать папку",
    close: "Закрыть",
    deleteFolder: "Переместить папку со всем содержимым в Корзину?",
    deleteNote: "Переместить заметку в Корзину?",
    denied:
      "macOS не даёт доступа к этому файлу. Проверьте Системные настройки → Конфиденциальность и безопасность → Файлы и папки.",
    draftHint: "⌃⌥⌘N открывает это окно из любой программы",
    draftPlaceholder: "О чём думаете?",
    edit: "Править",
    editFolder: "Изменить папку",
    empty: "Создайте заметку или выберите её в списке.",
    exists: "Такое название уже занято.",
    failed: "Не получилось. Попробуйте ещё раз.",
    fileGone: "Файл переместили или удалили. Его текст остался здесь.",
    folder: "Папка",
    folderGone: "Последняя папка недоступна. Выберите папку.",
    invalidName:
      "Название не может начинаться с точки и содержать знаки [ ] | # ^ / \\ :",
    keepBoth: "Оставить оба",
    keepMine: "Оставить мой текст",
    keyboard: "Клавиши",
    leaveLinks: "Оставить как есть",
    name: "Название",
    newFolder: "Новая папка",
    newNote: "Новая заметка",
    noFolder: "Без папки",
    noShortcut:
      "⌃⌥⌘N занято другой программой, быстрая заметка по нему не откроется.",
    notFound: "Этого файла больше нет.",
    notText: "Этот файл не текст в UTF-8 или слишком большой.",
    notes: "Заметки",
    nothingFound: "Ничего не нашлось.",
    offline: "Нет связи. Заметки на этом Mac работают и без неё.",
    openAnyway: "Открыть без сохранения",
    parent: "Внутри папки",
    placeholder: "Пишите в Markdown. Ссылка на заметку: [[название]]",
    quitAnyway: "Выйти без сохранения",
    read: "Читать",
    remove: "Удалить",
    restoreFile: "Создать файл снова",
    reveal: "Показать в Finder",
    save: "Сохранить",
    saveFailed: "Не сохранено, пробуем ещё раз",
    saved: "Сохранено",
    saving: "Сохраняем…",
    search: "Поиск",
    shortcuts: {
      account: "Войти или выйти",
      arrows: "Двигаться по списку, открывать и закрывать папки",
      buttons: "К следующей кнопке",
      capture: "Быстрая заметка из любой программы",
      editFolder: "Изменить выбранную папку",
      help: "Этот список",
      link: "Ссылка на заметку с подсказками",
      move: "Перенести в папку",
      newFolder: "Новая папка",
      newNote: "Новая заметка",
      openFolder: "Открыть другую папку",
      remove: "Удалить заметку",
      removeFolder: "Удалить выбранную папку",
      rename: "Изменить название",
      reveal: "Показать в Finder",
      search: "Поиск",
      update: "Проверить и установить обновления",
      sync: "Синк папки",
      toggleEditing: "Править или читать",
      upload: "Скопировать заметку в аккаунт",
    },
    signIn: "Войти",
    signInCancelled: "Вы не вошли. Заметки работают и без аккаунта.",
    signOut: "Выйти",
    signedIn: "Вы вошли",
    signedOut: "Вы вышли",
    signingIn: "Завершите вход в браузере",
    sync: "Синк",
    syncOff: "Синк выключен",
    syncOn: "Включить синк",
    stopSync: "Выключить синк",
    syncing: "Синхронизируем…",
    synced: "Синхронизировано",
    syncWaits: "Синк ждёт вас",
    syncFailed: "Синк не удался",
    syncOffline: "Нет связи",
    syncNow: "Синхронизировать",
    syncAbout:
      "Заметки из этой папки и из аккаунта объединятся и будут одинаковыми на всех ваших устройствах. В начале ничего не удаляется. Картинки и другие файлы пока не синхронизируются. Заметки лежат на нашем сервере без сквозного шифрования.",
    syncDone: "Папка и аккаунт одинаковые.",
    syncConflicts:
      "Изменены в двух местах. Ваш текст в этих заметках, текст с сервера в оригиналах:",
    syncSkipped:
      "Не синхронизированы: файл не текст, слишком большой или с названием, которое сервер не принимает:",
    syncDeletions:
      "Пропало много заметок. Файлов уйдёт в Корзину / заметок удалится из аккаунта:",
    syncDelete: "Удалить везде",
    syncRestore: "Вернуть",
    otherAccount:
      "Эту папку синхронизировали с другим аккаунтом. Выключите синк и включите снова, чтобы взять текущий.",
    signedOutSync: "Войдите, чтобы продолжить синк.",
    update: "Обновить до",
    updating: "Устанавливаем обновление. Приложение перезапустится…",
    upToDate: "Это последняя версия.",
    updateTitle: "Есть новая версия",
    updateText:
      "Приложение сохранит заметки, установит обновление и перезапустится.",
    install: "Установить",
    updateAnyway: "Обновить без сохранения",
    takeOther: "Взять текст из файла",
    title: "Название заметки",
    toTrash: "В Корзину",
    topLevel: "На верхнем уровне",
    unsaved: "Сначала решите, что делать с несохранённым текстом заметки.",
    unsavedTitle: "Часть текста не сохранена",
    untitled: "Без названия",
    updateLinks: "Обновить ссылки",
    updateLinksText: "Заметок со ссылками:",
    updateLinksTitle: "Обновить ссылки в других заметках?",
    upload: "Копия в аккаунт",
    uploaded: "Копия в вашем аккаунте на dreva.plotno.by",
    uploading: "Копируем…",
    welcome: "Ваши заметки — это файлы",
    welcomeText:
      "Выберите любую папку с файлами Markdown или создайте новую. Приложение работает в ней без интернета и аккаунта.",
  },
};

/** Codes of the errors that have their own text. */
const ERRORS = [
  "denied",
  "exists",
  "invalidName",
  "notFound",
  "notText",
  "offline",
  "otherAccount",
  "signInCancelled",
  "unsaved",
] as const;

/** Language of the windows. */
export const locale = navigator.language.startsWith("be")
  ? "be"
  : navigator.language.startsWith("ru")
    ? "ru"
    : "en";

/** Texts in the language of the system. */
export const texts = MESSAGES[locale];

/** Returns the text of an error for the user. */
export function errorText(error: unknown): string {
  const code = ERRORS.find((item) => item === error);
  return code ? texts[code] : texts.failed;
}
