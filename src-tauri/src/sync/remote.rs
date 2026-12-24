//! @see https://github.com/rus-inozemtsev/dreva#api

use std::{
    collections::HashMap,
    sync::{Mutex, PoisonError},
};

use serde::{Deserialize, Serialize, de::DeserializeOwned};
use ureq::{
    Body,
    http::{Method, Response, header},
};

use crate::{api, error::AppError};

/// Largest number of notes whose contents one request returns.
pub const MAX_CONTENTS: usize = 20;

/// Largest length of a text that the server accepts, in UTF-16 units.
pub const MAX_LENGTH: usize = 500_000;

/// Path and version of a note on the server. The path has no extension.
#[derive(Debug, Clone, Deserialize)]
pub struct RemoteNote {
    pub id: String,
    pub path: String,
    pub version: i64,
}

/// All notes of the account.
#[derive(Debug, Clone)]
pub struct Manifest {
    pub user_id: String,
    pub notes: Vec<RemoteNote>,
}

/// Text of a note on the server.
#[derive(Debug, Clone, Deserialize)]
pub struct RemoteContent {
    pub id: String,
    pub content: String,
    pub version: i64,
}

/// Identifier and version of a new note.
#[derive(Debug, Deserialize)]
pub struct Created {
    pub id: String,
    pub version: i64,
}

/// Notes of the account on the server.
///
/// - a change of another version of a note fails with the error about a change
/// - a taken path fails with the error about an existing item
/// - a path that the server does not accept fails with the error about a name
pub trait Remote {
    /// Returns the paths and the versions of all notes.
    fn list(&self) -> Result<Manifest, AppError>;
    /// Returns the texts of notes. Skips the notes that do not exist.
    fn contents(&self, ids: &[String]) -> Result<Vec<RemoteContent>, AppError>;
    /// Creates a note.
    fn create(&self, path: &str, content: &str) -> Result<Created, AppError>;
    /// Saves a text and returns the new version.
    fn write(&self, id: &str, content: &str, version: i64) -> Result<i64, AppError>;
    /// Changes the path of a note.
    fn relocate(&self, id: &str, path: &str) -> Result<(), AppError>;
    /// Deletes a note.
    fn delete(&self, id: &str, version: i64) -> Result<(), AppError>;
}

/// Notes of the account of the signed-in user.
#[derive(Default)]
pub struct Service {
    latest: Mutex<Latest>,
}

/// Latest list of the notes. The server divides it into buckets.
#[derive(Default)]
struct Latest {
    /// Tag of the answer with the hashes of the buckets.
    tag: Option<String>,
    user_id: String,
    buckets: HashMap<String, Bucket>,
}

/// Part of the notes with its hash.
#[derive(Deserialize)]
struct Bucket {
    hash: String,
    notes: Vec<RemoteNote>,
}

/// Hashes of all buckets.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Hashes {
    user_id: String,
    buckets: HashMap<String, String>,
}

/// Version in an answer.
#[derive(Deserialize)]
struct Version {
    version: i64,
}

/// Sends a change and converts the statuses of the refusals to errors.
fn change(
    method: Method,
    path: &str,
    body: Option<&impl Serialize>,
) -> Result<Response<Body>, AppError> {
    let mut answer = api::call(method, path, None, body)?;
    match answer.status().as_u16() {
        200..=299 => Ok(answer),
        404 => Err(AppError::Changed),
        409 => {
            #[derive(Deserialize)]
            struct Refusal {
                error: String,
            }
            let refusal: Refusal = api::read(&mut answer)?;
            Err(if refusal.error == "note_exists" {
                AppError::Exists
            } else {
                AppError::Changed
            })
        }
        422 => Err(AppError::InvalidName),
        _ => Err(api::unexpected(&answer)),
    }
}

/// Sends a change and reads the answer.
fn change_and_read<T: DeserializeOwned>(
    method: Method,
    path: &str,
    body: &impl Serialize,
) -> Result<T, AppError> {
    api::read(&mut change(method, path, Some(body))?)
}

