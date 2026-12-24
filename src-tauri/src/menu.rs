//! @see https://github.com/rus-inozemtsev/plotno-desktop
//! @see https://v2.tauri.app/learn/window-menu/
//! @see https://v2.tauri.app/learn/system-tray/
//! @see https://docs.rs/tauri/latest/tauri/menu/struct.SubmenuBuilder.html

use plotno_desktop::shortcuts;
use tauri::{
    AppHandle, Emitter, Manager, Wry, include_image,
    menu::{HELP_SUBMENU_ID, Menu, MenuBuilder, MenuItem, MenuItemBuilder, SubmenuBuilder},
    tray::TrayIconBuilder,
};

use crate::{MAIN_WINDOW, messages::TEXTS, open_url, shortcut, show_main, toggle_capture};

/// Event about a request to open the settings.
const SETTINGS_EVENT: &str = "settings-requested";

/// Event about a request to quit the app.
const QUIT_EVENT: &str = "quit-requested";

/// Item of the menu bar that shows the global shortcut.
struct QuickNoteItem(MenuItem<Wry>);

/// Asks the window with all notes to do something.
fn request(app: &AppHandle, event: &str) -> tauri::Result<()> {
    app.emit_to(MAIN_WINDOW, event, ())
        .inspect_err(|error| eprintln!("Failed to send {event}: {error}"))
}

/// Asks the window to open the settings.
fn open_settings(app: &AppHandle) {
    let _ = request(app, SETTINGS_EVENT);
}

/// Opens the documentation in the browser.
fn open_docs(_app: &AppHandle) {
    if let Err(error) = open_url(TEXTS.docs_url) {
        eprintln!("Failed to open the documentation: {error:?}");
    }
}

/// Asks the window to save the notes and to quit. Quits at once if the window does not answer.
fn quit(app: &AppHandle) {
    if request(app, QUIT_EVENT).is_err() {
        app.exit(0);
    }
}

/// Creates a menu item with an action and an optional key combination.
fn item(
    app: &AppHandle,
    text: &str,
    keys: Option<&str>,
    action: fn(&AppHandle),
) -> tauri::Result<MenuItem<Wry>> {
    let mut builder = MenuItemBuilder::new(text)
        .handler(move |item: &MenuItem<Wry>, _event| action(item.app_handle()));
    if let Some(keys) = keys {
        builder = builder.accelerator(keys);
    }
    builder.build(app)
}

/// Builds the menu of the app.
pub fn build(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let main = SubmenuBuilder::new(app, "Dreva")
        .about_with_text(TEXTS.about, None)
        .item(&item(
            app,
            TEXTS.check_updates,
            None,
            plotno_updater::check,
        )?)
        .separator()
        .item(&item(app, TEXTS.settings, Some("Cmd+,"), open_settings)?)
        .separator()
        .hide_with_text(TEXTS.hide)
        .hide_others_with_text(TEXTS.hide_others)
        .show_all_with_text(TEXTS.show_all)
        .separator()
        .item(&item(app, TEXTS.quit, Some("Cmd+Q"), quit)?)
        .build()?;
    let file = SubmenuBuilder::new(app, TEXTS.file)
        .item(&item(app, TEXTS.quick_note, None, toggle_capture)?)
        .build()?;
    let edit = SubmenuBuilder::new(app, TEXTS.edit)
        .undo_with_text(TEXTS.undo)
        .redo_with_text(TEXTS.redo)
        .separator()
        .cut_with_text(TEXTS.cut)
        .copy_with_text(TEXTS.copy)
        .paste_with_text(TEXTS.paste)
        .select_all_with_text(TEXTS.select_all)
        .build()?;
    let window = SubmenuBuilder::new(app, TEXTS.window)
        .minimize_with_text(TEXTS.minimize)
        .fullscreen_with_text(TEXTS.full_screen)
        .close_window_with_text(TEXTS.close_window)
        .build()?;
    let help = SubmenuBuilder::with_id(app, HELP_SUBMENU_ID, TEXTS.help)
        .item(&item(app, TEXTS.docs, None, open_docs)?)
        .build()?;
    MenuBuilder::new(app)
        .items(&[&main, &file, &edit, &window, &help])
        .build()
}

/// Adds the icon of the app with its menu to the menu bar of the system.
pub fn create_tray(app: &AppHandle) -> tauri::Result<()> {
    let quick_note = item(app, TEXTS.quick_note, None, toggle_capture)?;
    let menu = MenuBuilder::new(app)
        .item(&quick_note)
        .item(&item(app, TEXTS.open, None, show_main)?)
        .item(&item(app, TEXTS.settings, None, open_settings)?)
        .item(&item(
            app,
            TEXTS.check_updates,
            None,
            plotno_updater::check,
        )?)
        .separator()
        .item(&item(app, TEXTS.quit, None, quit)?)
        .build()?;
    TrayIconBuilder::new()
        .icon_templated(include_image!("icons/tray.png"))
        .tooltip("Dreva")
        .menu(&menu)
        .build(app)?;
    app.manage(QuickNoteItem(quick_note));
    show_shortcut(app);
    Ok(())
}

/// Shows the global shortcut in the menu bar.
pub fn show_shortcut(app: &AppHandle) {
    let QuickNoteItem(item) = &*app.state::<QuickNoteItem>();
    if let Err(error) = item.set_accelerator(shortcuts::accelerator(app, shortcut::ID)) {
        eprintln!("Failed to show the shortcut in the menu: {error}");
    }
}
