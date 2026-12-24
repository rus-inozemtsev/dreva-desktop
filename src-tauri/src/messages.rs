//! @see https://docs.rs/objc2-foundation/latest/objc2_foundation/struct.NSLocale.html

use std::sync::LazyLock;

use objc2_foundation::NSLocale;

/// Texts of the menus in one language.
pub struct Texts {
    /// Code of the language.
    pub language: &'static str,
    pub quick_note: &'static str,
    pub open: &'static str,
    pub settings: &'static str,
    pub check_updates: &'static str,
    pub quit: &'static str,
    pub about: &'static str,
    pub hide: &'static str,
    pub hide_others: &'static str,
    pub show_all: &'static str,
    pub file: &'static str,
    pub edit: &'static str,
    pub undo: &'static str,
    pub redo: &'static str,
    pub cut: &'static str,
    pub copy: &'static str,
    pub paste: &'static str,
    pub select_all: &'static str,
    pub window: &'static str,
    pub minimize: &'static str,
    pub full_screen: &'static str,
    pub close_window: &'static str,
    pub help: &'static str,
    pub docs: &'static str,
    /// Address of the documentation.
    pub docs_url: &'static str,
}

const BE: Texts = Texts {
    language: "be",
    quick_note: "Хуткая нататка",
    open: "Адкрыць",
    settings: "Налады",
    check_updates: "Праверыць абнаўленні",
    quit: "Завяршыць Dreva",
    about: "Пра Dreva",
    hide: "Схаваць Dreva",
    hide_others: "Схаваць астатнія",
    show_all: "Паказаць усе",
    file: "Файл",
    edit: "Праўка",
    undo: "Адмяніць",
    redo: "Паўтарыць",
    cut: "Выразаць",
    copy: "Капіяваць",
    paste: "Уставіць",
    select_all: "Вылучыць усё",
    window: "Акно",
    minimize: "Згарнуць",
    full_screen: "На ўвесь экран",
    close_window: "Закрыць акно",
    help: "Даведка",
    docs: "Дакументацыя",
    docs_url: "https://plotno.by/be/docs/dreva",
};

const RU: Texts = Texts {
    language: "ru",
    quick_note: "Быстрая заметка",
    open: "Открыть",
    settings: "Настройки",
    check_updates: "Проверить обновления",
    quit: "Завершить Dreva",
    about: "О Dreva",
    hide: "Скрыть Dreva",
    hide_others: "Скрыть остальные",
    show_all: "Показать все",
    file: "Файл",
    edit: "Правка",
    undo: "Отменить",
    redo: "Повторить",
    cut: "Вырезать",
    copy: "Копировать",
    paste: "Вставить",
    select_all: "Выбрать все",
    window: "Окно",
    minimize: "Свернуть",
    full_screen: "Во весь экран",
    close_window: "Закрыть окно",
    help: "Справка",
    docs: "Документация",
    docs_url: "https://plotno.by/ru/docs/dreva",
};

const EN: Texts = Texts {
    language: "en",
    quick_note: "Quick Note",
    open: "Open",
    settings: "Settings",
    check_updates: "Check for Updates",
    quit: "Quit Dreva",
    about: "About Dreva",
    hide: "Hide Dreva",
    hide_others: "Hide Others",
    show_all: "Show All",
    file: "File",
    edit: "Edit",
    undo: "Undo",
    redo: "Redo",
    cut: "Cut",
    copy: "Copy",
    paste: "Paste",
    select_all: "Select All",
    window: "Window",
    minimize: "Minimize",
    full_screen: "Full Screen",
    close_window: "Close Window",
    help: "Help",
    docs: "Docs",
    docs_url: "https://plotno.by/docs/dreva",
};

/// Returns the texts in a language, or in English if it is not supported.
fn select(language: &str) -> &'static Texts {
    match language.split('-').next() {
        Some("be") => &BE,
        Some("ru") => &RU,
        _ => &EN,
    }
}

/// Texts in the language of the system.
pub static TEXTS: LazyLock<&'static Texts> = LazyLock::new(|| {
    let language = NSLocale::preferredLanguages()
        .firstObject()
        .map(|language| language.to_string());
    select(language.as_deref().unwrap_or_default())
});

#[cfg(test)]
mod tests {
    use super::select;

    #[test]
    fn selects_a_supported_language() {
        assert_eq!(select("be-BY").open, "Адкрыць");
        assert_eq!(select("ru").open, "Открыть");
        assert_eq!(select("pl-PL").open, "Open");
    }
}
