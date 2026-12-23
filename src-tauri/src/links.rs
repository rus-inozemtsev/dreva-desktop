//! @see https://help.obsidian.md/links
//! @see https://docs.rs/unicode-normalization/latest/unicode_normalization/

use std::{collections::HashMap, ops::Range};

use unicode_normalization::UnicodeNormalization;

/// Extension of a file with a note.
const EXTENSION: &str = ".md";

/// Extension of a file with a table.
const TABLE_EXTENSION: &str = ".base";

/// Link between notes.
#[derive(Debug, Clone, PartialEq)]
pub struct Link {
    /// Name or path of the note without spaces around it.
    pub target: String,
    /// Position of the target in the text.
    pub range: Range<usize>,
}

/// Returns the text without the given extension.
fn strip<'a>(path: &'a str, extension: &str) -> &'a str {
    path.len()
        .checked_sub(extension.len())
        .and_then(|index| path.split_at_checked(index))
        .filter(|(_, end)| end.eq_ignore_ascii_case(extension))
        .map_or(path, |(start, _)| start)
}

/// Returns the text without the extension of a note.
pub fn strip_extension(path: &str) -> &str {
    strip(path, EXTENSION)
}

/// Returns true if the path has the extension of a table.
pub fn is_table(path: &str) -> bool {
    strip(path, TABLE_EXTENSION).len() < path.len()
}

/// Divides a path into the part before the extension and the extension. A path without an extension belongs to a note.
pub fn split_extension(path: &str) -> (&str, &str) {
    for extension in [EXTENSION, TABLE_EXTENSION] {
        let stem = strip(path, extension);
        if stem.len() < path.len() {
            return (stem, extension);
        }
    }
    (path, EXTENSION)
}

/// Returns true if the path has the extension of a note.
pub fn is_note(path: &str) -> bool {
    strip_extension(path).len() < path.len()
}

/// Returns the last part of a path.
pub fn file_name(path: &str) -> &str {
    path.rsplit('/').next().unwrap_or(path)
}

/// Converts a path or a target to the form in which they are compared.
fn normalize(path: &str) -> String {
    strip_extension(path.trim_start_matches('/'))
        .nfc()
        .collect::<String>()
        .to_lowercase()
}

/// Blanks the inline code of a line and keeps the length of the line.
pub fn mask_code(line: &str) -> Vec<u8> {
    let mut bytes = line.as_bytes().to_vec();
    let mut start = 0;
    while let Some(open) = line[start..].find('`').map(|index| start + index) {
        let ticks = line[open..]
            .bytes()
            .take_while(|byte| *byte == b'`')
            .count();
        let mut position = open + ticks;
        let mut close = None;
        while let Some(next) = line[position..].find('`').map(|index| position + index) {
            let length = line[next..]
                .bytes()
                .take_while(|byte| *byte == b'`')
                .count();
            position = next + length;
            if length == ticks {
                close = Some(position);
                break;
            }
        }
        start = close.unwrap_or(open + ticks);
        if let Some(end) = close {
            bytes[open..end].fill(b'`');
        }
    }
    bytes
}

/// Finds the links of one line and adds them to the list. The offset is the position of the line in the text.
fn find_in_line(line: &str, offset: usize, links: &mut Vec<Link>) {
    let bytes = mask_code(line);
    let mut index = 0;
    while index + 1 < bytes.len() {
        if &bytes[index..index + 2] != b"[[" {
            index += 1;
            continue;
        }
        let start = index + 2;
        let is_target = |byte: &u8| !b"[]|#".contains(byte);
        let end = start
            + bytes[start..]
                .iter()
                .take_while(|byte| is_target(byte))
                .count();
        let is_rest = |byte: &u8| !b"[]".contains(byte);
        let close = end + bytes[end..].iter().take_while(|byte| is_rest(byte)).count();
        let target = line[start..end].trim();
        if bytes[close..].starts_with(b"]]") && !target.is_empty() {
            let from = start + line[start..end].len() - line[start..end].trim_start().len();
            links.push(Link {
                target: target.to_string(),
                range: offset + from..offset + from + target.len(),
            });
            index = close + 2;
        } else {
            index += 1;
        }
    }
}

/// Calls the function for each line outside blocks of code, with the position of the line in the text.
pub fn visit_lines(text: &str, mut visit: impl FnMut(&str, usize)) {
    let mut offset = 0;
    let mut fence: Option<(char, usize)> = None;
    for line in text.split_inclusive('\n') {
        let trimmed = line.trim_start();
        let mark = trimmed.chars().next().unwrap_or(' ');
        let length = trimmed.chars().take_while(|char| *char == mark).count();
        let is_fence = matches!(mark, '`' | '~') && length >= 3;
        match fence {
            Some((open, size)) => {
                if is_fence && mark == open && length >= size && trimmed[length..].trim().is_empty()
                {
                    fence = None;
                }
            }
            None if is_fence && !(mark == '`' && trimmed[length..].contains('`')) => {
                fence = Some((mark, length));
            }
            None => visit(line, offset),
        }
        offset += line.len();
    }
}

