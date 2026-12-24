//! @see https://github.com/rus-inozemtsev/plotno-desktop
//! @see https://v2.tauri.app/develop/calling-rust/
//! @see https://v2.tauri.app/plugin/dialog/
//! @see https://v2.tauri.app/plugin/autostart/
//! @see https://v2.tauri.app/plugin/window-state/
//! @see https://docs.rs/tauri/latest/tauri/enum.RunEvent.html
//! @see https://docs.rs/tauri/latest/tauri/webview/struct.WebviewWindowBuilder.html#method.from_config
//! @see https://docs.rs/tauri/latest/tauri/webview/struct.WebviewWindowBuilder.html#method.on_page_load
//! @see https://docs.rs/tauri/latest/tauri/scope/fs/struct.Scope.html
//! @see https://ss64.com/mac/open.html

mod account;
mod api;
mod config;
mod error;
mod index;
mod links;
mod menu;
mod messages;
mod notes;
mod settings;
mod shortcut;
mod sync;
mod vault;
mod watch;

use std::{
    env,
    ffi::OsStr,
    fs, io,
    path::{Path, PathBuf},
    process::{self, Command},
    sync::{Arc, Mutex, Once, PoisonError},
    thread::{sleep, spawn},
    time::Duration,
};

use notify::RecommendedWatcher;
use plotno_desktop::{installer, shortcuts};
use serde::Serialize;
use tauri::{
    AppHandle, Emitter, Manager, RunEvent, State, WebviewWindow, WebviewWindowBuilder, WindowEvent,
    async_runtime, webview::PageLoadEvent,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_window_state::StateFlags;

use crate::{
    account::{ACCOUNT, Profile},
    config::DREVA_URL,
    error::AppError,
    index::{Index, KnownProperty, Query, Rows},
    messages::TEXTS,
    sync::runner::{Signal, State as SyncState, Syncer},
    vault::{Contents, Found, Note, Vault},
};

/// Name of the folder that the app offers inside the documents of the user.
const DEFAULT_FOLDER: &str = "Dreva";

/// Label of the window with all notes.
const MAIN_WINDOW: &str = "main";

/// Label of the window for a new note.
const CAPTURE_WINDOW: &str = "capture";

/// Argument of the launch at login. With it, the window stays hidden.
const LOGIN_ARGUMENT: &str = "--login";

/// Interval between checks that the window has left the full screen.
const FULL_SCREEN_INTERVAL: Duration = Duration::from_millis(100);

/// Largest number of checks that the window has left the full screen.
const FULL_SCREEN_CHECKS: usize = 30;

/// Event about a change of the files in the folder.
const CHANGED_EVENT: &str = "folder-changed";

/// Data that the windows need to show their controls.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Status {
    is_signed_in: bool,
    /// Name and email of the signed-in user.
    profile: Option<Profile>,
    /// Address of the service.
    server: &'static str,
    /// Symbols of the global shortcut.
    shortcut: String,
    /// False if another app uses the global shortcut.
    has_shortcut: bool,
    is_launched_at_login: bool,
    version: String,
    /// Path of the offered folder for the user, relative to the home folder.
    default_folder: Option<String>,
}

/// Opened folder with the watcher of its files.
struct OpenedVault {
    vault: Arc<Vault>,
    _watcher: Option<RecommendedWatcher>,
}

/// Folder that is open now.
#[derive(Default)]
pub struct CurrentVault(Mutex<Option<OpenedVault>>);

/// Index of the open folder with the path of the folder.
#[derive(Default)]
struct CurrentIndex(Mutex<Option<(PathBuf, Index)>>);

/// True if the window with all notes had the focus before the window for a new note.
#[derive(Default)]
struct WasActive(Mutex<bool>);

impl CurrentVault {
    /// Returns the open folder.
    pub fn get(&self) -> Result<Arc<Vault>, AppError> {
        let current = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        let opened = current.as_ref().ok_or(AppError::NoFolder)?;
        Ok(Arc::clone(&opened.vault))
    }
}

/// Runs a blocking action on a background thread and logs an unexpected failure.
async fn run<T: Send + 'static>(
    action: impl FnOnce() -> Result<T, AppError> + Send + 'static,
) -> Result<T, AppError> {
    let result = async_runtime::spawn_blocking(action)
        .await
        .map_err(AppError::other)?;
    if let Err(AppError::Failed(details)) = &result {
        eprintln!("The action failed: {details}");
    }
    result
}

