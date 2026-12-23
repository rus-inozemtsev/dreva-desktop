//! @see https://unterwaditzer.net/2016/sync-algorithm.html

use std::collections::{BTreeMap, HashMap, HashSet};

use serde::Serialize;
use unicode_normalization::UnicodeNormalization;

use super::{
    remote::{MAX_CONTENTS, MAX_LENGTH, Manifest, Remote, RemoteContent, RemoteNote},
    store::{Record, Store},
};
use crate::{
    error::AppError,
    links::{file_name, is_table, split_extension, strip_extension},
    vault::{Vault, fold, hash},
};

/// Largest number of deletions that need no confirmation.
const FREE_DELETIONS: usize = 5;

/// Largest number of passes in one synchronization.
const MAX_PASSES: usize = 4;

/// Largest length of a name in a path from the server, in bytes.
const MAX_NAME_LENGTH: usize = 240;

/// Mark in the name of a file that keeps the local text after a conflict.
const CONFLICT_MARK: &str = "(conflict)";

/// Deletions that wait for a confirmation.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
pub struct Deletions {
    /// Number of files that would go to the Trash.
    pub local: usize,
    /// Number of notes that would disappear from the account.
    pub remote: usize,
}

/// Result of a synchronization.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
pub struct Report {
    /// Paths of the files that keep the local texts after conflicts.
    pub conflicts: Vec<String>,
    /// Paths of the files that cannot be synchronized.
    pub skipped: Vec<String>,
    /// Deletions that wait for a confirmation. While they exist, nothing is synchronized.
    pub deletions: Option<Deletions>,
}

/// File of the folder.
#[derive(Debug, Clone)]
struct LocalFile {
    path: String,
    /// Hash of the text. Nothing if the text cannot be synchronized.
    hash: Option<String>,
}

/// Returns the path of a file as the server keeps it. Only the paths of notes lose the extension.
fn to_remote(path: &str) -> String {
    strip_extension(path).nfc().collect()
}

/// Converts a path from the server to a path without the extension that is safe for the file system.
fn to_local(path: &str) -> String {
    path.split('/')
        .map(|name| {
            let mut name: String = name.chars().filter(|char| !char.is_control()).collect();
            if name.trim().is_empty() || name.starts_with('.') {
                name.insert(0, '_');
            }
            while name.len() > MAX_NAME_LENGTH {
                name.pop();
            }
            name
        })
        .collect::<Vec<_>>()
        .join("/")
}

/// Returns true if two paths without extensions lead to one place and have the same title.
fn is_same_place(first: &str, second: &str) -> bool {
    fold(first) == fold(second) && file_name(first) == file_name(second)
}

/// Synchronization of one folder.
pub struct Engine<'a, R: Remote> {
    pub vault: &'a Vault,
    pub store: &'a mut Store,
    pub remote: &'a R,
    /// Moves a file to the Trash.
    pub discard: &'a dyn Fn(&Vault, &str) -> Result<(), AppError>,
}

/// State of one pass.
struct Pass {
    files: BTreeMap<String, LocalFile>,
    notes: HashMap<String, RemoteNote>,
    report: Report,
    /// True if something has changed during the pass and another pass is needed.
    is_unsettled: bool,
}

impl Pass {
    /// Marks a file as one that cannot be synchronized.
    fn skip(&mut self, path: &str) {
        self.report.skipped.push(path.to_string());
    }
}

