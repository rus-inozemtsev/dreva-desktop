//! @see https://v2.tauri.app/plugin/global-shortcut/
//! @see https://v2.tauri.app/develop/calling-rust/
//! @see https://docs.rs/tauri/latest/tauri/enum.RunEvent.html
//! @see https://ss64.com/mac/open.html

mod account;
mod callback;
mod config;
mod error;
mod http;
mod keychain;
mod notes;

use std::process::Command;

use serde::Serialize;
use tauri::{AppHandle, Manager, RunEvent, WebviewWindow, WindowEvent, async_runtime};
use tauri_plugin_global_shortcut::{
    Builder, Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState,
};

use crate::error::AppError;

/// Label of the window for a new note.
const WINDOW: &str = "main";

/// Data that the window needs to show its controls.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Status {
    is_signed_in: bool,
    /// False if another app uses the global shortcut.
    has_shortcut: bool,
}

/// Returns the global shortcut that opens the window.
fn get_shortcut() -> Shortcut {
    Shortcut::new(
        Some(Modifiers::CONTROL | Modifiers::ALT | Modifiers::SUPER),
        Code::KeyN,
    )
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

/// Opens an address in the default browser.
fn open_url(url: &str) -> Result<(), AppError> {
    let status = Command::new("/usr/bin/open")
        .arg(url)
        .status()
        .map_err(AppError::other)?;
    if status.success() {
        Ok(())
    } else {
        Err(AppError::other("the browser did not open"))
    }
}

/// Shows the window and moves the focus to it.
fn show_window(window: &WebviewWindow) -> tauri::Result<()> {
    window.app_handle().show()?;
    window.unminimize()?;
    window.show()?;
    window.set_focus()
}

/// Hides the app. The system returns the focus to the previous app.
fn hide_app(app: &AppHandle) -> tauri::Result<()> {
    app.hide()
}

/// Shows the window, or hides the app if the window has the focus.
fn toggle_window(app: &AppHandle) {
    let Some(window) = app.get_webview_window(WINDOW) else {
        return;
    };
    let result = if window.is_focused().unwrap_or(false) {
        hide_app(app)
    } else {
        show_window(&window)
    };
    if let Err(error) = result {
        eprintln!("Failed to toggle the window: {error}");
    }
}

/// Returns the state of the account and of the shortcut.
#[tauri::command]
async fn get_status(app: AppHandle) -> Result<Status, AppError> {
    run(move || {
        Ok(Status {
            is_signed_in: account::is_signed_in(),
            has_shortcut: app.global_shortcut().is_registered(get_shortcut()),
        })
    })
    .await
}

/// Creates a note from the text of the window.
#[tauri::command]
async fn create_note(content: String) -> Result<(), AppError> {
    run(move || notes::create(&content)).await
}

/// Signs the user in through the browser and returns the focus to the window.
#[tauri::command]
async fn sign_in(window: WebviewWindow) -> Result<(), AppError> {
    run(move || {
        account::sign_in(open_url)?;
        show_window(&window).map_err(AppError::other)
    })
    .await
}

/// Signs the user out.
#[tauri::command]
async fn sign_out() -> Result<(), AppError> {
    run(account::sign_out).await
}

/// Opens the website with the notes.
#[tauri::command]
async fn open_notes() -> Result<(), AppError> {
    run(|| open_url(config::DREVA_URL)).await
}

/// Hides the app on a request of the window.
#[tauri::command]
fn hide(app: AppHandle) -> Result<(), AppError> {
    hide_app(&app).map_err(AppError::other)
}

fn main() {
    tauri::Builder::default()
        .plugin(Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            get_status,
            create_note,
            sign_in,
            sign_out,
            open_notes,
            hide
        ])
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                if let Err(error) = hide_app(window.app_handle()) {
                    eprintln!("Failed to hide the app: {error}");
                }
            }
        })
        .setup(|app| {
            let shortcut = get_shortcut();
            let registration =
                app.global_shortcut()
                    .on_shortcut(shortcut, |app, _shortcut, event| {
                        if event.state() == ShortcutState::Pressed {
                            toggle_window(app);
                        }
                    });
            if let Err(error) = registration {
                eprintln!("Global shortcut {shortcut} is not available: {error}");
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            if let RunEvent::Reopen { .. } = event
                && let Some(window) = app.get_webview_window(WINDOW)
                && let Err(error) = show_window(&window)
            {
                eprintln!("Failed to show the window: {error}");
            }
        });
}
