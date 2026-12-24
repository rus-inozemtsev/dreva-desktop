import type { Relation } from "@/lib/conditions";
import type { ShortcutName } from "@/lib/shortcuts";

/** Texts of the windows in one language. */
interface Messages {
  create: string;
  deleted: string;
  undo: string;
  menu: string;
  settings: string;
  account: string;
  accountHint: string;
  launchAtLogin: string;
  changeKeys: string;
  pressKeys: string;
  invalidShortcut: string;
  busyShortcut: string;
  syncTitle: string;
  onlyHere: string;
  folderPath: string;
  server: string;
  lastSync: string;
  notYet: string;
  turnedOff: string;
  retry: string;
  details: string;
  version: string;
  docs: string;
  newVersion: string;
  checkUpdates: string;
  deleteData: string;
  deleteDataTitle: string;
  deleteDataText: string;
  quickNoteHint: string;
  allNotes: string;
  backlinks: string;
  cancel: string;
  changedElsewhere: string;
  chooseFolder: string;
  continueIn: string;
  close: string;
  deleteFolder: string;
  denied: string;
  draftHint: string;
  draftPlaceholder: string;
  edit: string;
  editFolder: string;
  empty: string;
  emptyTitle: string;
  removeFolder: string;
  otherFolder: string;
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
    | ShortcutName
    | "arrows"
    | "buttons"
    | "capture"
    | "close"
    | "submit"
    | "cells"
    | "link"
    | "moveColumn",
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
  newTable: string;
  tableTitle: string;
  tableView: string;
  filters: string;
  allOf: string;
  anyOf: string;
  noneOf: string;
  addFilter: string;
  removeFilter: string;
  columns: string;
  property: string;
  relation: string;
  value: string;
  yes: string;
  no: string;
  shown: string;
  moreRows: string;
  indexing: string;
  noRows: string;
  invalidTable: string;
  invalidProperties: string;
  noteBusy: string;
  unsupported: string;
  noFormulas: string;
  noGroups: string;
  everyView: string;
  moveLeft: string;
  moveRight: string;
  tableChanged: string;
  relations: Record<Relation, string>;
  fileProperties: Record<string, string>;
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
    create: "Create",
    deleted: "Deleted",
    undo: "Undo",
    menu: "Show the list",
    settings: "Settings",
    account: "Account",
    accountHint: "You need an account only for the sync.",
    launchAtLogin: "Launch at login",
    changeKeys: "Change",
    pressKeys: "Press the keys",
    invalidShortcut: "Use a letter or a digit with at least two of ⌃ ⌥ ⇧ ⌘.",
    busyShortcut: "This combination is taken. Try another one.",
    syncTitle: "Sync",
    onlyHere: "The data is only on this Mac",
    folderPath: "Folder",
    server: "Server",
    lastSync: "Last sync",
    notYet: "Not yet",
    turnedOff: "Turned off",
    retry: "Try again",
    details: "Details",
    version: "Version",
    docs: "Docs",
    newVersion: "Version available:",
    checkUpdates: "Check for updates",
    deleteData: "Delete app data",
    deleteDataTitle: "Delete the data of Dreva on this Mac?",
    deleteDataText:
      "The settings, the index, the state of the sync and the sign-in will be deleted. Your notes stay in their folder and in the account.",
    quickNoteHint: "{keys} opens a quick note from any app",
    allNotes: "All notes ⌘O",
    backlinks: "Linked from",
    cancel: "Cancel",
    changedElsewhere:
      "Another app changed this file. Your text is not saved yet.",
    chooseFolder: "Choose a folder",
    continueIn: "or continue in {folder}",
    close: "Close",
    deleteFolder: "Delete the folder with everything in it?",
    denied:
      "macOS does not allow access to this file. Check System Settings → Privacy & Security → Files and Folders.",
    draftHint: "{keys} opens this window from any app",
    draftPlaceholder: "What is on your mind?",
    edit: "Edit",
    editFolder: "Edit folder",
    emptyTitle: "Your notes will be here",
    removeFolder: "Delete folder",
    otherFolder: "Open another folder",
    empty: "Choose a note in the list or create a new one",
    exists: "This name is already taken.",
    failed: "Something went wrong. Please try again.",
    fileGone: "The file was moved or deleted. Its text is still here.",
    folder: "Folder",
    folderGone: "The last folder is not available. Choose a folder.",
    invalidName: "A name cannot start with a dot or contain [ ] | # ^ / \\ :",
    keepBoth: "Keep both",
    keepMine: "Keep my text",
    keyboard: "Keys",
    leaveLinks: "Leave as is",
    name: "Name",
    newFolder: "New folder",
    newNote: "New note",
    noFolder: "No folder",
    noShortcut:
      "Another app uses {keys}, so quick notes will not open with it.",
    notFound: "This file no longer exists.",
    notText: "This file is not a UTF-8 text or is too large.",
    notes: "Notes",
    nothingFound: "Nothing found",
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
    saving: "Saving",
    search: "Search",
    shortcuts: {
      removeSelected: "Delete the selected note or folder",
      undo: "Undo the deletion",
      settings: "Settings",
      site: "Open dreva.plotno.by",
      submit: "Save a form",
      close: "Close, clear the search",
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
      openDefaultFolder: "Continue in the offered folder on the first screen",
      remove: "Delete the open note",
      removeFolder: "Delete the selected folder",
      rename: "Rename the note",
      reveal: "Show in Finder",
      search: "Search",
      update: "Check for updates and install them",
      newTable: "Create a table",
      filters: "Conditions of the table",
      columns: "Columns of the table",
      moveColumn: "Move the column in its header",
      cells: "Change a cell or open a note in a table",
      sync: "Sync of the folder",
      toggleEditing: "Edit or read, edit the selected folder",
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
    syncFailed: "Could not sync",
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
    update: "Update",
    updating: "Installing the update. The app will restart…",
    upToDate: "This is the latest version.",
    updateTitle: "A new version is ready",
    updateText: "The app will save your notes, install the update and restart.",
    install: "Install",
    updateAnyway: "Update without saving",
    newTable: "New table",
    tableTitle: "Table",
    tableView: "View",
    filters: "Filters",
    allOf: "All conditions",
    anyOf: "Any condition",
    noneOf: "No condition",
    addFilter: "Add a condition",
    removeFilter: "Remove the condition",
    columns: "Columns",
    property: "Property",
    relation: "Relation",
    value: "Value",
    yes: "Yes",
    no: "No",
    shown: "Shown",
    moreRows: "Show more",
    indexing: "Reading the properties of the notes…",
    noRows: "No note satisfies the filters.",
    invalidTable: "This file is not a valid table. It stays as it is.",
    invalidProperties:
      "The properties of this note are not valid YAML. Correct them in the note first.",
    noteBusy: "The note has changes that are not saved. Open it first.",
    unsupported:
      "The app cannot calculate this condition yet, so the table is empty:",
    noFormulas:
      "Columns with formulas stay empty: the app does not calculate them yet.",
    noGroups: "The groups of this view are shown as an order.",
    everyView: "For every view:",
    moveLeft: "Move left",
    moveRight: "Move right",
    tableChanged:
      "Another app has changed the file. The table shows the new version, repeat your change.",
    relations: {
      equal: "is",
      notEqual: "is not",
      greater: "more than",
      greaterOrEqual: "at least",
      less: "less than",
      lessOrEqual: "at most",
      contains: "contains",
      notContains: "does not contain",
      isEmpty: "is empty",
      isFilled: "is filled",
    },
    fileProperties: {
      basename: "Name",
      name: "File name",
      path: "Path",
      folder: "Folder",
      ext: "Extension",
      size: "Size",
      ctime: "Created",
      mtime: "Changed",
      tags: "Tags",
    },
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
    create: "Стварыць",
    deleted: "Выдалена",
    undo: "Вярнуць",
    menu: "Паказаць спіс",
    settings: "Налады",
    account: "Акаўнт",
    accountHint: "Акаўнт патрэбны толькі для сінхранізацыі.",
    launchAtLogin: "Запускаць пры ўваходзе ў сістэму",
    changeKeys: "Змяніць",
    pressKeys: "Націсніце клавішы",
    invalidShortcut:
      "Патрэбныя літара або лічба і хаця б дзве клавішы з ⌃ ⌥ ⇧ ⌘.",
    busyShortcut: "Гэта спалучэнне занятае. Паспрабуйце іншае.",
    syncTitle: "Сінхранізацыя",
    onlyHere: "Даныя толькі на гэтым Mac",
    folderPath: "Папка",
    server: "Сервер",
    lastSync: "Апошняя сінхранізацыя",
    notYet: "Яшчэ не было",
    turnedOff: "Выключана",
    retry: "Паспрабаваць яшчэ раз",
    details: "Падрабязнасці",
    version: "Версія",
    docs: "Дакументацыя",
    newVersion: "Даступная версія",
    checkUpdates: "Праверыць абнаўленні",
    deleteData: "Выдаліць даныя праграмы",
    deleteDataTitle: "Выдаліць даныя Dreva на гэтым Mac?",
    deleteDataText:
      "Выдаляцца налады, індэкс, стан сінхранізацыі і ўваход. Нататкі застануцца ў сваёй папцы і ў акаўнце.",
    quickNoteHint: "{keys} адкрывае хуткую нататку з любой праграмы",
    allNotes: "Усе нататкі ⌘O",
    backlinks: "Спасылаюцца сюды",
    cancel: "Скасаваць",
    changedElsewhere:
      "Іншая праграма змяніла гэты файл. Ваш тэкст яшчэ не захаваны.",
    chooseFolder: "Выбраць папку",
    continueIn: "або працягнуць у {folder}",
    close: "Закрыць",
    deleteFolder: "Выдаліць папку з усім змесцівам?",
    denied:
      "macOS не дае доступу да гэтага файла. Праверце Сістэмныя налады → Прыватнасць і бяспека → Файлы і папкі.",
    draftHint: "{keys} адкрывае гэта акно з любой праграмы",
    draftPlaceholder: "Пра што думаеце?",
    edit: "Правіць",
    editFolder: "Змяніць папку",
    emptyTitle: "Тут будуць вашы нататкі",
    removeFolder: "Выдаліць папку",
    otherFolder: "Адкрыць іншую папку",
    empty: "Выберыце нататку ў спісе або стварыце новую",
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
      "{keys} занята іншай праграмай, хуткая нататка па ёй не адкрыецца.",
    notFound: "Гэтага файла больш няма.",
    notText: "Гэты файл не тэкст у UTF-8 або занадта вялікі.",
    notes: "Нататкі",
    nothingFound: "Нічога не знайшлося",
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
    saving: "Захоўваем",
    search: "Пошук",
    shortcuts: {
      removeSelected: "Выдаліць выбраную нататку або папку",
      undo: "Вярнуць выдаленае",
      settings: "Налады",
      site: "Адкрыць dreva.plotno.by",
      submit: "Захаваць форму",
      close: "Закрыць, ачысціць пошук",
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
      openDefaultFolder: "Працягнуць у прапанаванай папцы на першым экране",
      remove: "Выдаліць адкрытую нататку",
      removeFolder: "Выдаліць выбраную папку",
      rename: "Змяніць назву",
      reveal: "Паказаць у Finder",
      search: "Пошук",
      update: "Праверыць і ўсталяваць абнаўленні",
      newTable: "Стварыць табліцу",
      filters: "Умовы табліцы",
      columns: "Калонкі табліцы",
      moveColumn: "Перасунуць калонку ў яе загалоўку",
      cells: "Змяніць ячэйку або адкрыць нататку ў табліцы",
      sync: "Сінхранізацыя папкі",
      toggleEditing: "Правіць або чытаць, змяніць выбраную папку",
      upload: "Скапіяваць нататку ў акаўнт",
    },
    signIn: "Увайсці",
    signInCancelled: "Вы не ўвайшлі. Нататкі працуюць і без акаўнта.",
    signOut: "Выйсці",
    signedIn: "Вы ўвайшлі",
    signedOut: "Вы выйшлі",
    signingIn: "Завяршыце ўваход у браўзеры",
    sync: "Сінхранізацыя",
    syncOff: "Сінхранізацыя выключана",
    syncOn: "Уключыць сінхранізацыю",
    stopSync: "Выключыць сінхранізацыю",
    syncing: "Сінхранізуем…",
    synced: "Сінхранізавана",
    syncWaits: "Сінхранізацыя чакае вас",
    syncFailed: "Не атрымалася сінхранізаваць",
    syncOffline: "Без сувязі",
    syncNow: "Сінхранізаваць зараз",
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
      "Гэтую папку сінхранізавалі з іншым акаўнтам. Выключыце сінхранізацыю і ўключыце зноў, каб узяць цяперашні.",
    signedOutSync: "Увайдзіце, каб працягнуць сінхранізацыю.",
    update: "Абнавіць",
    updating: "Усталёўваем абнаўленне. Праграма перазапусціцца…",
    upToDate: "Гэта апошняя версія.",
    updateTitle: "Ёсць новая версія",
    updateText:
      "Праграма захавае нататкі, усталюе абнаўленне і перазапусціцца.",
    install: "Усталяваць",
    updateAnyway: "Абнавіць без захавання",
    newTable: "Новая табліца",
    tableTitle: "Табліца",
    tableView: "Выгляд",
    filters: "Фільтры",
    allOf: "Усе ўмовы",
    anyOf: "Любая ўмова",
    noneOf: "Ніводнай умовы",
    addFilter: "Дадаць умову",
    removeFilter: "Прыбраць умову",
    columns: "Калонкі",
    property: "Уласцівасць",
    relation: "Суадносіны",
    value: "Значэнне",
    yes: "Так",
    no: "Не",
    shown: "Паказана",
    moreRows: "Паказаць яшчэ",
    indexing: "Чытаем уласцівасці нататак…",
    noRows: "Ніводная нататка не адпавядае фільтрам.",
    invalidTable: "Гэты файл не падобны да табліцы. Ён застаецца як ёсць.",
    invalidProperties:
      "Уласцівасці гэтай нататкі запісаныя з памылкай YAML. Спачатку выпраўце іх у нататцы.",
    noteBusy: "У нататцы ёсць незахаваныя змены. Спачатку адкрыйце яе.",
    unsupported:
      "Гэту ўмову праграма пакуль не ўмее лічыць, таму табліца пустая:",
    noFormulas: "Калонкі з формуламі пустыя: праграма іх пакуль не лічыць.",
    noGroups: "Групы гэтага выгляду паказаныя як парадак.",
    everyView: "Для ўсіх выглядаў:",
    moveLeft: "Перасунуць улева",
    moveRight: "Перасунуць управа",
    tableChanged:
      "Іншая праграма змяніла файл. Табліца паказвае новую версію, паўтарыце змену.",
    relations: {
      equal: "роўна",
      notEqual: "не роўна",
      greater: "больш за",
      greaterOrEqual: "не менш за",
      less: "менш за",
      lessOrEqual: "не больш за",
      contains: "змяшчае",
      notContains: "не змяшчае",
      isEmpty: "пуста",
      isFilled: "запоўнена",
    },
    fileProperties: {
      basename: "Назва",
      name: "Імя файла",
      path: "Шлях",
      folder: "Папка",
      ext: "Пашырэнне",
      size: "Памер",
      ctime: "Створана",
      mtime: "Зменена",
      tags: "Тэгі",
    },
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
    create: "Создать",
    deleted: "Удалено",
    undo: "Вернуть",
    menu: "Показать список",
    settings: "Настройки",
    account: "Аккаунт",
    accountHint: "Аккаунт нужен только для синхронизации.",
    launchAtLogin: "Запускать при входе в систему",
    changeKeys: "Изменить",
    pressKeys: "Нажмите клавиши",
    invalidShortcut: "Нужны буква или цифра и хотя бы две клавиши из ⌃ ⌥ ⇧ ⌘.",
    busyShortcut: "Это сочетание занято. Попробуйте другое.",
    syncTitle: "Синхронизация",
    onlyHere: "Данные только на этом Mac",
    folderPath: "Папка",
    server: "Сервер",
    lastSync: "Последняя синхронизация",
    notYet: "Ещё не было",
    turnedOff: "Выключена",
    retry: "Попробовать ещё раз",
    details: "Подробности",
    version: "Версия",
    docs: "Документация",
    newVersion: "Доступна версия",
    checkUpdates: "Проверить обновления",
    deleteData: "Удалить данные приложения",
    deleteDataTitle: "Удалить данные Dreva на этом Mac?",
    deleteDataText:
      "Удалятся настройки, индекс, состояние синхронизации и вход. Заметки останутся в своей папке и в аккаунте.",
    quickNoteHint: "{keys} открывает быструю заметку из любой программы",
    allNotes: "Все заметки ⌘O",
    backlinks: "Ссылаются сюда",
    cancel: "Отмена",
    changedElsewhere:
      "Другая программа изменила этот файл. Ваш текст ещё не сохранён.",
    chooseFolder: "Выбрать папку",
    continueIn: "или продолжить в {folder}",
    close: "Закрыть",
    deleteFolder: "Удалить папку со всем содержимым?",
    denied:
      "macOS не даёт доступа к этому файлу. Проверьте Системные настройки → Конфиденциальность и безопасность → Файлы и папки.",
    draftHint: "{keys} открывает это окно из любой программы",
    draftPlaceholder: "О чём думаете?",
    edit: "Править",
    editFolder: "Изменить папку",
    emptyTitle: "Здесь будут ваши заметки",
    removeFolder: "Удалить папку",
    otherFolder: "Открыть другую папку",
    empty: "Выберите заметку в списке или создайте новую",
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
      "{keys} занято другой программой, быстрая заметка по нему не откроется.",
    notFound: "Этого файла больше нет.",
    notText: "Этот файл не текст в UTF-8 или слишком большой.",
    notes: "Заметки",
    nothingFound: "Ничего не нашлось",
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
    saving: "Сохраняем",
    search: "Поиск",
    shortcuts: {
      removeSelected: "Удалить выбранную заметку или папку",
      undo: "Вернуть удалённое",
      settings: "Настройки",
      site: "Открыть dreva.plotno.by",
      submit: "Сохранить форму",
      close: "Закрыть, очистить поиск",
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
      openDefaultFolder: "Продолжить в предложенной папке на первом экране",
      remove: "Удалить открытую заметку",
      removeFolder: "Удалить выбранную папку",
      rename: "Изменить название",
      reveal: "Показать в Finder",
      search: "Поиск",
      update: "Проверить и установить обновления",
      newTable: "Создать таблицу",
      filters: "Условия таблицы",
      columns: "Колонки таблицы",
      moveColumn: "Передвинуть колонку в её заголовке",
      cells: "Изменить ячейку или открыть заметку в таблице",
      sync: "Синхронизация папки",
      toggleEditing: "Править или читать, изменить выбранную папку",
      upload: "Скопировать заметку в аккаунт",
    },
    signIn: "Войти",
    signInCancelled: "Вы не вошли. Заметки работают и без аккаунта.",
    signOut: "Выйти",
    signedIn: "Вы вошли",
    signedOut: "Вы вышли",
    signingIn: "Завершите вход в браузере",
    sync: "Синхронизация",
    syncOff: "Синхронизация выключена",
    syncOn: "Включить синхронизацию",
    stopSync: "Выключить синхронизацию",
    syncing: "Синхронизируем…",
    synced: "Синхронизировано",
    syncWaits: "Синхронизация ждёт вас",
    syncFailed: "Не удалось синхронизировать",
    syncOffline: "Нет связи",
    syncNow: "Синхронизировать сейчас",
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
      "Эту папку синхронизировали с другим аккаунтом. Выключите синхронизацию и включите снова, чтобы взять текущий.",
    signedOutSync: "Войдите, чтобы продолжить синхронизацию.",
    update: "Обновить",
    updating: "Устанавливаем обновление. Приложение перезапустится…",
    upToDate: "Это последняя версия.",
    updateTitle: "Есть новая версия",
    updateText:
      "Приложение сохранит заметки, установит обновление и перезапустится.",
    install: "Установить",
    updateAnyway: "Обновить без сохранения",
    newTable: "Новая таблица",
    tableTitle: "Таблица",
    tableView: "Вид",
    filters: "Фильтры",
    allOf: "Все условия",
    anyOf: "Любое условие",
    noneOf: "Ни одного условия",
    addFilter: "Добавить условие",
    removeFilter: "Убрать условие",
    columns: "Колонки",
    property: "Свойство",
    relation: "Отношение",
    value: "Значение",
    yes: "Да",
    no: "Нет",
    shown: "Показано",
    moreRows: "Показать ещё",
    indexing: "Читаем свойства заметок…",
    noRows: "Ни одна заметка не подходит под фильтры.",
    invalidTable: "Этот файл не похож на таблицу. Он остаётся как есть.",
    invalidProperties:
      "Свойства этой заметки записаны с ошибкой YAML. Сначала исправьте их в заметке.",
    noteBusy: "В заметке есть несохранённые изменения. Сначала откройте её.",
    unsupported:
      "Это условие приложение пока не умеет считать, поэтому таблица пустая:",
    noFormulas: "Колонки с формулами пустые: приложение их пока не считает.",
    noGroups: "Группы этого вида показаны как порядок.",
    everyView: "Для всех видов:",
    moveLeft: "Передвинуть влево",
    moveRight: "Передвинуть вправо",
    tableChanged:
      "Другая программа изменила файл. Таблица показывает новую версию, повторите изменение.",
    relations: {
      equal: "равно",
      notEqual: "не равно",
      greater: "больше",
      greaterOrEqual: "не меньше",
      less: "меньше",
      lessOrEqual: "не больше",
      contains: "содержит",
      notContains: "не содержит",
      isEmpty: "пусто",
      isFilled: "заполнено",
    },
    fileProperties: {
      basename: "Название",
      name: "Имя файла",
      path: "Путь",
      folder: "Папка",
      ext: "Расширение",
      size: "Размер",
      ctime: "Создано",
      mtime: "Изменено",
      tags: "Теги",
    },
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
  "busyShortcut",
  "invalidShortcut",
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

/** Puts a key combination into a text. */
export function withKeys(text: string, keys: string): string {
  return text.replace("{keys}", keys);
}