impl<R: Remote> Engine<'_, R> {
    /// Makes the folder and the account equal.
    ///
    /// - fails if the folder was synchronized with another account
    /// - repeats the pass while files or notes change during it
    /// - stops before many deletions unless they are allowed
    pub fn run(&mut self, allows_deletions: bool) -> Result<Report, AppError> {
        let mut conflicts = Vec::new();
        for number in 1.. {
            let pass = self.run_once(allows_deletions)?;
            conflicts.extend(pass.report.conflicts);
            if !pass.is_unsettled || number == MAX_PASSES {
                return Ok(Report {
                    conflicts,
                    ..pass.report
                });
            }
        }
        unreachable!()
    }

    /// Runs one pass.
    ///
    /// - reads the list of the account and the files of the folder
    /// - updates the notes that were synchronized before
    /// - joins or sends the new files
    /// - receives the new notes
    fn run_once(&mut self, allows_deletions: bool) -> Result<Pass, AppError> {
        let Manifest { user_id, notes } = self.remote.list()?;
        match self.store.user()? {
            Some(user) if user != user_id => return Err(AppError::OtherAccount),
            Some(_) => {}
            None => self.store.reset(&user_id)?,
        }
        let mut pass = Pass {
            files: self.scan()?,
            notes: notes
                .into_iter()
                .map(|note| (note.id.clone(), note))
                .collect(),
            report: Report::default(),
            is_unsettled: false,
        };
        let records = self.store.records()?;
        let places = find_places(&records, &pass.files);
        let deletions = count_deletions(&records, &places, &pass);
        let count = deletions.local.max(deletions.remote);
        if !allows_deletions && count > FREE_DELETIONS && count * 2 > records.len() {
            pass.report.deletions = Some(deletions);
            return Ok(pass);
        }

        let changed: Vec<String> = records
            .iter()
            .filter(|record| places.contains_key(&record.id))
            .filter_map(|record| pass.notes.get(&record.id).map(|note| (record, note)))
            .filter(|(record, note)| note.version != record.version)
            .map(|(record, _)| record.id.clone())
            .collect();
        for ids in changed.chunks(MAX_CONTENTS) {
            let mut contents = self.fetch(ids)?;
            for id in ids {
                let record = records.iter().find(|record| record.id == *id);
                if let Some(record) = record {
                    let file = pass.files.remove(&places[id]);
                    self.update(&mut pass, record, file, contents.remove(id))?;
                }
            }
        }
        let changed: HashSet<&String> = changed.iter().collect();
        for record in records.iter().filter(|item| !changed.contains(&item.id)) {
            let file = places
                .get(&record.id)
                .and_then(|path| pass.files.remove(path));
            self.update(&mut pass, record, file, None)?;
        }

        self.join_files(&mut pass)?;
        self.receive_notes(&mut pass)?;
        Ok(pass)
    }

    /// Reads the files of the folder with their hashes. Reuses the hashes of the files that have not changed.
    fn scan(&mut self) -> Result<BTreeMap<String, LocalFile>, AppError> {
        let known = self.store.hashes()?;
        let mut hashes = Vec::new();
        let mut files = BTreeMap::new();
        for file in self.vault.scan()? {
            let path = file.path;
            // The server would give a note with such a name the path of a table.
            let is_ambiguous = is_table(strip_extension(&path)) && !is_table(&path);
            let hash = file
                .state
                .filter(|_| !is_ambiguous)
                .and_then(|(modified, size)| {
                    let key = Store::hash_key(&path, modified, size);
                    let hash = match known.get(&key) {
                        Some(hash) => hash.clone(),
                        None => self.read(&path).ok()?.1,
                    };
                    hashes.push((path.clone(), modified, size, hash.clone()));
                    Some(hash)
                });
            files.insert(path.clone(), LocalFile { path, hash });
        }
        self.store.save_hashes(&hashes)?;
        Ok(files)
    }

    /// Reads a text with its hash. Fails if the server cannot keep the text.
    fn read(&self, path: &str) -> Result<(String, String), AppError> {
        let text = self.vault.read_exact(path)?;
        if text.contains('\0') || text.encode_utf16().count() > MAX_LENGTH {
            return Err(AppError::NotText);
        }
        let hash = hash(text.as_bytes());
        Ok((text, hash))
    }

    /// Loads the texts of notes from the server.
    fn fetch(&self, ids: &[String]) -> Result<HashMap<String, RemoteContent>, AppError> {
        let contents = self.remote.contents(ids)?;
        Ok(contents
            .into_iter()
            .map(|content| (content.id.clone(), content))
            .collect())
    }

    /// Synchronizes a note that was synchronized before.
    ///
    /// - deletes the note or the file if the other one was deleted and this one has not changed
    /// - forgets the record if the remaining one has changed, so that it is sent or received again
    /// - otherwise synchronizes the text and then the path
    fn update(
        &mut self,
        pass: &mut Pass,
        record: &Record,
        file: Option<LocalFile>,
        content: Option<RemoteContent>,
    ) -> Result<(), AppError> {
        let note = pass.notes.get(&record.id).cloned();
        let (file, note) = match (file, note) {
            (None, None) => return self.store.remove(&record.id),
            (None, Some(note)) => {
                if note.version == record.version {
                    match self.remote.delete(&note.id, note.version) {
                        Ok(()) => {
                            pass.notes.remove(&note.id);
                        }
                        Err(AppError::Changed) => pass.is_unsettled = true,
                        Err(error) => return Err(error),
                    }
                }
                return self.store.remove(&record.id);
            }
            (Some(file), None) => {
                if file.hash.as_ref() == Some(&record.hash) {
                    match self.read(&file.path) {
                        Ok((_, hash)) if hash == record.hash => {
                            (self.discard)(self.vault, &file.path)?;
                            self.vault.remove_empty_folders(&file.path);
                        }
                        _ => pass.is_unsettled = true,
                    }
                } else {
                    pass.files.insert(file.path.clone(), file);
                }
                return self.store.remove(&record.id);
            }
            (Some(file), Some(note)) => (file, note),
        };
        pass.notes.remove(&record.id);
        let Some(file_hash) = file.hash.clone() else {
            pass.skip(&file.path);
            return Ok(());
        };

        let mut record = record.clone();
        let is_moved_remotely = note.path != record.remote_path;
        if note.version != record.version {
            let Some(content) = content else {
                pass.is_unsettled = true;
                return Ok(());
            };
            let is_clean = file_hash == record.hash;
            if !self.accept(pass, &file, &file_hash, is_clean, &content)? {
                return Ok(());
            }
            record.version = content.version;
            record.hash = hash(content.content.as_bytes());
        } else if file_hash != record.hash {
            let Ok((text, hash)) = self.read(&file.path) else {
                pass.is_unsettled = true;
                return Ok(());
            };
            match self.remote.write(&note.id, &text, note.version) {
                Ok(version) => {
                    record.version = version;
                    record.hash = hash;
                }
                Err(AppError::Changed) => {
                    pass.is_unsettled = true;
                    return Ok(());
                }
                Err(AppError::InvalidName) => {
                    pass.skip(&file.path);
                    return Ok(());
                }
                Err(error) => return Err(error),
            }
        }
        record.path = file.path;
        self.store.save(&record)?;
        self.update_path(pass, record, &note, is_moved_remotely)
    }

    /// Synchronizes the path of a note. If both paths have changed, takes the path from the server.
    fn update_path(
        &mut self,
        pass: &mut Pass,
        mut record: Record,
        note: &RemoteNote,
        is_moved_remotely: bool,
    ) -> Result<(), AppError> {
        let wanted = to_local(&note.path);
        let current = to_remote(&record.path);
        record.remote_path = note.path.clone();
        if is_same_place(&current, &wanted) {
            return self.store.save(&record);
        }
        if is_moved_remotely {
            match self.vault.relocate(&record.path, &wanted) {
                Ok(path) => record.path = path,
                Err(error) => {
                    pass.is_unsettled = true;
                    eprintln!("Failed to move a note: {error:?}");
                    return Ok(());
                }
            }
            return self.store.save(&record);
        }
        match self.remote.relocate(&note.id, &current) {
            Ok(()) => record.remote_path = current,
            Err(AppError::Exists | AppError::Changed) => pass.is_unsettled = true,
            Err(AppError::InvalidName) => pass.skip(&record.path),
            Err(error) => return Err(error),
        }
        self.store.save(&record)
    }

    /// Puts a text from the server into a file. Returns false if the file has changed meanwhile.
    ///
    /// - does nothing if the texts are equal
    /// - keeps a local text that the server does not have in a new file
    fn accept(
        &self,
        pass: &mut Pass,
        file: &LocalFile,
        file_hash: &str,
        is_clean: bool,
        content: &RemoteContent,
    ) -> Result<bool, AppError> {
        if hash(content.content.as_bytes()) == file_hash {
            return Ok(true);
        }
        let copy = if is_clean {
            None
        } else {
            let Ok((text, hash)) = self.read(&file.path) else {
                pass.is_unsettled = true;
                return Ok(false);
            };
            if hash != file_hash {
                pass.is_unsettled = true;
                return Ok(false);
            }
            let (stem, extension) = split_extension(&file.path);
            let path = format!("{stem} {CONFLICT_MARK}{extension}");
            Some((self.vault.place(&path, &text)?, hash))
        };
        match self
            .vault
            .replace_exact(&file.path, &content.content, file_hash)
        {
            Ok(()) => {
                if let Some((path, hash)) = copy {
                    pass.report.conflicts.push(path.clone());
                    let hash = Some(hash);
                    pass.files.insert(path.clone(), LocalFile { path, hash });
                }
                Ok(true)
            }
            Err(error) => {
                if let Some((path, _)) = copy {
                    std::fs::remove_file(self.vault.root.join(path))?;
                }
                match error {
                    AppError::Changed | AppError::NotFound => {
                        pass.is_unsettled = true;
                        Ok(false)
                    }
                    error => Err(error),
                }
            }
        }
    }

    /// Synchronizes the files that have no records.
    ///
    /// - joins a file with a new note that has the same path
    /// - sends the other files to the server
    fn join_files(&mut self, pass: &mut Pass) -> Result<(), AppError> {
        let mut by_place: HashMap<String, String> = pass
            .notes
            .values()
            .map(|note| (fold(&to_local(&note.path)), note.id.clone()))
            .collect();
        while let Some((path, file)) = pass.files.pop_first() {
            let Some(file_hash) = file.hash.clone() else {
                pass.skip(&path);
                by_place
                    .remove(&fold(strip_extension(&path)))
                    .and_then(|id| pass.notes.remove(&id));
                continue;
            };
            let note = by_place
                .remove(&fold(strip_extension(&path)))
                .and_then(|id| pass.notes.remove(&id));
            if let Some(note) = note {
                let contents = self.fetch(std::slice::from_ref(&note.id))?;
                let Some(content) = contents.get(&note.id) else {
                    pass.is_unsettled = true;
                    continue;
                };
                if self.accept(pass, &file, &file_hash, false, content)? {
                    self.store.save(&Record {
                        id: note.id,
                        path,
                        remote_path: note.path,
                        version: content.version,
                        hash: hash(content.content.as_bytes()),
                    })?;
                }
                continue;
            }
            let Ok((text, hash)) = self.read(&path) else {
                pass.is_unsettled = true;
                continue;
            };
            let remote_path = to_remote(&path);
            match self.remote.create(&remote_path, &text) {
                Ok(created) => self.store.save(&Record {
                    id: created.id,
                    path,
                    remote_path,
                    version: created.version,
                    hash,
                })?,
                Err(AppError::Exists) => pass.is_unsettled = true,
                Err(AppError::InvalidName) => pass.skip(&path),
                Err(error) => return Err(error),
            }
        }
        Ok(())
    }

    /// Creates files for the notes that are only on the server.
    fn receive_notes(&mut self, pass: &mut Pass) -> Result<(), AppError> {
        let mut notes: Vec<RemoteNote> = pass.notes.drain().map(|(_, note)| note).collect();
        notes.sort_by(|a, b| (&a.path, &a.id).cmp(&(&b.path, &b.id)));
        for notes in notes.chunks(MAX_CONTENTS) {
            let ids: Vec<String> = notes.iter().map(|note| note.id.clone()).collect();
            let mut contents = self.fetch(&ids)?;
            for note in notes {
                let Some(content) = contents.remove(&note.id) else {
                    pass.is_unsettled = true;
                    continue;
                };
                let path = self.vault.place(&to_local(&note.path), &content.content)?;
                self.store.save(&Record {
                    id: note.id.clone(),
                    path,
                    remote_path: note.path.clone(),
                    version: content.version,
                    hash: hash(content.content.as_bytes()),
                })?;
            }
        }
        Ok(())
    }
}