impl Remote for Service {
    /// Loads the hashes of the buckets and then only the buckets that have changed.
    fn list(&self) -> Result<Manifest, AppError> {
        #[derive(Serialize)]
        struct Request<'a> {
            keys: Vec<&'a String>,
        }
        let mut latest = self.latest.lock().unwrap_or_else(PoisonError::into_inner);
        let mut answer = api::call(
            Method::GET,
            "/sync/notes",
            latest.tag.as_deref(),
            None::<&()>,
        )?;
        match answer.status().as_u16() {
            304 => {}
            200 => {
                let tag = answer
                    .headers()
                    .get(header::ETAG)
                    .and_then(|tag| tag.to_str().ok())
                    .map(str::to_string);
                let Hashes { user_id, buckets } = api::read(&mut answer)?;
                if user_id != latest.user_id {
                    *latest = Latest::default();
                }
                latest.tag = None;
                latest.buckets.retain(|key, _| buckets.contains_key(key));
                let keys: Vec<&String> = buckets
                    .iter()
                    .filter(|(key, hash)| {
                        latest.buckets.get(*key).map(|bucket| &bucket.hash) != Some(*hash)
                    })
                    .map(|(key, _)| key)
                    .collect();
                if !keys.is_empty() {
                    let changed: HashMap<String, Option<Bucket>> =
                        change_and_read(Method::POST, "/sync/buckets", &Request { keys })?;
                    for (key, bucket) in changed {
                        match bucket {
                            Some(bucket) => latest.buckets.insert(key, bucket),
                            None => latest.buckets.remove(&key),
                        };
                    }
                }
                latest.tag = tag;
                latest.user_id = user_id;
            }
            _ => return Err(api::unexpected(&answer)),
        }
        Ok(Manifest {
            user_id: latest.user_id.clone(),
            notes: latest
                .buckets
                .values()
                .flat_map(|bucket| bucket.notes.iter().cloned())
                .collect(),
        })
    }

    fn contents(&self, ids: &[String]) -> Result<Vec<RemoteContent>, AppError> {
        #[derive(Serialize)]
        struct Request<'a> {
            ids: &'a [String],
        }
        change_and_read(Method::POST, "/sync/contents", &Request { ids })
    }

    fn create(&self, path: &str, content: &str) -> Result<Created, AppError> {
        #[derive(Serialize)]
        struct Request<'a> {
            path: &'a str,
            content: &'a str,
        }
        change_and_read(Method::POST, "/sync/notes", &Request { path, content })
    }

    fn write(&self, id: &str, content: &str, version: i64) -> Result<i64, AppError> {
        #[derive(Serialize)]
        struct Request<'a> {
            content: &'a str,
            version: i64,
        }
        let path = format!("/sync/notes/{id}/content");
        change_and_read(Method::PUT, &path, &Request { content, version })
            .map(|answer: Version| answer.version)
    }

    fn relocate(&self, id: &str, path: &str) -> Result<(), AppError> {
        #[derive(Serialize)]
        struct Request<'a> {
            path: &'a str,
        }
        change(
            Method::PUT,
            &format!("/sync/notes/{id}/path"),
            Some(&Request { path }),
        )
        .map(|_| ())
    }

    fn delete(&self, id: &str, version: i64) -> Result<(), AppError> {
        let path = format!("/sync/notes/{id}?version={version}");
        change(Method::DELETE, &path, None::<&()>).map(|_| ())
    }
}

#[cfg(test)]
mod tests {
    use std::fs;

    use super::*;
    use crate::{
        account::ACCOUNT,
        sync::{engine::Engine, store::Store},
        vault::Vault,
    };

    #[test]
    #[ignore = "needs an empty service and an auth server that signs in without a user"]
    fn synchronizes_two_folders_through_the_service() {
        ACCOUNT
            .sign_in("en", |page| {
                let page = page.to_string();
                std::thread::spawn(move || ureq::get(&page).call().unwrap());
                Ok::<_, AppError>(())
            })
            .unwrap();
        let folders = [tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap()];
        let vaults = folders
            .each_ref()
            .map(|folder| Vault::open(folder.path()).unwrap());
        let mut stores = [Store::in_memory(), Store::in_memory()];
        let services = [Service::default(), Service::default()];
        let mut sync = |index: usize| {
            Engine {
                vault: &vaults[index],
                store: &mut stores[index],
                remote: &services[index],
                discard: &|vault, path| Ok(fs::remove_file(vault.root.join(path))?),
            }
            .run(false)
            .unwrap()
        };
        let read = |index: usize, path: &str| vaults[index].read_exact(path).unwrap();
        let write = |index: usize, path: &str, text: &str| {
            fs::write(folders[index].path().join(path), text).unwrap();
        };

        for number in 0..30 {
            vaults[0]
                .place(&format!("Папка/й{number}"), &format!("{number}\r\n"))
                .unwrap();
        }
        sync(0);
        sync(1);
        assert_eq!(vaults[1].scan().unwrap().len(), 30);
        assert_eq!(read(1, "Папка/й7.md"), "7\r\n");

        write(0, "Папка/й7.md", "first");
        write(1, "Папка/й7.md", "second");
        sync(0);
        let report = sync(1);
        assert_eq!(report.conflicts, ["Папка/й7 (conflict).md"]);
        assert_eq!(read(1, "Папка/й7.md"), "first");

        vaults[1].relocate("Папка/й8.md", "Іншая/й8").unwrap();
        fs::remove_file(folders[1].path().join("Папка/й9.md")).unwrap();
        sync(1);
        ACCOUNT.expire_access_token(&ACCOUNT.access_token().unwrap());
        sync(0);
        assert_eq!(read(0, "Папка/й7 (conflict).md"), "second");
        assert_eq!(read(0, "Іншая/й8.md"), "8\r\n");
        assert_eq!(vaults[0].scan().unwrap().len(), 30);
        assert_eq!(sync(0), sync(1));
        ACCOUNT.sign_out().unwrap();
    }
}