/// Runs the system command that opens files and addresses.
fn open(arguments: &[&OsStr]) -> Result<(), AppError> {
    let status = Command::new("/usr/bin/open").args(arguments).status()?;
    if status.success() {
        Ok(())
    } else {
        Err(AppError::other("the item did not open"))
    }
}

/// Opens an address in the default browser.
fn open_url(url: &str) -> Result<(), AppError> {
    open(&[url.as_ref()])
}

/// Opens a folder with notes.
///
/// - allows the windows to show pictures from the folder
/// - watches the files and reports their changes to the windows
/// - replaces the folder that was open before
/// - starts the synchronization
/// - returns the path of the folder
fn open_vault(app: &AppHandle, path: &Path) -> Result<PathBuf, AppError> {
    let vault = Vault::open(path)?;
    let root = vault.root.clone();
    app.asset_protocol_scope()
        .allow_directory(&root, true)
        .map_err(AppError::other)?;
    let handle = app.clone();
    let watcher = watch::start(&root, move || {
        if let Err(error) = handle.emit(CHANGED_EVENT, ()) {
            eprintln!("Failed to report a change: {error}");
        }
        handle.state::<Syncer>().send(Signal::Changed);
    })
    .inspect_err(|error| eprintln!("Failed to watch the folder: {error:?}"))
    .ok();
    let state = app.state::<CurrentVault>();
    *state.0.lock().unwrap_or_else(PoisonError::into_inner) = Some(OpenedVault {
        vault: Arc::new(vault),
        _watcher: watcher,
    });
    app.state::<Syncer>().send(Signal::Run);
    Ok(root)
}

/// Creates the hidden windows from the settings of the app. Call it when the data that their commands read is ready.
///
/// - builds a window for each entry of the settings
/// - shows the main window when its page has loaded and applied its theme
/// - leaves the main window hidden after a launch at login
fn create_windows(app: &AppHandle) -> tauri::Result<()> {
    let is_login = env::args().any(|argument| argument == LOGIN_ARGUMENT);
    for config in &app.config().app.windows {
        let builder = WebviewWindowBuilder::from_config(app, config)?;
        if config.label == MAIN_WINDOW && !is_login {
            let first_load = Once::new();
            builder
                .on_page_load(move |window, payload| {
                    if payload.event() == PageLoadEvent::Finished {
                        first_load.call_once(|| {
                            show_main(window.app_handle());
                            installer::offer_removal(window.app_handle(), TEXTS.language);
                        });
                    }
                })
                .build()?;
        } else {
            builder.build()?;
        }
    }
    Ok(())
}

/// Shows the window and moves the focus to it.
fn show_window(window: &WebviewWindow) -> tauri::Result<()> {
    window.app_handle().show()?;
    window.unminimize()?;
    window.show()?;
    window.set_focus()
}

/// Shows the window with all notes.
fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(MAIN_WINDOW)
        && let Err(error) = show_window(&window)
    {
        eprintln!("Failed to show the window: {error}");
    }
}

/// Hides the window with all notes. Leaves the full screen first.
fn hide_main(app: &AppHandle) -> tauri::Result<()> {
    let Some(window) = app.get_webview_window(MAIN_WINDOW) else {
        return Ok(());
    };
    if !window.is_fullscreen()? {
        return window.hide();
    }
    window.set_fullscreen(false)?;
    spawn(move || {
        for _ in 0..FULL_SCREEN_CHECKS {
            sleep(FULL_SCREEN_INTERVAL);
            if !window.is_fullscreen().unwrap_or(false) {
                break;
            }
        }
        if let Err(error) = window.hide() {
            eprintln!("Failed to hide the window: {error}");
        }
    });
    Ok(())
}

/// Hides the app. The system returns the focus to the previous app.
fn hide_app(app: &AppHandle) -> tauri::Result<()> {
    app.hide()
}

/// Hides the window for a new note and returns the focus to the place where it was.
fn hide_capture(app: &AppHandle) -> tauri::Result<()> {
    if let Some(window) = app.get_webview_window(CAPTURE_WINDOW) {
        window.hide()?;
    }
    let was_active = app.state::<WasActive>();
    if *was_active.0.lock().unwrap_or_else(PoisonError::into_inner) {
        Ok(())
    } else {
        hide_app(app)
    }
}