/// Finds the current files of the records by the identifiers of the notes.
///
/// - takes the file with the path of the record
/// - otherwise takes a new file with the same text and the same name
/// - otherwise takes the only new file with the same text
fn find_places(records: &[Record], files: &BTreeMap<String, LocalFile>) -> HashMap<String, String> {
    let mut places = HashMap::new();
    let known: HashSet<&str> = records.iter().map(|record| record.path.as_str()).collect();
    let mut new_files: HashMap<&str, Vec<&str>> = HashMap::new();
    for file in files.values().filter(|file| !known.contains(&*file.path)) {
        if let Some(hash) = &file.hash {
            new_files.entry(hash).or_default().push(&file.path);
        }
    }
    let mut missing = Vec::new();
    for record in records {
        if files.contains_key(&record.path) {
            places.insert(record.id.clone(), record.path.clone());
        } else {
            missing.push(record);
        }
    }
    let empty = hash(b"");
    for needs_name in [true, false] {
        missing.retain(|record| {
            let Some(candidates) = new_files.get_mut(record.hash.as_str()) else {
                return true;
            };
            let position = if needs_name {
                candidates
                    .iter()
                    .position(|path| file_name(path) == file_name(&record.path))
            } else {
                (candidates.len() == 1 && record.hash != empty).then_some(0)
            };
            let Some(position) = position else {
                return true;
            };
            let path = candidates.swap_remove(position);
            places.insert(record.id.clone(), path.to_string());
            false
        });
    }
    places
}