/// Finds the links of a text.
///
/// - skips blocks of code
/// - skips inline code
pub fn find(text: &str) -> Vec<Link> {
    let mut links = Vec::new();
    visit_lines(text, |line, offset| find_in_line(line, offset, &mut links));
    links
}

/// Notes by the names and the paths that lead to them.
pub struct Index {
    paths: HashMap<String, String>,
    names: HashMap<String, Vec<String>>,
}

impl Index {
    /// Builds the index. With equal names, the note with the shortest path comes first.
    pub fn new<'a>(notes: impl IntoIterator<Item = &'a String>) -> Self {
        let mut paths = HashMap::new();
        let mut names: HashMap<String, Vec<String>> = HashMap::new();
        for note in notes {
            let key = normalize(note);
            names
                .entry(file_name(&key).to_string())
                .or_default()
                .push(note.clone());
            paths.insert(key, note.clone());
        }
        for notes in names.values_mut() {
            notes.sort_by_key(|note| (note.matches('/').count(), note.clone()));
        }
        Self { paths, names }
    }

    /// Finds the note to which a target leads.
    ///
    /// - looks for the full path
    /// - otherwise looks for a note with this name whose path ends with the target
    pub fn resolve(&self, target: &str) -> Option<&String> {
        let key = normalize(target);
        if let Some(note) = self.paths.get(&key).filter(|_| key.contains('/')) {
            return Some(note);
        }
        let ending = format!("/{key}");
        self.names
            .get(file_name(&key))?
            .iter()
            .find(|note| !key.contains('/') || normalize(note).ends_with(&ending))
    }
}

/// Updates the links of a text after notes have moved.
///
/// - finds the links that led to the moved notes
/// - keeps a link with a name as a name and a link with a path as a path
/// - returns nothing if no link needs a change
pub fn update(text: &str, index: &Index, moved: &HashMap<String, String>) -> Option<String> {
    let mut result = String::with_capacity(text.len());
    let mut position = 0;
    for link in find(text) {
        let Some(new_path) = index.resolve(&link.target).and_then(|old| moved.get(old)) else {
            continue;
        };
        let has_path = link.target.contains('/');
        let new_target = if has_path {
            strip_extension(new_path)
        } else {
            strip_extension(file_name(new_path))
        };
        if normalize(new_target) == normalize(&link.target) {
            continue;
        }
        result.push_str(&text[position..link.range.start]);
        result.push_str(new_target);
        position = link.range.end;
    }
    if position == 0 {
        return None;
    }
    result.push_str(&text[position..]);
    Some(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn targets(text: &str) -> Vec<String> {
        find(text).into_iter().map(|link| link.target).collect()
    }

    fn notes(paths: &[&str]) -> Vec<String> {
        paths.iter().map(ToString::to_string).collect()
    }

    #[test]
    fn finds_links_outside_code() {
        let text = "[[Лён]] and [[ Мак |red]] [[A#B|c]]\n`[[no]]` ``a ` [[no]]`` [[yes]]\n```md\n[[no]]\n```\n[[]] [[a\nb]] [[end]]";
        assert_eq!(targets(text), ["Лён", "Мак", "A", "yes", "end"]);
        assert_eq!(targets("[[[x]] ` [[y]]"), ["x", "y"]);
        assert_eq!(targets("```\r\n[[no]]\r\n```\r\n[[yes]]\r\n"), ["yes"]);
    }

    #[test]
    fn resolves_names_and_paths() {
        let notes = notes(&["b/Note.md", "Note.md", "a/b/Other.md", "Йод.md"]);
        let index = Index::new(&notes);
        assert_eq!(index.resolve("note").unwrap(), "Note.md");
        assert_eq!(index.resolve("b/note.md").unwrap(), "b/Note.md");
        assert_eq!(index.resolve("b/Other").unwrap(), "a/b/Other.md");
        assert_eq!(index.resolve("И\u{306}од").unwrap(), "Йод.md");
        assert!(index.resolve("c/Note").is_none());
        assert!(index.resolve("missing").is_none());
    }

    #[test]
    fn updates_only_links_to_moved_notes() {
        let notes = notes(&["Old.md", "a/Deep.md"]);
        let index = Index::new(&notes);
        let moved = HashMap::from([
            ("Old.md".to_string(), "New.md".to_string()),
            ("a/Deep.md".to_string(), "b/Deep.md".to_string()),
        ]);
        assert_eq!(
            update(
                "[[old#H|t]] `[[Old]]` [[a/Deep]] [[Deep]] [[x]]\r\n",
                &index,
                &moved
            )
            .unwrap(),
            "[[New#H|t]] `[[Old]]` [[b/Deep]] [[Deep]] [[x]]\r\n"
        );
        assert!(update("[[Deep]] [[x]]", &index, &moved).is_none());
    }
}