/// Shows or hides the window for a new note. Without an open folder, shows the window with all notes.
fn toggle_capture(app: &AppHandle) {
    let is_focused = |label| {
        app.get_webview_window(label)
            .is_some_and(|window| window.is_focused().unwrap_or(false))
    };
    let label = if app.state::<CurrentVault>().get().is_ok() {
        CAPTURE_WINDOW
    } else {
        MAIN_WINDOW
    };
    let Some(window) = app.get_webview_window(label) else {
        return;
    };
    let result = if is_focused(CAPTURE_WINDOW) {
        hide_capture(app)
    } else {
        *app.state::<WasActive>()
            .0
            .lock()
            .unwrap_or_else(PoisonError::into_inner) = is_focused(MAIN_WINDOW);
        show_window(&window)
    };
    if let Err(error) = result {
        eprintln!("Failed to toggle the window: {error}");
    }
}

/// Returns the full path of the folder that the app offers before the first choice.
fn default_folder(app: &AppHandle) -> Result<PathBuf, AppError> {
    let documents = app.path().document_dir().map_err(AppError::other)?;
    Ok(documents
        .canonicalize()
        .unwrap_or(documents)
        .join(DEFAULT_FOLDER))
}

/// Returns a path relative to the home folder. A path outside of it stays full.
fn shorten_path(path: &Path, home: Option<&Path>) -> String {
    home.and_then(|home| path.strip_prefix(home).ok())
        .unwrap_or(path)
        .display()
        .to_string()
}

/// Returns the state of the account, of the shortcut and of the offered folder.
#[tauri::command]
async fn get_status(app: AppHandle) -> Result<Status, AppError> {
    run(move || {
        Ok(Status {
            is_signed_in: ACCOUNT.is_signed_in().unwrap_or(false),
            profile: settings::load(&app).profile,
            server: DREVA_URL,
            shortcut: shortcuts::label(&app, shortcut::ID).unwrap_or_default(),
            has_shortcut: shortcuts::is_registered(&app, shortcut::ID),
            is_launched_at_login: app.autolaunch().is_enabled().unwrap_or(false),
            version: app.package_info().version.to_string(),
            default_folder: default_folder(&app)
                .ok()
                .map(|folder| shorten_path(&folder, app.path().home_dir().ok().as_deref())),
        })
    })
    .await
}

/// Replaces the global shortcut.
#[tauri::command]
async fn set_shortcut(app: AppHandle, shortcut: String) -> Result<(), AppError> {
    run(move || shortcut::change(&app, &shortcut)).await
}

/// Turns the launch at login on or off.
#[tauri::command]
async fn set_launch_at_login(app: AppHandle, is_enabled: bool) -> Result<(), AppError> {
    run(move || {
        let launcher = app.autolaunch();
        if is_enabled {
            launcher.enable()
        } else {
            launcher.disable()
        }
        .map_err(AppError::other)
    })
    .await
}

/// Opens the notes on the website.
#[tauri::command]
async fn open_site() -> Result<(), AppError> {
    run(|| open_url(&format!("{DREVA_URL}/app"))).await
}

/// Opens the documentation of the product.
#[tauri::command]
async fn open_docs() -> Result<(), AppError> {
    run(|| open_url(TEXTS.docs_url)).await
}

/// Deletes a file or a folder of the app if it exists.
fn delete_if_exists(path: &Path) -> Result<(), AppError> {
    let result = if path.is_dir() {
        fs::remove_dir_all(path)
    } else {
        fs::remove_file(path)
    };
    match result {
        Err(error) if error.kind() != io::ErrorKind::NotFound => Err(error.into()),
        _ => Ok(()),
    }
}

/// Deletes the data of the app from this computer and restarts the app. The notes stay.
///
/// - closes the folder and stops its synchronization
/// - signs the user out and turns off the launch at login
/// - deletes the settings, the index and the state of the synchronization
#[tauri::command]
async fn delete_data(app: AppHandle) -> Result<(), AppError> {
    run(move || {
        let vault = app.state::<CurrentVault>();
        *vault.0.lock().unwrap_or_else(PoisonError::into_inner) = None;
        let index = app.state::<CurrentIndex>();
        *index.0.lock().unwrap_or_else(PoisonError::into_inner) = None;
        if let Err(error) = ACCOUNT.sign_out() {
            eprintln!("Failed to revoke the sign-in: {error:?}");
        }
        if app.autolaunch().is_enabled().unwrap_or(false) {
            app.autolaunch().disable().map_err(AppError::other)?;
        }
        delete_if_exists(&settings::file_path(&app)?)?;
        delete_if_exists(&index_folder(&app)?)?;
        delete_if_exists(&sync::runner::store_folder(&app)?)?;
        app.restart()
    })
    .await
}