/// Counts the files and the notes that a pass would delete.
fn count_deletions(records: &[Record], places: &HashMap<String, String>, pass: &Pass) -> Deletions {
    let mut deletions = Deletions::default();
    for record in records {
        let file = places.get(&record.id).and_then(|path| pass.files.get(path));
        match (file, pass.notes.get(&record.id)) {
            (Some(file), None) if file.hash.as_ref() == Some(&record.hash) => deletions.local += 1,
            (None, Some(note)) if note.version == record.version => deletions.remote += 1,
            _ => {}
        }
    }
    deletions
}

#[cfg(test)]
mod tests {
    use std::{cell::RefCell, fs};

    use super::*;
    use crate::sync::remote::Created;

    /// Server in memory.
    #[derive(Default)]
    struct Fake {
        notes: RefCell<BTreeMap<String, (String, String, i64)>>,
        count: RefCell<usize>,
        /// Number of requests after which the connection breaks.
        budget: RefCell<Option<usize>>,
    }

    impl Fake {
        fn spend(&self) -> Result<(), AppError> {
            match &mut *self.budget.borrow_mut() {
                Some(0) => Err(AppError::Offline),
                Some(left) => {
                    *left -= 1;
                    Ok(())
                }
                None => Ok(()),
            }
        }

        fn is_taken(&self, path: &str, id: &str) -> bool {
            self.notes
                .borrow()
                .iter()
                .any(|(key, note)| key != id && fold(&note.0) == fold(path))
        }
    }

