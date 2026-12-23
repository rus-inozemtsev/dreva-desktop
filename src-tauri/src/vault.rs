//! @see https://doc.rust-lang.org/std/fs/index.html
//! @see https://developer.apple.com/documentation/foundation/filemanager/trashitem(at:resultingitemurl:)

use std::{
    collections::HashMap,
    fs::{self, File, OpenOptions},
    io::Write,
    path::{Component, Path, PathBuf},
    sync::{Mutex, PoisonError},
    time::SystemTime,
};

use objc2_foundation::{NSFileManager, NSString, NSURL};
use serde::Serialize;
use sha2::{Digest, Sha256};
use unicode_normalization::UnicodeNormalization;

use crate::{
    error::AppError,
    links::{self, Index},
};

/// Largest size of a note in bytes.
const MAX_SIZE: u64 = 10 * 1024 * 1024;

/// Largest length of a name in bytes, with a reserve for the extension and a number.
const MAX_NAME_LENGTH: usize = 240;

/// End of the name of a file that iCloud Drive keeps only on its servers.
const CLOUD_EXTENSION: &str = ".icloud";

/// Characters that a new name cannot have, because links or file systems use them.
const RESERVED: &[char] = &['[', ']', '|', '#', '^', '/', '\\', ':'];

/// Extensions of the pictures that notes can show.
const PICTURES: &[&str] = &["png", "jpg", "jpeg", "gif", "webp", "svg", "avif", "heic"];

/// Number of characters around a found word in an excerpt.
const EXCERPT_LENGTH: usize = 80;

/// Largest number of search results.
const MAX_RESULTS: usize = 100;

/// Contents of the folder. The paths are relative to it.
#[derive(Debug, Default, Serialize)]
pub struct Contents {
    pub folders: Vec<String>,
    pub notes: Vec<String>,
    pub tables: Vec<String>,
    pub pictures: Vec<String>,
}

/// Text of a note.
#[derive(Debug, Serialize)]
pub struct Note {
    pub content: String,
    /// Hash of the file.
    pub version: String,
}

/// Search result.
#[derive(Debug, Serialize)]
pub struct Found {
    pub path: String,
    pub excerpt: String,
}

/// Targets of the links of a file, with the state of the file for which they are valid.
struct CachedLinks {
    modified: SystemTime,
    size: u64,
    targets: Vec<String>,
}

/// File with a note, found by a scan of the folder.
#[derive(Debug)]
pub struct ScannedFile {
    pub path: String,
    /// Time of the last change and size. Nothing if the contents are not on this computer.
    pub state: Option<(SystemTime, u64)>,
}

/// Folder with notes.
pub struct Vault {
    pub root: PathBuf,
    cache: Mutex<HashMap<String, CachedLinks>>,
}