/// Opens the folder that was open last and returns its path. Returns nothing before the first choice.
#[tauri::command]
async fn restore_folder(app: AppHandle) -> Result<Option<PathBuf>, AppError> {
    run(move || {
        if let Ok(vault) = app.state::<CurrentVault>().get() {
            return Ok(Some(vault.root.clone()));
        }
        settings::load(&app)
            .folder
            .map(|folder| open_vault(&app, &folder))
            .transpose()
    })
    .await
}

/// Asks the user for a folder and returns its path. Returns nothing if the user cancels the choice.
#[tauri::command]
async fn choose_folder(window: WebviewWindow) -> Result<Option<PathBuf>, AppError> {
    run(move || {
        window
            .dialog()
            .file()
            .set_parent(&window)
            .set_can_create_directories(true)
            .blocking_pick_folder()
            .map(|folder| folder.into_path().map_err(AppError::other))
            .transpose()
    })
    .await
}

/// Opens a folder, stores its path in the settings and returns it.
fn open_and_remember(app: &AppHandle, path: &Path) -> Result<PathBuf, AppError> {
    let root = open_vault(app, path)?;
    settings::change(app, |settings| settings.folder = Some(root.clone()))?;
    Ok(root)
}

/// Opens a folder and remembers it for the next start.
#[tauri::command]
async fn open_folder(app: AppHandle, path: PathBuf) -> Result<PathBuf, AppError> {
    run(move || open_and_remember(&app, &path)).await
}

/// Opens the offered folder and remembers it for the next start. Creates the folder if it does not exist.
#[tauri::command]
async fn open_default_folder(app: AppHandle) -> Result<PathBuf, AppError> {
    run(move || {
        let path = default_folder(&app)?;
        fs::create_dir_all(&path)?;
        open_and_remember(&app, &path)
    })
    .await
}

/// Lists the contents of the folder.
#[tauri::command]
async fn list_folder(state: State<'_, CurrentVault>) -> Result<Contents, AppError> {
    let vault = state.get()?;
    run(move || Ok(vault.list())).await
}

/// Reads a note.
#[tauri::command]
async fn read_note(state: State<'_, CurrentVault>, path: String) -> Result<Note, AppError> {
    let vault = state.get()?;
    run(move || vault.read(&path)).await
}

/// Saves a note and returns its new version. Without a version, creates the file again.
#[tauri::command]
async fn write_note(
    state: State<'_, CurrentVault>,
    path: String,
    content: String,
    version: Option<String>,
) -> Result<String, AppError> {
    let vault = state.get()?;
    run(move || match version {
        Some(version) => vault.write(&path, &content, &version),
        None => vault.restore(&path, &content),
    })
    .await
}

/// Creates a note and returns its path.
#[tauri::command]
async fn create_note(
    state: State<'_, CurrentVault>,
    folder: String,
    title: String,
    content: String,
) -> Result<String, AppError> {
    let vault = state.get()?;
    run(move || vault.create(&folder, &title, &content)).await
}

/// Creates a table and returns its path.
#[tauri::command]
async fn create_table(
    state: State<'_, CurrentVault>,
    folder: String,
    title: String,
    content: String,
) -> Result<String, AppError> {
    let vault = state.get()?;
    run(move || vault.create_table(&folder, &title, &content)).await
}

/// Returns the folder with the indexes of the opened folders.
fn index_folder(app: &AppHandle) -> Result<PathBuf, AppError> {
    let folder = app.path().app_cache_dir().map_err(AppError::other)?;
    Ok(folder.join("index"))
}