    impl Remote for Fake {
        fn list(&self) -> Result<Manifest, AppError> {
            self.spend()?;
            Ok(Manifest {
                user_id: "ann".into(),
                notes: self
                    .notes
                    .borrow()
                    .iter()
                    .map(|(id, (path, _, version))| RemoteNote {
                        id: id.clone(),
                        path: path.clone(),
                        version: *version,
                    })
                    .collect(),
            })
        }

        fn contents(&self, ids: &[String]) -> Result<Vec<RemoteContent>, AppError> {
            self.spend()?;
            let notes = self.notes.borrow();
            Ok(ids
                .iter()
                .filter_map(|id| {
                    notes.get(id).map(|(_, content, version)| RemoteContent {
                        id: id.clone(),
                        content: content.clone(),
                        version: *version,
                    })
                })
                .collect())
        }

        fn create(&self, path: &str, content: &str) -> Result<Created, AppError> {
            self.spend()?;
            if self.is_taken(path, "") {
                return Err(AppError::Exists);
            }
            *self.count.borrow_mut() += 1;
            let id = format!("n{}", self.count.borrow());
            self.notes
                .borrow_mut()
                .insert(id.clone(), (path.into(), content.into(), 1));
            // The change is saved, but the answer may be lost.
            self.spend()?;
            Ok(Created { id, version: 1 })
        }

