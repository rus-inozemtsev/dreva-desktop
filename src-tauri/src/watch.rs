//! @see https://docs.rs/notify/latest/notify/

use std::{path::Path, sync::mpsc, thread, time::Duration};

use notify::{Event, RecommendedWatcher, RecursiveMode, Watcher};

use crate::error::AppError;

/// Time without changes after which they are reported.
const QUIET_TIME: Duration = Duration::from_millis(150);

/// Largest number of changes that are reported together.
const MAX_BATCH: usize = 1000;

/// Returns true if a path has no hidden part inside the folder.
fn is_visible(root: &Path, path: &Path) -> bool {
    path.strip_prefix(root)
        .unwrap_or(path)
        .iter()
        .all(|part| !part.as_encoded_bytes().starts_with(b"."))
}

/// Watches a folder while the returned watcher exists.
///
/// - skips changes of hidden files
/// - joins changes that follow one another
/// - calls the function after them
pub fn start(
    root: &Path,
    report: impl Fn() + Send + 'static,
) -> Result<RecommendedWatcher, AppError> {
    let (sender, receiver) = mpsc::channel::<()>();
    let folder = root.to_path_buf();
    let mut watcher = notify::recommended_watcher(move |result: notify::Result<Event>| {
        let is_relevant = result.map_or(true, |event| {
            !event.kind.is_access()
                && (event.paths.is_empty()
                    || event.paths.iter().any(|path| is_visible(&folder, path)))
        });
        if is_relevant {
            let _ = sender.send(());
        }
    })
    .map_err(AppError::other)?;
    watcher
        .watch(root, RecursiveMode::Recursive)
        .map_err(AppError::other)?;
    thread::spawn(move || {
        while receiver.recv().is_ok() {
            let mut count = 1;
            while count < MAX_BATCH && receiver.recv_timeout(QUIET_TIME).is_ok() {
                count += 1;
            }
            report();
        }
    });
    Ok(watcher)
}