/// Runs an action with the index of the open folder after it is made equal to the files.
fn with_index<T>(
    app: &AppHandle,
    action: impl FnOnce(&Index) -> Result<T, AppError>,
) -> Result<T, AppError> {
    let vault = app.state::<CurrentVault>().get()?;
    let state = app.state::<CurrentIndex>();
    let mut current = state.0.lock().unwrap_or_else(PoisonError::into_inner);
    if current.as_ref().is_none_or(|(root, _)| *root != vault.root) {
        let name = &vault::hash(vault.root.as_os_str().as_encoded_bytes())[..32];
        let path = index_folder(app)?.join(format!("{name}.sqlite"));
        *current = Some((vault.root.clone(), Index::open(&path)?));
    }
    let (_, index) = current.as_mut().ok_or(AppError::NoFolder)?;
    index.refresh(&vault)?;
    action(index)
}

/// Returns the notes of a table.
#[tauri::command]
async fn query_notes(app: AppHandle, query: Query) -> Result<Rows, AppError> {
    run(move || with_index(&app, |index| index.query(&query))).await
}

/// Returns the properties that occur in the notes.
#[tauri::command]
async fn list_properties(app: AppHandle) -> Result<Vec<KnownProperty>, AppError> {
    run(move || with_index(&app, Index::properties)).await
}

/// Creates a folder and returns its path.
#[tauri::command]
async fn create_folder(
    state: State<'_, CurrentVault>,
    parent: String,
    name: String,
) -> Result<String, AppError> {
    let vault = state.get()?;
    run(move || vault.create_folder(&parent, &name)).await
}

/// Returns the number of notes whose links change after a move.
#[tauri::command]
async fn count_link_updates(
    state: State<'_, CurrentVault>,
    from: String,
    to: String,
) -> Result<usize, AppError> {
    let vault = state.get()?;
    run(move || Ok(vault.count_updates(&from, &to))).await
}

/// Renames or moves a note or a folder.
#[tauri::command]
async fn move_item(
    state: State<'_, CurrentVault>,
    from: String,
    to: String,
    updates_links: bool,
) -> Result<(), AppError> {
    let vault = state.get()?;
    run(move || vault.rename(&from, &to, updates_links)).await
}

/// Moves a note or a folder to the Trash.
#[tauri::command]
async fn trash_item(state: State<'_, CurrentVault>, path: String) -> Result<(), AppError> {
    let vault = state.get()?;
    run(move || vault.trash(&path)).await
}

/// Finds notes by words.
#[tauri::command]
async fn search_notes(
    state: State<'_, CurrentVault>,
    query: String,
) -> Result<Vec<Found>, AppError> {
    let vault = state.get()?;
    run(move || Ok(vault.search(&query))).await
}

/// Returns the notes that link to a note.
#[tauri::command]
async fn find_backlinks(
    state: State<'_, CurrentVault>,
    path: String,
) -> Result<Vec<String>, AppError> {
    let vault = state.get()?;
    run(move || Ok(vault.backlinks(&path))).await
}

/// Shows a note or a folder in Finder.
#[tauri::command]
async fn reveal_item(state: State<'_, CurrentVault>, path: String) -> Result<(), AppError> {
    let vault = state.get()?;
    run(move || open(&["-R".as_ref(), vault.item_path(&path)?.as_os_str()])).await
}

/// Opens an external link. Rejects addresses that are not for a browser or an email app.
#[tauri::command]
async fn open_link(url: String) -> Result<(), AppError> {
    run(move || {
        let url = url::Url::parse(&url).map_err(AppError::other)?;
        if matches!(url.scheme(), "http" | "https" | "mailto") {
            open_url(url.as_str())
        } else {
            Err(AppError::other("the address is not supported"))
        }
    })
    .await
}

/// Sends a copy of a note to the account of the user.
#[tauri::command]
async fn upload_note(title: String, content: String) -> Result<(), AppError> {
    run(move || notes::create(&title, &content)).await
}

/// Signs the user in through the browser.
///
/// - saves the name and the email
/// - starts the synchronization
/// - returns the focus to the window
#[tauri::command]
async fn sign_in(window: WebviewWindow) -> Result<(), AppError> {
    run(move || {
        ACCOUNT.sign_in(TEXTS.language, open_url)?;
        let app = window.app_handle();
        sync::runner::save_profile(app);
        app.state::<Syncer>().send(Signal::Run);
        show_window(&window).map_err(AppError::other)
    })
    .await
}

