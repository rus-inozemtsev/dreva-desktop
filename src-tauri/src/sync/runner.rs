//! @see https://doc.rust-lang.org/std/sync/mpsc/index.html
//! @see https://v2.tauri.app/develop/calling-frontend/#event-system

use std::{
    path::{Path, PathBuf},
    sync::{
        Mutex, PoisonError,
        mpsc::{self, RecvTimeoutError, Sender},
    },
    thread,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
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
    account::ACCOUNT,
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
    /// The synchronization is running after an error or at the request of the user.
    Syncing,
    /// The latest synchronization has finished.
    Done { report: Report },
    /// The latest synchronization has failed.
    Failed { error: AppError },
}

/// State of the synchronization with the time of its latest success.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct State {
    #[serde(flatten)]
    status: Status,
    /// Time of the latest successful synchronization in milliseconds.
    synced_at: Option<i64>,
}

/// Synchronization in the background.
pub struct Syncer {
    sender: Sender<Signal>,
    state: Mutex<State>,
}

/// Returns the current time in milliseconds.
fn now() -> Option<i64> {
    let time = SystemTime::now().duration_since(UNIX_EPOCH).ok()?;
    i64::try_from(time.as_millis()).ok()
}

/// Requests and saves the name and the email of the signed-in user.
///
/// - logs a failure
/// - replaces the previous name and email, or deletes them after a failure
pub fn save_profile(app: &AppHandle) {
    let profile = ACCOUNT
        .request_profile()
        .inspect_err(|error| eprintln!("Failed to load the profile: {error:?}"))
        .ok();
    if let Err(error) = settings::change(app, |settings| settings.profile = profile) {
        eprintln!("Failed to save the profile: {error:?}");
    }
}

/// Deletes the name, the email and the time of the latest synchronization from this computer.
pub fn forget_account(app: &AppHandle) -> Result<(), AppError> {
    settings::change(app, |settings| settings.profile = None)?;
    if let Some(root) = settings::load(app).synced_folder {
        Store::open(&store_path(app, &root)?)?.save_synced_at(None)?;
    }
    app.state::<Syncer>()
        .change(app, |state| state.synced_at = None);
    Ok(())
}

/// Deletes the data about the user after the auth service has ended the sign-in.
fn forget_ended_sign_in(app: &AppHandle) {
    if settings::load(app).profile.is_some()
        && ACCOUNT.is_signed_in() == Ok(false)
        && let Err(error) = forget_account(app)
    {
        eprintln!("Failed to delete the profile: {error:?}");
    }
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
///
/// - reports the start at the request of the user or after an error
/// - synchronizes the notes
/// - saves the time if no deletions wait for a confirmation
/// - requests the name and the email of the user if they are not known
fn synchronize(
    app: &AppHandle,
    service: &Service,
    is_requested: bool,
    allows_deletions: bool,
) -> Result<Option<Report>, AppError> {
    let Ok(vault) = app.state::<CurrentVault>().get() else {
        return Ok(None);
    };
    if settings::load(app).synced_folder.as_ref() != Some(&vault.root) {
        return Ok(None);
    }
    let syncer = app.state::<Syncer>();
    let mut store = Store::open(&store_path(app, &vault.root)?)?;
    let synced_at = store.synced_at()?;
    syncer.change(app, |state| {
        state.synced_at = synced_at;
        if is_requested || !matches!(state.status, Status::Done { .. }) {
            state.status = Status::Syncing;
        }
    });
    let report = Engine {
        vault: &vault,
        store: &mut store,
        remote: service,
        discard: &Vault::trash,
    }
    .run(allows_deletions)?;
    if report.deletions.is_none() {
        let time = now();
        store.save_synced_at(time)?;
        syncer.change(app, |state| state.synced_at = time);
    }
    if settings::load(app).profile.is_none() {
        save_profile(app);
    }
    Ok(Some(report))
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
    /// - deletes the data about the user if the sign-in has ended
    pub fn start(app: AppHandle) -> Self {
        let (sender, receiver) = mpsc::channel();
        thread::spawn(move || {
            let service = Service::default();
            let mut next = Instant::now() + INTERVAL;
            let mut interval = INTERVAL;
            let mut allows_deletions = false;
            loop {
                let mut is_requested = true;
                match receiver.recv_timeout(next.saturating_duration_since(Instant::now())) {
                    Ok(Signal::Changed) => {
                        next = next.min(Instant::now() + CHANGE_DELAY);
                        continue;
                    }
                    Ok(Signal::Allow) => allows_deletions = true,
                    Ok(Signal::Run) => {}
                    Err(RecvTimeoutError::Timeout) => is_requested = false,
                    Err(RecvTimeoutError::Disconnected) => return,
                }
                let status = match synchronize(&app, &service, is_requested, allows_deletions) {
                    Ok(Some(report)) => {
                        interval = INTERVAL;
                        Status::Done { report }
                    }
                    Ok(None) => Status::Off,
                    Err(error) => {
                        eprintln!("The synchronization failed: {error:?}");
                        interval = (interval * 2).min(MAX_INTERVAL);
                        if error == AppError::SignedOut {
                            forget_ended_sign_in(&app);
                        }
                        Status::Failed { error }
                    }
                };
                allows_deletions = false;
                next = Instant::now() + interval;
                app.state::<Self>()
                    .change(&app, |state| state.status = status);
            }
        });
        Self {
            sender,
            state: Mutex::default(),
        }
    }

    /// Sends a signal to the thread.
    pub fn send(&self, signal: Signal) {
        let _ = self.sender.send(signal);
    }

    /// Returns the current state.
    pub fn state(&self) -> State {
        self.state
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }

    /// Changes the state and reports it to the windows.
    fn change(&self, app: &AppHandle, change: impl FnOnce(&mut State)) {
        let mut current = self.state.lock().unwrap_or_else(PoisonError::into_inner);
        let previous = current.clone();
        change(&mut current);
        if *current != previous
            && let Err(error) = app.emit(SYNC_EVENT, current.clone())
        {
            eprintln!("Failed to report the synchronization: {error}");
        }
    }
}
