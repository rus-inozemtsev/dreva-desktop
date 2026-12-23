//! @see https://docs.rs/tauri/latest/tauri/path/struct.PathResolver.html

use std::{fs, path::PathBuf};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::error::AppError;

/// Name of the file with the settings.
const FILE_NAME: &str = "settings.json";

/// Settings of the app.
#[derive(Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Settings {
    /// Folder that was open last.
    pub folder: Option<PathBuf>,
}

/// Returns the path of the file with the settings.
fn file_path(app: &AppHandle) -> Result<PathBuf, AppError> {
    let folder = app.path().app_config_dir().map_err(AppError::other)?;
    Ok(folder.join(FILE_NAME))
}

/// Reads the settings. Without a readable file, returns the default ones.
pub fn load(app: &AppHandle) -> Settings {
    file_path(app)
        .ok()
        .and_then(|path| fs::read(path).ok())
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default()
}

/// Saves the settings.
pub fn store(app: &AppHandle, settings: &Settings) -> Result<(), AppError> {
    let path = file_path(app)?;
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder)?;
    }
    fs::write(path, serde_json::to_vec(settings).map_err(AppError::other)?)?;
    Ok(())
}