/// Signs the user out and forgets the name, the email and the time of the synchronization.
#[tauri::command]
async fn sign_out(app: AppHandle) -> Result<(), AppError> {
    run(move || {
        ACCOUNT.sign_out()?;
        sync::runner::forget_account(&app)
    })
    .await
}

/// Returns the state of the synchronization.
#[tauri::command]
fn get_sync_status(syncer: State<'_, Syncer>) -> SyncState {
    syncer.state()
}

/// Starts to synchronize the open folder with the account. Joins their notes and deletes nothing.
#[tauri::command]
async fn enable_sync(app: AppHandle) -> Result<(), AppError> {
    run(move || sync::runner::enable(&app)).await
}

/// Stops the synchronization. The notes stay in the folder and in the account.
#[tauri::command]
async fn disable_sync(app: AppHandle) -> Result<(), AppError> {
    run(move || {
        settings::change(&app, |settings| settings.synced_folder = None)?;
        app.state::<Syncer>().send(Signal::Run);
        Ok(())
    })
    .await
}

/// Synchronizes the folder now.
#[tauri::command]
fn sync_now(syncer: State<'_, Syncer>, allows_deletions: bool) {
    syncer.send(if allows_deletions {
        Signal::Allow
    } else {
        Signal::Run
    });
}

/// Hides the window for a new note.
#[tauri::command]
fn hide(app: AppHandle) -> Result<(), AppError> {
    hide_capture(&app).map_err(AppError::other)
}

/// Shows the window with all notes and hides the window for a new note.
#[tauri::command]
fn show_notes(app: AppHandle) -> Result<(), AppError> {
    if let Some(window) = app.get_webview_window(CAPTURE_WINDOW) {
        window.hide().map_err(AppError::other)?;
    }
    show_main(&app);
    Ok(())
}

/// Quits the app after the window has saved the notes.
#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0);
}

/// Settings of the updates.
const UPDATES: plotno_updater::Options = plotno_updater::Options {
    windows: &[MAIN_WINDOW],
    language: || TEXTS.language,
    show_window: show_main,
    website: None,
};

fn main() {
    plotno_updater::attach(tauri::Builder::default(), UPDATES)
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec![LOGIN_ARGUMENT]),
        ))
        .plugin(
            tauri_plugin_window_state::Builder::new()
                .with_state_flags(StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED)
                .build(),
        )
        .manage(CurrentVault::default())
        .manage(CurrentIndex::default())
        .manage(WasActive::default())
        .menu(menu::build)
        .invoke_handler(tauri::generate_handler![
            get_status,
            set_shortcut,
            set_launch_at_login,
            open_site,
            open_docs,
            delete_data,
            restore_folder,
            choose_folder,
            open_folder,
            open_default_folder,
            list_folder,
            read_note,
            write_note,
            create_note,
            create_table,
            query_notes,
            list_properties,
            create_folder,
            count_link_updates,
            move_item,
            trash_item,
            search_notes,
            find_backlinks,
            reveal_item,
            open_link,
            upload_note,
            sign_in,
            sign_out,
            get_sync_status,
            enable_sync,
            disable_sync,
            sync_now,
            hide,
            show_notes,
            quit
        ])
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let result = if window.label() == CAPTURE_WINDOW {
                    hide_capture(window.app_handle())
                } else {
                    hide_main(window.app_handle())
                };
                if let Err(error) = result {
                    eprintln!("Failed to hide the window: {error}");
                }
            }
        })
        .setup(|app| {
            if installer::move_to_applications(app.handle(), TEXTS.language) {
                process::exit(0);
            }
            app.manage(Syncer::start(app.handle().clone()));
            shortcuts::start(app.handle(), &shortcut::OPTIONS)?;
            menu::create_tray(app.handle())?;
            create_windows(app.handle())?;
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            if let RunEvent::Reopen { .. } = event {
                show_main(app);
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn shortens_a_path_in_the_home_folder() {
        let home = Some(Path::new("/Users/me"));
        let shorten = |path: &str| shorten_path(Path::new(path), home);
        assert_eq!(shorten("/Users/me/Documents/Dreva"), "Documents/Dreva");
        assert_eq!(
            shorten("/Volumes/Work/Papers/Dreva"),
            "/Volumes/Work/Papers/Dreva"
        );
        assert_eq!(shorten_path(Path::new("/a/Dreva"), None), "/a/Dreva");
    }
}
