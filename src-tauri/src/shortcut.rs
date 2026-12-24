//! @see https://github.com/rus-inozemtsev/plotno-desktop#global-shortcuts

use plotno_desktop::shortcuts::{self, Action, Options, Storage, Texts};
use tauri::AppHandle;

use crate::{
    error::AppError,
    menu,
    settings::{self, Settings},
    toggle_capture,
};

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

/// Returns the saved shortcut by the id of its action.
fn to_texts(settings: Settings) -> Texts {
    settings
        .shortcut
        .map(|text| (ID.into(), text))
        .into_iter()
        .collect()
}

/// Reads the shortcut from the settings.
fn load(app: &AppHandle) -> Texts {
    to_texts(settings::load(app))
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_shortcut_of_an_earlier_version() {
        let read = |text: &str| to_texts(serde_json::from_str(text).unwrap());
        assert_eq!(
            read(r#"{"folder":"/notes","shortcut":"shift+control+super+KeyJ"}"#),
            Texts::from([("shortcut".into(), "shift+control+super+KeyJ".into())])
        );
        assert!(read(r#"{"folder":"/notes"}"#).is_empty());
    }
}
