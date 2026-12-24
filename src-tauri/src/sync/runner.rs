//! @see https://doc.rust-lang.org/std/sync/mpsc/index.html
//! @see https://v2.tauri.app/develop/calling-frontend/#event-system

use std::{
    path::{Path, PathBuf},
    sync::{
        Mutex, PoisonError,
        mpsc::{self, RecvTimeoutError, Sender},
    },
    thread,
    time::{Duration, Instant},
};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};

use super::{
    engine::{Engine, Report},
    remote::{Remote, Service},
    store::Store,
};
use crate::{
    CurrentVault,
    error::AppError,
    settings,
    vault::{Vault, hash},
};

/// Event about a change of the state of the synchronization.
const SYNC_EVENT: &str = "sync-changed";

/// Time between a change of a file and the synchronization.
const CHANGE_DELAY: Duration = Duration::from_secs(2);

/// Time between synchronizations without local changes.
const INTERVAL: Duration = Duration::from_secs(30);

/// Longest time between attempts after errors.
const MAX_INTERVAL: Duration = Duration::from_secs(300);

/// Reason to synchronize.
pub enum Signal {
    /// The user or the app asks for it.
    Run,
    /// A file has changed.
    Changed,
    /// The user allows the deletions that wait for a confirmation.
    Allow,
}

/// State of the synchronization for the window.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase", tag = "state")]
pub enum Status {
    /// The open folder is not synchronized.
    #[default]
    Off,
    /// The synchronization is running for the first time after the start.
    Syncing,
    /// The latest synchronization has finished.
    Done { report: Report },
    /// The latest synchronization has failed.
    Failed { error: AppError },
}

/// Synchronization in the background.
pub struct Syncer {
    sender: Sender<Signal>,
    status: Mutex<Status>,
}

/// Returns the folder with the states of the synchronization.
pub fn store_folder(app: &AppHandle) -> Result<PathBuf, AppError> {
    let folder = app.path().app_data_dir().map_err(AppError::other)?;
    Ok(folder.join("sync"))
}

/// Returns the path of the database with the state of the synchronization of a folder.
fn store_path(app: &AppHandle, root: &Path) -> Result<PathBuf, AppError> {
    let name = &hash(root.as_os_str().as_encoded_bytes())[..32];
    Ok(store_folder(app)?.join(format!("{name}.sqlite")))
}

/// Synchronizes the open folder. Returns nothing if the synchronization of the folder is off.
fn synchronize(
    app: &AppHandle,
    service: &Service,
    allows_deletions: bool,
) -> Result<Option<Report>, AppError> {
    let Ok(vault) = app.state::<CurrentVault>().get() else {
        return Ok(None);
    };
    if settings::load(app).synced_folder.as_ref() != Some(&vault.root) {
        return Ok(None);
    }
    let syncer = app.state::<Syncer>();
    if !matches!(syncer.status(), Status::Done { .. }) {
        syncer.set_status(app, Status::Syncing);
    }
    let mut store = Store::open(&store_path(app, &vault.root)?)?;
    Engine {
        vault: &vault,
        store: &mut store,
        remote: service,
        discard: &Vault::trash,
    }
    .run(allows_deletions)
    .map(Some)
}

/// Starts to synchronize the open folder with the account of the user.
///
/// - forgets the previous synchronization, so that the notes are joined and nothing is deleted
/// - remembers the folder
/// - starts the synchronization
pub fn enable(app: &AppHandle) -> Result<(), AppError> {
    let vault = app.state::<CurrentVault>().get()?;
    let user = Service::default().list()?.user_id;
    settings::change(app, |settings| settings.synced_folder = None)?;
    Store::open(&store_path(app, &vault.root)?)?.reset(&user)?;
    settings::change(app, |settings| {
        settings.synced_folder = Some(vault.root.clone());
    })?;
    app.state::<Syncer>().send(Signal::Run);
    Ok(())
}

impl Syncer {
    /// Starts the thread that synchronizes the folder.
    ///
    /// - synchronizes on a signal, after changes of files and at intervals
    /// - makes the interval longer after each error in a row
    pub fn start(app: AppHandle) -> Self {
        let (sender, receiver) = mpsc::channel();
        thread::spawn(move || {
            let service = Service::default();
            let mut next = Instant::now() + INTERVAL;
            let mut interval = INTERVAL;
            let mut allows_deletions = false;
            loop {
                match receiver.recv_timeout(next.saturating_duration_since(Instant::now())) {
                    Ok(Signal::Changed) => {
                        next = next.min(Instant::now() + CHANGE_DELAY);
                        continue;
                    }
                    Ok(Signal::Allow) => allows_deletions = true,
                    Ok(Signal::Run) | Err(RecvTimeoutError::Timeout) => {}
                    Err(RecvTimeoutError::Disconnected) => return,
                }
                let status = match synchronize(&app, &service, allows_deletions) {
                    Ok(Some(report)) => {
                        interval = INTERVAL;
                        Status::Done { report }
                    }
                    Ok(None) => Status::Off,
                    Err(error) => {
                        eprintln!("The synchronization failed: {error:?}");
                        interval = (interval * 2).min(MAX_INTERVAL);
                        Status::Failed { error }
                    }
                };
                allows_deletions = false;
                next = Instant::now() + interval;
                app.state::<Self>().set_status(&app, status);
            }
        });
        Self {
            sender,
            status: Mutex::default(),
        }
    }

    /// Sends a signal to the thread.
    pub fn send(&self, signal: Signal) {
        let _ = self.sender.send(signal);
    }

    /// Returns the current state.
    pub fn status(&self) -> Status {
        self.status
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    /// Saves a new state and reports it to the windows.
    fn set_status(&self, app: &AppHandle, status: Status) {
        let mut current = self.status.lock().unwrap_or_else(PoisonError::into_inner);
        if *current != status {
            *current = status.clone();
            if let Err(error) = app.emit(SYNC_EVENT, status) {
                eprintln!("Failed to report the synchronization: {error}");
            }
        }
    }
}