        fn write(&self, id: &str, content: &str, version: i64) -> Result<i64, AppError> {
            self.spend()?;
            let version = {
                let mut notes = self.notes.borrow_mut();
                let note = notes
                    .get_mut(id)
                    .filter(|note| note.2 == version)
                    .ok_or(AppError::Changed)?;
                note.1 = content.into();
                note.2 += 1;
                note.2
            };
            self.spend()?;
            Ok(version)
        }

        fn relocate(&self, id: &str, path: &str) -> Result<(), AppError> {
            self.spend()?;
            if self.is_taken(path, id) {
                return Err(AppError::Exists);
            }
            let mut notes = self.notes.borrow_mut();
            notes.get_mut(id).ok_or(AppError::Changed)?.0 = path.into();
            Ok(())
        }

        fn delete(&self, id: &str, version: i64) -> Result<(), AppError> {
            self.spend()?;
            let mut notes = self.notes.borrow_mut();
            if notes.get(id).is_some_and(|note| note.2 != version) {
                return Err(AppError::Changed);
            }
            notes.remove(id);
            Ok(())
        }
    }

    /// Computer with a folder.
    struct Device {
        folder: tempfile::TempDir,
        vault: Vault,
        store: Store,
    }

    impl Device {
        fn new() -> Self {
            let folder = tempfile::tempdir().unwrap();
            let vault = Vault::open(folder.path()).unwrap();
            Self {
                folder,
                vault,
                store: Store::in_memory(),
            }
        }

        fn sync_with(&mut self, remote: &Fake, allows: bool) -> Result<Report, AppError> {
            Engine {
                vault: &self.vault,
                store: &mut self.store,
                remote,
                discard: &|vault, path| Ok(fs::remove_file(vault.root.join(path))?),
            }
            .run(allows)
        }

        fn sync(&mut self, remote: &Fake) -> Report {
            self.sync_with(remote, false).unwrap()
        }

        fn put(&self, path: &str, text: &str) {
            let full = self.folder.path().join(path);
            fs::create_dir_all(full.parent().unwrap()).unwrap();
            fs::write(full, text).unwrap();
        }

        fn delete(&self, path: &str) {
            fs::remove_file(self.folder.path().join(path)).unwrap();
        }

        fn files(&self) -> BTreeMap<String, String> {
            self.vault
                .scan()
                .unwrap()
                .into_iter()
                .map(|file| {
                    let text = self.vault.read_exact(&file.path).unwrap();
                    (file.path, text)
                })
                .collect()
        }
    }

    fn pairs(items: &[(&str, &str)]) -> BTreeMap<String, String> {
        items
            .iter()
            .map(|(path, text)| (path.to_string(), text.to_string()))
            .collect()
    }

