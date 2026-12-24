//! @see https://v2.tauri.app/plugin/global-shortcut/
//! @see https://docs.rs/tauri-plugin-global-shortcut/latest/tauri_plugin_global_shortcut/struct.Shortcut.html

use std::sync::{Mutex, PoisonError};

use tauri::{AppHandle, Manager};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

use crate::{error::AppError, menu, settings, toggle_capture};

/// Smallest number of modifier keys in a shortcut.
const MIN_MODIFIERS: usize = 2;

/// Modifier keys with their symbols, in the order of the macOS menus.
const SYMBOLS: [(Modifiers, char); 4] = [
    (Modifiers::CONTROL, '⌃'),
    (Modifiers::ALT, '⌥'),
    (Modifiers::SHIFT, '⇧'),
    (Modifiers::SUPER, '⌘'),
];

/// Shortcut that opens the window for a new note.
struct CurrentShortcut(Mutex<Shortcut>);

/// Returns the shortcut that is used until the user chooses another one.
fn default_shortcut() -> Shortcut {
    Shortcut::new(
        Some(Modifiers::CONTROL | Modifiers::ALT | Modifiers::SUPER),
        Code::KeyN,
    )
}

/// Returns the letter or the digit of a key.
fn key_label(key: Code) -> Option<String> {
    let name = key.to_string();
    name.strip_prefix("Key")
        .or_else(|| name.strip_prefix("Digit"))
        .map(Into::into)
}

/// Returns the modifier keys of a shortcut as symbols.
fn symbols(shortcut: Shortcut) -> impl Iterator<Item = char> {
    SYMBOLS
        .into_iter()
        .filter(move |(modifier, _)| shortcut.mods.contains(*modifier))
        .map(|(_, symbol)| symbol)
}

/// Reads a shortcut from its text form. Returns nothing if the shortcut is not allowed.
fn parse(text: &str) -> Option<Shortcut> {
    let shortcut: Shortcut = text.parse().ok()?;
    (symbols(shortcut).count() >= MIN_MODIFIERS && key_label(shortcut.key).is_some())
        .then_some(shortcut)
}

/// Returns the symbols of a shortcut.
fn label(shortcut: Shortcut) -> String {
    let key = key_label(shortcut.key).unwrap_or_default();
    symbols(shortcut).chain(key.chars()).collect()
}

/// Binds a shortcut to the window for a new note.
fn register(app: &AppHandle, shortcut: Shortcut) -> Result<(), AppError> {
    app.global_shortcut()
        .on_shortcut(shortcut, |app, _shortcut, event| {
            if event.state() == ShortcutState::Pressed {
                toggle_capture(app);
            }
        })
        .map_err(AppError::other)
}

/// Registers the saved shortcut or the default one.
pub fn start(app: &AppHandle) {
    let shortcut = settings::load(app)
        .shortcut
        .and_then(|text| parse(&text))
        .unwrap_or_else(default_shortcut);
    if let Err(error) = register(app, shortcut) {
        eprintln!("Global shortcut {shortcut} is not available: {error:?}");
    }
    app.manage(CurrentShortcut(Mutex::new(shortcut)));
}

/// Returns the current shortcut.
pub fn current(app: &AppHandle) -> Shortcut {
    *app.state::<CurrentShortcut>()
        .0
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
}

/// Returns the symbols of the current shortcut.
pub fn current_label(app: &AppHandle) -> String {
    label(current(app))
}

/// Returns false if another app uses the current shortcut.
pub fn is_registered(app: &AppHandle) -> bool {
    app.global_shortcut().is_registered(current(app))
}

/// Replaces the shortcut.
///
/// - checks the new shortcut
/// - registers it and releases the previous one
/// - shows it in the menu and saves it
pub fn change(app: &AppHandle, text: &str) -> Result<(), AppError> {
    let next = parse(text).ok_or(AppError::InvalidShortcut)?;
    if app.global_shortcut().is_registered(next) {
        return Ok(());
    }
    register(app, next).map_err(|_| AppError::BusyShortcut)?;
    let previous = std::mem::replace(
        &mut *app
            .state::<CurrentShortcut>()
            .0
            .lock()
            .unwrap_or_else(PoisonError::into_inner),
        next,
    );
    if app.global_shortcut().is_registered(previous)
        && let Err(error) = app.global_shortcut().unregister(previous)
    {
        eprintln!("Failed to release the shortcut {previous}: {error}");
    }
    menu::show_shortcut(app);
    settings::change(app, |settings| settings.shortcut = Some(next.to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn allows_only_safe_shortcuts() {
        assert_eq!(label(default_shortcut()), "⌃⌥⌘N");
        assert_eq!(label(parse("Shift+Super+Digit5").unwrap()), "⇧⌘5");
        assert!(parse("Super+KeyC").is_none());
        assert!(parse("Control+Alt+Escape").is_none());
        assert_eq!(
            parse(&default_shortcut().to_string()),
            Some(default_shortcut())
        );
    }
}