/// Returns the hash of the contents of a file.
pub fn hash(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

/// Returns true if all line breaks of a text are CRLF.
fn is_crlf(text: &str) -> bool {
    let breaks = text.matches('\n').count();
    breaks > 0 && text.matches("\r\n").count() == breaks && text.matches('\r').count() == breaks
}

/// Joins a relative folder and a name.
fn join(folder: &str, name: &str) -> String {
    if folder.is_empty() {
        name.to_string()
    } else {
        format!("{folder}/{name}")
    }
}

/// Returns the path of a file, with a number after the first attempt. A path without an extension belongs to a note.
fn numbered(path: &str, number: usize) -> String {
    let (stem, extension) = links::split_extension(path);
    if number == 1 {
        format!("{stem}{extension}")
    } else {
        format!("{stem} {number}{extension}")
    }
}

/// Checks that a new name works as a file name and in links.
fn check_name(name: &str) -> Result<(), AppError> {
    let is_valid = !name.trim().is_empty()
        && name.trim() == name
        && !name.starts_with('.')
        && name.len() <= MAX_NAME_LENGTH
        && !name.contains(RESERVED)
        && !name.contains(char::is_control);
    is_valid.then_some(()).ok_or(AppError::InvalidName)
}

/// Reads a UTF-8 file of a limited size.
fn read_text(path: &Path) -> Result<String, AppError> {
    if fs::metadata(path)?.len() > MAX_SIZE {
        return Err(AppError::NotText);
    }
    String::from_utf8(fs::read(path)?).map_err(|_| AppError::NotText)
}

/// Replaces the contents of a file.
///
/// - copies the file with its attributes to a hidden file in the same folder
/// - writes the new contents to the copy
/// - checks that the original still has the expected hash
/// - puts the copy in the place of the original
fn replace(path: &Path, bytes: &[u8], version: &str) -> Result<(), AppError> {
    let path = path.canonicalize()?;
    let folder = path.parent().ok_or(AppError::NotFound)?;
    let mut suffix = [0; 8];
    getrandom::fill(&mut suffix).map_err(AppError::other)?;
    let copy = folder.join(format!(".dreva-{}.tmp", &hash(&suffix)[..16]));
    let result = (|| {
        fs::copy(&path, &copy)?;
        let mut file = OpenOptions::new().write(true).truncate(true).open(&copy)?;
        file.write_all(bytes)?;
        file.sync_all()?;
        if hash(&fs::read(&path)?) != version {
            return Err(AppError::Changed);
        }
        fs::rename(&copy, &path)?;
        Ok(())
    })();
    if result.is_err() {
        let _ = fs::remove_file(&copy);
    }
    result
}

/// Converts a text to the form in which the search compares it.
pub fn fold(text: &str) -> String {
    text.nfc().collect::<String>().to_lowercase()
}

/// Returns true if two paths lead to the same file.
fn is_same(first: &Path, second: &Path) -> bool {
    use std::os::unix::fs::MetadataExt;
    match (fs::symlink_metadata(first), fs::symlink_metadata(second)) {
        (Ok(first), Ok(second)) => first.dev() == second.dev() && first.ino() == second.ino(),
        _ => false,
    }
}

/// Builds an excerpt around the first found word.
fn excerpt(text: &str, words: &[String]) -> String {
    let line = text
        .lines()
        .find(|line| {
            let line = fold(line);
            words.iter().any(|word| line.contains(word))
        })
        .or_else(|| text.lines().find(|line| !line.trim().is_empty()))
        .unwrap_or_default()
        .trim();
    let lower = fold(line);
    let position = words
        .iter()
        .filter_map(|word| lower.find(word))
        .min()
        .map_or(0, |index| lower[..index].chars().count());
    let start = position.saturating_sub(EXCERPT_LENGTH / 2);
    let part: String = line.chars().skip(start).take(EXCERPT_LENGTH * 2).collect();
    if start > 0 {
        format!("…{part}")
    } else {
        part
    }
}

impl Vault {
    /// Opens a folder.
    pub fn open(path: &Path) -> Result<Self, AppError> {
        let root = path.canonicalize()?;
        fs::read_dir(&root)?;
        Ok(Self {
            root,
            cache: Mutex::default(),
        })
    }

    /// Converts a relative path to a full one. Rejects a path that leads out of the folder.
    fn full_path(&self, path: &str) -> Result<PathBuf, AppError> {
        let relative = Path::new(path);
        let is_inside = relative
            .components()
            .all(|part| matches!(part, Component::Normal(_)));
        if is_inside {
            Ok(self.root.join(relative))
        } else {
            Err(AppError::NotFound)
        }
    }

    /// Returns the full path of an existing file or folder. Rejects the opened folder itself.
    pub fn item_path(&self, path: &str) -> Result<PathBuf, AppError> {
        if path.is_empty() {
            return Err(AppError::NotFound);
        }
        let full = self.full_path(path)?;
        fs::symlink_metadata(&full)?;
        Ok(full)
    }

    /// Lists the folders, the notes and the pictures.
    ///
    /// - skips hidden items and links to folders
    /// - skips folders that cannot be read
    /// - sorts the paths without regard to case
    pub fn list(&self) -> Contents {
        let mut contents = Contents::default();
        self.collect("", &mut contents);
        for paths in [
            &mut contents.folders,
            &mut contents.notes,
            &mut contents.tables,
            &mut contents.pictures,
        ] {
            paths.sort_by_cached_key(|path| links::strip_extension(path).to_lowercase());
        }
        contents
    }

    /// Adds the contents of a folder and its subfolders to the list.
    fn collect(&self, folder: &str, contents: &mut Contents) {
        let Ok(entries) = fs::read_dir(self.root.join(folder)) else {
            return;
        };
        for entry in entries.flatten() {
            let Ok(name) = entry.file_name().into_string() else {
                continue;
            };
            let Ok(kind) = entry.file_type() else {
                continue;
            };
            if name.starts_with('.') {
                continue;
            }
            let path = join(folder, &name);
            if kind.is_dir() {
                self.collect(&path, contents);
                contents.folders.push(path);
            } else if !entry.path().is_file() {
                continue;
            } else if links::is_note(&name) {
                contents.notes.push(path);
            } else if links::is_table(&name) {
                contents.tables.push(path);
            } else if name
                .rsplit_once('.')
                .is_some_and(|(_, end)| PICTURES.contains(&end.to_lowercase().as_str()))
            {
                contents.pictures.push(path);
            }
        }
    }

    /// Lists all files with notes and tables. Unlike the list, fails if a part of the folder cannot be read.
    ///
    /// - includes the files that iCloud Drive keeps only on its servers
    pub fn scan(&self) -> Result<Vec<ScannedFile>, AppError> {
        let mut files = Vec::new();
        self.scan_folder("", true, &mut files)?;
        Ok(files)
    }

    /// Lists the files with notes and tables. Skips the folders that cannot be read.
    pub fn scan_readable(&self) -> Vec<ScannedFile> {
        let mut files = Vec::new();
        if let Err(error) = self.scan_folder("", false, &mut files) {
            eprintln!("Failed to read the folder: {error:?}");
        }
        files
    }

    /// Adds the files of a folder and its subfolders to the list.
    fn scan_folder(
        &self,
        folder: &str,
        is_strict: bool,
        files: &mut Vec<ScannedFile>,
    ) -> Result<(), AppError> {
        let is_scanned = |name: &str| links::is_note(name) || links::is_table(name);
        for entry in fs::read_dir(self.root.join(folder))? {
            let entry = entry?;
            let Ok(name) = entry.file_name().into_string() else {
                continue;
            };
            if let Some(name) = name
                .strip_prefix('.')
                .and_then(|name| name.strip_suffix(CLOUD_EXTENSION))
                .filter(|name| is_scanned(name))
            {
                files.push(ScannedFile {
                    path: join(folder, name),
                    state: None,
                });
            }
            if name.starts_with('.') {
                continue;
            }
            let path = join(folder, &name);
            if entry.file_type()?.is_dir() {
                match self.scan_folder(&path, is_strict, files) {
                    Err(error) if is_strict => return Err(error),
                    _ => {}
                }
            } else if is_scanned(&name)
                && let Ok(data) = fs::metadata(entry.path())
                && data.is_file()
            {
                files.push(ScannedFile {
                    path,
                    state: Some((data.modified()?, data.len())),
                });
            }
        }
        Ok(())
    }

    /// Reads the exact text of a note.
    pub fn read_exact(&self, path: &str) -> Result<String, AppError> {
        read_text(&self.item_path(path)?)
    }

    /// Replaces the exact text of a note. Fails if the file differs from the given version.
    pub fn replace_exact(&self, path: &str, text: &str, version: &str) -> Result<(), AppError> {
        replace(&self.item_path(path)?, text.as_bytes(), version)
    }

    /// Creates a note with its folders and returns its path. Adds a number to a taken name.
    pub fn place(&self, stem: &str, text: &str) -> Result<String, AppError> {
        let mut number = 1;
        loop {
            let path = numbered(stem, number);
            match self.restore(&path, text) {
                Ok(_) => return Ok(path),
                Err(AppError::Exists) => number += 1,
                Err(error) => return Err(error),
            }
        }
    }

    /// Moves a note, creates the folders of its new path and returns the path. Adds a number to a taken name.
    pub fn relocate(&self, path: &str, stem: &str) -> Result<String, AppError> {
        let source = self.item_path(path)?;
        let mut number = 1;
        loop {
            let new_path = numbered(stem, number);
            let target = self.full_path(&new_path)?;
            if let Some(folder) = target.parent() {
                fs::create_dir_all(folder)?;
            }
            if fs::symlink_metadata(&target).is_err() || is_same(&source, &target) {
                fs::rename(&source, &target)?;
                self.remove_empty_folders(path);
                return Ok(new_path);
            }
            number += 1;
        }
    }

    /// Removes the folders around a path that have no files.
    pub fn remove_empty_folders(&self, path: &str) {
        let mut folder = Path::new(path).parent();
        while let Some(path) = folder.filter(|path| !path.as_os_str().is_empty()) {
            if fs::remove_dir(self.root.join(path)).is_err() {
                break;
            }
            folder = path.parent();
        }
    }

    /// Reads a note. CRLF line breaks are converted to LF.
    pub fn read(&self, path: &str) -> Result<Note, AppError> {
        let text = read_text(&self.item_path(path)?)?;
        let version = hash(text.as_bytes());
        let content = if is_crlf(&text) {
            text.replace("\r\n", "\n")
        } else {
            text
        };
        Ok(Note { content, version })
    }

    /// Saves the text of a note and returns its new version.
    ///
    /// - fails if the file differs from the given version
    /// - keeps CRLF line breaks if the file has them
    pub fn write(&self, path: &str, content: &str, version: &str) -> Result<String, AppError> {
        let full = self.item_path(path)?;
        let current = read_text(&full)?;
        if hash(current.as_bytes()) != version {
            return Err(AppError::Changed);
        }
        let text = if is_crlf(&current) {
            content.replace('\n', "\r\n")
        } else {
            content.to_string()
        };
        replace(&full, text.as_bytes(), version)?;
        Ok(hash(text.as_bytes()))
    }

    /// Creates a file for a note whose file has disappeared and returns its version.
    pub fn restore(&self, path: &str, content: &str) -> Result<String, AppError> {
        let full = self.full_path(path)?;
        if let Some(folder) = full.parent() {
            fs::create_dir_all(folder)?;
        }
        File::create_new(&full)?.write_all(content.as_bytes())?;
        Ok(hash(content.as_bytes()))
    }

    /// Creates a note and returns its path. Adds a number to a taken name.
    pub fn create(&self, folder: &str, title: &str, content: &str) -> Result<String, AppError> {
        self.create_file(folder, title, ".md", content)
    }

    /// Creates a table and returns its path. Adds a number to a taken name.
    pub fn create_table(
        &self,
        folder: &str,
        title: &str,
        content: &str,
    ) -> Result<String, AppError> {
        self.create_file(folder, title, ".base", content)
    }

    /// Creates a file and returns its path. Adds a number to a taken name.
    fn create_file(
        &self,
        folder: &str,
        title: &str,
        extension: &str,
        content: &str,
    ) -> Result<String, AppError> {
        check_name(title)?;
        let mut number = 1;
        loop {
            let path = join(folder, &numbered(&format!("{title}{extension}"), number));
            match File::create_new(self.full_path(&path)?) {
                Ok(mut file) => {
                    file.write_all(content.as_bytes())?;
                    return Ok(path);
                }
                Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => number += 1,
                Err(error) => return Err(error.into()),
            }
        }
    }

    /// Creates a folder and returns its path.
    pub fn create_folder(&self, parent: &str, name: &str) -> Result<String, AppError> {
        check_name(name)?;
        let path = join(parent, name);
        fs::create_dir(self.full_path(&path)?)?;
        Ok(path)
    }

    /// Returns the new paths of the notes that move together with a note or a folder.
    fn moved_notes(&self, from: &str, to: &str, notes: &[String]) -> HashMap<String, String> {
        let prefix = format!("{from}/");
        notes
            .iter()
            .filter_map(|note| {
                let end = if note == from {
                    ""
                } else {
                    &note[note.strip_prefix(&prefix).map(|_| from.len())?..]
                };
                Some((note.clone(), format!("{to}{end}")))
            })
            .collect()
    }

    /// Finds the notes whose links change after a move, with their new texts and old versions.
    fn find_updates(&self, from: &str, to: &str) -> Vec<(String, String, String)> {
        let notes = self.list().notes;
        let index = Index::new(&notes);
        let moved = self.moved_notes(from, to, &notes);
        notes
            .iter()
            .filter_map(|note| {
                let text = read_text(&self.root.join(note)).ok()?;
                let updated = links::update(&text, &index, &moved)?;
                let path = moved.get(note).unwrap_or(note).clone();
                Some((path, updated, hash(text.as_bytes())))
            })
            .collect()
    }

    /// Returns the number of notes whose links change after a move.
    pub fn count_updates(&self, from: &str, to: &str) -> usize {
        self.find_updates(from, to).len()
    }

    /// Renames or moves a note or a folder.
    ///
    /// - checks a new name and that the new path is free
    /// - moves the file or the folder
    /// - updates the links to the moved notes if it is asked to
    pub fn rename(&self, from: &str, to: &str, updates_links: bool) -> Result<(), AppError> {
        let source = self.item_path(from)?;
        let target = self.full_path(to)?;
        let name = links::file_name(to);
        if name != links::file_name(from) {
            check_name(links::split_extension(name).0)?;
        }
        if to.starts_with(&format!("{from}/")) {
            return Err(AppError::InvalidName);
        }
        if fs::symlink_metadata(&target).is_ok() && !is_same(&source, &target) {
            return Err(AppError::Exists);
        }
        let updates = if updates_links {
            self.find_updates(from, to)
        } else {
            Vec::new()
        };
        fs::rename(source, target)?;
        for (path, text, version) in updates {
            if let Err(error) = replace(&self.root.join(&path), text.as_bytes(), &version) {
                eprintln!("Failed to update the links of a note: {error:?}");
            }
        }
        Ok(())
    }

    /// Moves a note or a folder to the Trash.
    pub fn trash(&self, path: &str) -> Result<(), AppError> {
        let full = self.item_path(path)?;
        let text = full.to_str().ok_or(AppError::NotFound)?;
        let url = NSURL::fileURLWithPath(&NSString::from_str(text));
        NSFileManager::defaultManager()
            .trashItemAtURL_resultingItemURL_error(&url, None)
            .map_err(|error| AppError::other(error.localizedDescription()))
    }

    /// Finds the notes whose name and text contain all words of a query. Matches in names come first.
    pub fn search(&self, query: &str) -> Vec<Found> {
        let words: Vec<String> = fold(query).split_whitespace().map(String::from).collect();
        let mut found: Vec<(bool, Found)> = Vec::new();
        for path in self.list().notes {
            let name = fold(links::strip_extension(&path));
            let text = read_text(&self.root.join(&path)).unwrap_or_default();
            let lower = fold(&text);
            if words
                .iter()
                .all(|word| name.contains(word) || lower.contains(word))
            {
                let is_text_only = !words
                    .iter()
                    .all(|word| links::file_name(&name).contains(word));
                let excerpt = excerpt(&text, &words);
                found.push((is_text_only, Found { path, excerpt }));
            }
        }
        found.sort_by_key(|(is_text_only, _)| *is_text_only);
        found
            .into_iter()
            .map(|(_, found)| found)
            .take(MAX_RESULTS)
            .collect()
    }

    /// Returns the notes that link to a note.
    ///
    /// - reads the links of the files that have changed since the previous call
    /// - compares the notes to which the links lead with the given one
    pub fn backlinks(&self, path: &str) -> Vec<String> {
        let notes = self.list().notes;
        let index = Index::new(&notes);
        let mut cache = self.cache.lock().unwrap_or_else(PoisonError::into_inner);
        cache.retain(|note, _| notes.contains(note));
        notes
            .iter()
            .filter(|note| {
                let full = self.root.join(note);
                let Ok((modified, size)) = fs::metadata(&full)
                    .and_then(|data| data.modified().map(|modified| (modified, data.len())))
                else {
                    return false;
                };
                let is_valid = cache
                    .get(*note)
                    .is_some_and(|entry| entry.modified == modified && entry.size == size);
                if !is_valid {
                    let text = read_text(&full).unwrap_or_default();
                    let targets = links::find(&text)
                        .into_iter()
                        .map(|link| link.target)
                        .collect();
                    let entry = CachedLinks {
                        modified,
                        size,
                        targets,
                    };
                    cache.insert((*note).clone(), entry);
                }
                *note != path
                    && cache[*note]
                        .targets
                        .iter()
                        .any(|target| index.resolve(target).is_some_and(|found| found == path))
            })
            .cloned()
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use std::{os::unix::fs::PermissionsExt, process::Command};

    use super::*;

    fn vault() -> (tempfile::TempDir, Vault) {
        let folder = tempfile::tempdir().unwrap();
        let vault = Vault::open(folder.path()).unwrap();
        (folder, vault)
    }

    fn put(vault: &Vault, path: &str, text: &str) {
        let full = vault.root.join(path);
        fs::create_dir_all(full.parent().unwrap()).unwrap();
        fs::write(full, text).unwrap();
    }

    fn get(vault: &Vault, path: &str) -> String {
        fs::read_to_string(vault.root.join(path)).unwrap()
    }

    #[test]
    fn lists_only_visible_notes_and_pictures() {
        let (_folder, vault) = vault();
        for path in [
            "b.md",
            "A.MD",
            "x/c.md",
            "x/p.PNG",
            "x/t.txt",
            ".obsidian/n.md",
            ".h.md",
        ] {
            put(&vault, path, "");
        }
        std::os::unix::fs::symlink(&vault.root, vault.root.join("loop")).unwrap();
        let contents = vault.list();
        assert_eq!(contents.notes, ["A.MD", "b.md", "x/c.md"]);
        assert_eq!(contents.folders, ["x"]);
        assert_eq!(contents.pictures, ["x/p.PNG"]);
    }

    #[test]
    fn keeps_line_breaks_and_the_byte_order_mark() {
        let (_folder, vault) = vault();
        put(&vault, "crlf.md", "\u{feff}a\r\nb\r\n");
        put(&vault, "mixed.md", "a\r\nb\nc\rd");
        let note = vault.read("crlf.md").unwrap();
        assert_eq!(note.content, "\u{feff}a\nb\n");
        vault
            .write("crlf.md", "\u{feff}a\nb\nc\n", &note.version)
            .unwrap();
        assert_eq!(get(&vault, "crlf.md"), "\u{feff}a\r\nb\r\nc\r\n");
        let note = vault.read("mixed.md").unwrap();
        assert_eq!(note.content, "a\r\nb\nc\rd");
        vault
            .write("mixed.md", "a\r\nb\nc\rd!", &note.version)
            .unwrap();
        assert_eq!(get(&vault, "mixed.md"), "a\r\nb\nc\rd!");
    }

    #[test]
    fn does_not_overwrite_changes_from_outside() {
        let (_folder, vault) = vault();
        put(&vault, "a.md", "one");
        let note = vault.read("a.md").unwrap();
        put(&vault, "a.md", "outside");
        assert!(matches!(
            vault.write("a.md", "mine", &note.version),
            Err(AppError::Changed)
        ));
        assert_eq!(get(&vault, "a.md"), "outside");
        fs::remove_file(vault.root.join("a.md")).unwrap();
        assert!(matches!(
            vault.write("a.md", "mine", &note.version),
            Err(AppError::NotFound)
        ));
        vault.restore("a.md", "mine").unwrap();
        assert!(matches!(
            vault.restore("a.md", "again"),
            Err(AppError::Exists)
        ));
        assert_eq!(get(&vault, "a.md"), "mine");
        assert_eq!(fs::read_dir(&vault.root).unwrap().count(), 1);
    }

    #[test]
    fn keeps_the_attributes_of_a_file() {
        let (_folder, vault) = vault();
        put(&vault, "a.md", "one");
        let full = vault.root.join("a.md");
        fs::set_permissions(&full, fs::Permissions::from_mode(0o640)).unwrap();
        let xattr = |args: &[&str]| {
            let output = Command::new("/usr/bin/xattr")
                .args(args)
                .arg(&full)
                .output()
                .unwrap();
            String::from_utf8(output.stdout).unwrap()
        };
        xattr(&["-w", "by.plotno.test", "tag"]);
        let created = fs::metadata(&full).unwrap().created().unwrap();
        std::thread::sleep(std::time::Duration::from_millis(20));
        let note = vault.read("a.md").unwrap();
        let version = vault.write("a.md", "two", &note.version).unwrap();
        assert_eq!(version, vault.read("a.md").unwrap().version);
        let data = fs::metadata(&full).unwrap();
        assert_eq!(data.permissions().mode() & 0o777, 0o640);
        assert_eq!(data.created().unwrap(), created);
        assert_eq!(xattr(&["-p", "by.plotno.test"]).trim(), "tag");
    }

    #[test]
    fn writes_through_a_link_and_rejects_other_files() {
        let (_folder, vault) = vault();
        put(&vault, ".real/a.md", "one");
        std::os::unix::fs::symlink(".real/a.md", vault.root.join("a.md")).unwrap();
        let note = vault.read("a.md").unwrap();
        vault.write("a.md", "two", &note.version).unwrap();
        assert!(vault.root.join("a.md").is_symlink());
        assert_eq!(get(&vault, ".real/a.md"), "two");
        fs::write(vault.root.join("b.md"), [0xff, 0xfe, 0]).unwrap();
        assert!(matches!(vault.read("b.md"), Err(AppError::NotText)));
        assert!(vault.read("../a.md").is_err());
        assert!(vault.read("/etc/hosts").is_err());
        assert!(vault.trash("").is_err());
    }

    #[test]
    fn creates_notes_with_free_names() {
        let (_folder, vault) = vault();
        assert_eq!(vault.create("", "Лён", "a").unwrap(), "Лён.md");
        assert_eq!(vault.create("", "Лён", "b").unwrap(), "Лён 2.md");
        assert_eq!(get(&vault, "Лён.md"), "a");
        for name in ["", " a", ".a", "a/b", "a#b", "a:b"] {
            assert!(matches!(
                vault.create("", name, ""),
                Err(AppError::InvalidName)
            ));
        }
        assert_eq!(vault.create_folder("", "x").unwrap(), "x");
        assert!(matches!(
            vault.create_folder("", "x"),
            Err(AppError::Exists)
        ));
        assert_eq!(vault.create("x", "n", "").unwrap(), "x/n.md");
    }

    #[test]
    fn renames_and_updates_links() {
        let (_folder, vault) = vault();
        put(&vault, "Old.md", "self [[Old]]");
        put(&vault, "x/a.md", "[[old|t]]\r\n`[[Old]]`\r\n");
        put(&vault, "x/b.md", "[[x/a]] [[a]]");
        put(&vault, "Taken.md", "");
        assert_eq!(vault.count_updates("Old.md", "New.md"), 2);
        assert!(matches!(
            vault.rename("Old.md", "Taken.md", true),
            Err(AppError::Exists)
        ));
        vault.rename("Old.md", "New.md", true).unwrap();
        assert_eq!(get(&vault, "New.md"), "self [[New]]");
        assert_eq!(get(&vault, "x/a.md"), "[[New|t]]\r\n`[[Old]]`\r\n");
        vault.rename("x", "y", true).unwrap();
        assert_eq!(get(&vault, "y/b.md"), "[[y/a]] [[a]]");
        assert!(vault.rename("y", "y/z", false).is_err());
        vault.rename("New.md", "new.md", false).unwrap();
        assert!(vault.list().notes.contains(&"new.md".to_string()));
    }

    #[test]
    fn searches_and_finds_backlinks() {
        let (_folder, vault) = vault();
        put(&vault, "Лён.md", "Сіняя кветка");
        put(&vault, "x/Поле.md", "Тут расце [[лён]] і Кветка");
        let paths: Vec<_> = vault
            .search("кветка")
            .into_iter()
            .map(|found| found.path)
            .collect();
        assert_eq!(paths, ["x/Поле.md", "Лён.md"]);
        assert_eq!(vault.search("лён")[0].path, "Лён.md");
        assert!(vault.search("лён мак").is_empty());
        assert_eq!(vault.backlinks("Лён.md"), ["x/Поле.md"]);
        put(&vault, "x/Поле.md", "без спасылак");
        assert!(vault.backlinks("Лён.md").is_empty());
    }
}