    #[test]
    fn sends_and_receives_changes() {
        let remote = Fake::default();
        let (mut a, mut b) = (Device::new(), Device::new());
        a.put("x/Лён.md", "one\r\n");
        a.put("Два.md", "two");
        a.sync(&remote);
        b.sync(&remote);
        assert_eq!(b.files(), a.files());

        b.put("x/Лён.md", "changed");
        fs::rename(
            b.folder.path().join("Два.md"),
            b.folder.path().join("x/Тры.md"),
        )
        .unwrap();
        b.sync(&remote);
        a.sync(&remote);
        assert_eq!(
            a.files(),
            pairs(&[("x/Лён.md", "changed"), ("x/Тры.md", "two")])
        );
        assert_eq!(remote.notes.borrow().len(), 2);

        a.delete("x/Лён.md");
        a.sync(&remote);
        b.sync(&remote);
        assert_eq!(b.files(), pairs(&[("x/Тры.md", "two")]));
    }

    #[test]
    fn keeps_both_texts_after_a_conflict() {
        let remote = Fake::default();
        let (mut a, mut b) = (Device::new(), Device::new());
        a.put("n.md", "base");
        a.sync(&remote);
        b.sync(&remote);
        a.put("n.md", "from a");
        b.put("n.md", "from b");
        a.put("t.base", "views: 1");
        b.put("t.base", "views: 2");
        a.sync(&remote);
        let report = b.sync(&remote);
        assert_eq!(report.conflicts, ["n (conflict).md", "t (conflict).base"]);
        a.sync(&remote);
        let expected = pairs(&[
            ("n (conflict).md", "from b"),
            ("n.md", "from a"),
            ("t (conflict).base", "views: 2"),
            ("t.base", "views: 1"),
        ]);
        assert_eq!(a.files(), expected);
        assert_eq!(b.files(), expected);
    }

    #[test]
    fn prefers_a_change_to_a_deletion() {
        let remote = Fake::default();
        let (mut a, mut b) = (Device::new(), Device::new());
        a.put("n.md", "base");
        a.put("m.md", "base m");
        a.sync(&remote);
        b.sync(&remote);
        a.delete("n.md");
        a.put("m.md", "changed m");
        b.put("n.md", "changed n");
        b.delete("m.md");
        a.sync(&remote);
        b.sync(&remote);
        a.sync(&remote);
        let expected = pairs(&[("m.md", "changed m"), ("n.md", "changed n")]);
        assert_eq!(a.files(), expected);
        assert_eq!(b.files(), expected);
    }

    #[test]
    fn joins_folders_that_already_have_files() {
        let remote = Fake::default();
        let (mut a, mut b) = (Device::new(), Device::new());
        a.put("same.md", "same");
        a.put("n.md", "a");
        b.put("same.md", "same");
        b.put("n.md", "b");
        a.sync(&remote);
        b.sync(&remote);
        a.sync(&remote);
        assert_eq!(a.files(), b.files());
        assert_eq!(a.files().len(), 3);
    }

    #[test]
    fn stops_before_many_deletions() {
        let remote = Fake::default();
        let mut a = Device::new();
        for number in 0..10 {
            a.put(&format!("{number}.md"), &number.to_string());
        }
        a.sync(&remote);
        for number in 0..10 {
            a.delete(&format!("{number}.md"));
        }
        let deletions = a.sync(&remote).deletions.unwrap();
        assert_eq!(deletions.remote, 10);
        assert_eq!(remote.notes.borrow().len(), 10);
        a.sync_with(&remote, true).unwrap();
        assert!(remote.notes.borrow().is_empty());

        a.put("n.md", "n");
        a.store.reset("bob").unwrap();
        let result = a.sync_with(&remote, false);
        assert!(matches!(result, Err(AppError::OtherAccount)));
    }

