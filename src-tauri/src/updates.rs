//! @see https://v2.tauri.app/plugin/updater/
//! @see https://docs.rs/tauri/latest/tauri/struct.AppHandle.html#method.restart

use std::{
    thread::{sleep, spawn},
    time::Duration,
};

use tauri::{AppHandle, Emitter, async_runtime::block_on};
use tauri_plugin_updater::{Update, UpdaterExt};

use crate::error::AppError;

/// Interval between background checks.
const CHECK_INTERVAL: Duration = Duration::from_secs(6 * 60 * 60);

/// Event with the number of a new version.
const UPDATE_EVENT: &str = "update-found";

/// Looks for a new version.
fn check(app: &AppHandle) -> Result<Option<Update>, AppError> {
    let updater = app.updater().map_err(AppError::other)?;
    block_on(updater.check()).map_err(AppError::other)
}

/// Returns the number of a new version if there is one.
pub fn find(app: &AppHandle) -> Result<Option<String>, AppError> {
    Ok(check(app)?.map(|update| update.version))
}

/// Looks for new versions in the background at every interval and reports them to the window.
pub fn watch(app: AppHandle) {
    spawn(move || {
        loop {
            sleep(CHECK_INTERVAL);
            match find(&app) {
                Ok(Some(version)) => {
                    if let Err(error) = app.emit(UPDATE_EVENT, version) {
                        eprintln!("Failed to report a new version: {error}");
                    }
                }
                Ok(None) => {}
                Err(error) => eprintln!("Failed to check for updates: {error:?}"),
            }
        }
    });
}

/// Installs the new version and restarts the app.
///
/// - finds the new version
/// - downloads it and checks its signature
/// - replaces the app and restarts it
pub fn install(app: &AppHandle) -> Result<(), AppError> {
    let Some(update) = check(app)? else {
        return Ok(());
    };
    block_on(update.download_and_install(|_, _| {}, || {})).map_err(AppError::other)?;
    app.restart()
}
