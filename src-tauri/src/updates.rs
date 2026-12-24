//! @see https://v2.tauri.app/plugin/updater/
//! @see https://docs.rs/tauri/latest/tauri/struct.AppHandle.html#method.restart
//! @see https://doc.rust-lang.org/std/time/struct.SystemTime.html

use std::{
    sync::{Mutex, PoisonError},
    thread::{sleep, spawn},
    time::{Duration, SystemTime},
};

use tauri::{AppHandle, Emitter, Manager, async_runtime::block_on};
use tauri_plugin_updater::{Update, UpdaterExt};

use crate::error::AppError;

/// Interval between background checks.
const CHECK_INTERVAL: Duration = Duration::from_secs(60 * 60);

/// Interval between comparisons of the system clock with the time of the last check.
const CLOCK_INTERVAL: Duration = Duration::from_secs(5 * 60);

/// Time of the last background check by the system clock.
struct LastCheck(Mutex<SystemTime>);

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

/// Returns true if a check is due.
///
/// - compares the time since the last check with the interval
/// - treats a last check in the future as due
fn is_due(last: SystemTime, now: SystemTime) -> bool {
    now.duration_since(last)
        .map_or(true, |passed| passed >= CHECK_INTERVAL)
}

/// Looks for a new version if a check is due and reports it to the window.
///
/// - reads the time of the last check
/// - stores the current time before the request
/// - sends the number of a new version to the window
fn check_if_due(app: &AppHandle) {
    {
        let Some(state) = app.try_state::<LastCheck>() else {
            return;
        };
        let mut last = state.0.lock().unwrap_or_else(PoisonError::into_inner);
        let now = SystemTime::now();
        if !is_due(*last, now) {
            return;
        }
        *last = now;
    }
    match find(app) {
        Ok(Some(version)) => {
            if let Err(error) = app.emit(UPDATE_EVENT, version) {
                eprintln!("Failed to report a new version: {error}");
            }
        }
        Ok(None) => {}
        Err(error) => eprintln!("Failed to check for updates: {error:?}"),
    }
}

/// Runs a due check without blocking the window that receives the focus.
pub fn check_on_focus(app: &AppHandle) {
    let app = app.clone();
    spawn(move || check_if_due(&app));
}

/// Looks for new versions in the background.
///
/// - stores the time of the launch as the last check
/// - compares the system clock with the last check at every clock interval
pub fn watch(app: AppHandle) {
    app.manage(LastCheck(Mutex::new(SystemTime::now())));
    spawn(move || {
        loop {
            sleep(CLOCK_INTERVAL);
            check_if_due(&app);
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn checks_after_the_interval_and_after_a_clock_change() {
        let last = SystemTime::now();
        assert!(!is_due(last, last + CHECK_INTERVAL / 2));
        assert!(is_due(last, last + CHECK_INTERVAL));
        assert!(is_due(last, last - CLOCK_INTERVAL));
    }
}