    #[test]
    fn keeps_unsafe_paths_inside_the_folder() {
        let remote = Fake::default();
        for path in ["../../out", ".hidden", "a//b", "..", "ok/\u{7}"] {
            remote.create(path, path).unwrap();
        }
        let mut a = Device::new();
        a.sync(&remote);
        assert_eq!(a.files().len(), 5);
        let before = a.files();
        a.sync(&remote);
        assert_eq!(a.files(), before);
    }

    #[test]
    fn skips_files_that_the_server_cannot_keep() {
        let remote = Fake::default();
        let mut a = Device::new();
        a.put("n.md", "good");
        a.sync(&remote);
        fs::write(a.folder.path().join("n.md"), [0xff, 0xfe]).unwrap();
        a.put("zero.md", "a\0b");
        a.put("table.base.md", "text");
        let report = a.sync(&remote);
        assert_eq!(report.skipped, ["n.md", "table.base.md", "zero.md"]);
        assert_eq!(remote.notes.borrow().len(), 1);
    }

    /// Runs random changes on several computers and checks that no text disappears.
    ///
    /// - each change adds a unique mark to a text
    /// - only the user removes marks, by deleting a file
    /// - connections break at random moments
    #[test]
    fn never_loses_text_and_converges() {
        for seed in 1..=60_u64 {
            let mut state = seed.wrapping_mul(0x9E37_79B9_7F4A_7C15);
            let mut random = |limit: usize| {
                state ^= state << 13;
                state ^= state >> 7;
                state ^= state << 17;
                (state >> 33) as usize % limit
            };
            let remote = Fake::default();
            let mut devices = [Device::new(), Device::new(), Device::new()];
            let mut marks = HashSet::new();
            let folders = ["", "a/", "a/b/", "C/"];
            for step in 0..60 {
                let index = random(3);
                let paths: Vec<String> = devices[index].files().into_keys().collect();
                let path = (!paths.is_empty()).then(|| paths[random(paths.len())].clone());
                let new_path = format!("{}{}.md", folders[random(4)], random(6));
                let device = &mut devices[index];
                match (random(9), path) {
                    (0 | 1, _) => {
                        if !device.folder.path().join(&new_path).exists() {
                            let mark = format!("<{step}>");
                            device.put(&new_path, &mark);
                            marks.insert(mark);
                        }
                    }
                    (2 | 3, Some(path)) => {
                        let mark = format!("<{step}>");
                        let text = device.files()[&path].clone() + &mark;
                        device.put(&path, &text);
                        marks.insert(mark);
                    }
                    (4, Some(path)) => {
                        let text = device.files()[&path].clone();
                        marks.retain(|mark| !text.contains(mark.as_str()));
                        device.delete(&path);
                    }
                    (5, Some(path)) => {
                        let target = device.folder.path().join(&new_path);
                        if !target.exists() {
                            fs::create_dir_all(target.parent().unwrap()).unwrap();
                            fs::rename(device.folder.path().join(path), target).unwrap();
                        }
                    }
                    (6, _) => {
                        *remote.budget.borrow_mut() = Some(random(8));
                        let _ = device.sync_with(&remote, true);
                        *remote.budget.borrow_mut() = None;
                    }
                    _ => {
                        device.sync_with(&remote, true).unwrap();
                    }
                }
            }
            for _ in 0..6 {
                for device in &mut devices {
                    device.sync_with(&remote, true).unwrap();
                }
            }
            let texts: String = devices[0].files().into_values().collect();
            for mark in &marks {
                assert!(texts.contains(mark.as_str()), "seed {seed} lost {mark}");
            }
            let contents = |device: &Device| {
                let mut texts: Vec<String> = device.files().into_values().collect();
                texts.sort();
                texts
            };
            for device in &devices[1..] {
                assert_eq!(contents(&devices[0]), contents(device), "seed {seed}");
            }
            assert_eq!(remote.notes.borrow().len(), devices[0].files().len());
        }
    }
}
