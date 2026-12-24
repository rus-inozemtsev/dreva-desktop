//! @see https://github.com/rus-inozemtsev/plotno-desktop#global-shortcuts

use plotno_desktop::shortcuts::{self, Action, Options, Storage, Texts};
use tauri::AppHandle;

use crate::{error::AppError, menu, settings, toggle_capture};

/// Id of the action that opens the window for a new note.
pub const ID: &str = "shortcut";

/// Settings of the global shortcut.
pub static OPTIONS: Options = Options {
    actions: &[Action {
        id: ID,
        key: "KeyN",
        run: toggle_capture,
    }],
    storage: Storage::Custom { load, store },
    is_space_allowed: false,
    is_control_or_option_required: false,
};

/// Reads the shortcut from the settings.
fn load(app: &AppHandle) -> Texts {
    settings::load(app)
        .shortcut
        .map(|text| (ID.into(), text))
        .into_iter()
        .collect()
}

/// Saves the shortcut in the settings.
fn store(app: &AppHandle, texts: &Texts) -> Result<(), String> {
    settings::change(app, |settings| settings.shortcut = texts.get(ID).cloned())
        .map_err(|error| format!("{error:?}"))
}

/// Replaces the shortcut and shows it in the menu.
pub fn change(app: &AppHandle, text: &str) -> Result<(), AppError> {
    shortcuts::change(app, ID, text)?;
    menu::show_shortcut(app);
    Ok(())
}
