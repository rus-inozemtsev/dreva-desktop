//! @see https://docs.rs/rusqlite/latest/rusqlite/
//! @see https://www.sqlite.org/lang_datefunc.html
//! @see https://docs.rs/saphyr/latest/saphyr/
//! @see https://obsidian.md/help/properties

use std::{
    collections::{HashMap, HashSet},
    fs,
    path::Path,
    time::{SystemTime, UNIX_EPOCH},
};

use rusqlite::{Connection, params, params_from_iter, types::Value as Parameter};
use saphyr::{LoadableYamlNode, Scalar, Yaml};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

use crate::{
    error::AppError,
    links::{self, file_name, strip_extension},
    vault::{Vault, fold},
};

/// Number that changes together with the tables of the index.
const SCHEMA_VERSION: i64 = 1;

/// Tables of the index.
const SCHEMA: &str = "
    create table notes (
        id integer primary key,
        path text not null unique,
        name text not null,
        basename text not null,
        folder text not null,
        ext text not null,
        size integer not null,
        ctime real not null,
        mtime real not null,
        state integer not null,
        sort text not null,
        front text not null
    );
    create table props (
        note integer not null,
        name text not null,
        position integer not null,
        label text not null,
        is_list integer not null,
        kind integer not null,
        number real,
        text text,
        sort text,
        primary key (note, name, position)
    ) without rowid;
    create index props_number on props (name, kind, number);
    create index props_text on props (name, kind, text);
    create table tags (
        note integer not null,
        tag text not null,
        primary key (tag, note)
    ) without rowid;
    create index tags_note on tags (note);
";

/// Kind of a property without a value.
const EMPTY: i64 = 0;
/// Kind of a number.
const NUMBER: i64 = 1;
/// Kind of a boolean value.
const BOOLEAN: i64 = 2;
/// Kind of a text.
const TEXT: i64 = 3;
/// Kind of a date.
const DATE: i64 = 4;

/// Place from which a property comes.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Scope {
    File,
    Note,
}

/// Property of a file or a note.
#[derive(Debug, Clone, Deserialize)]
pub struct Property {
    pub scope: Scope,
    pub name: String,
}

/// Value with which a property is compared.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", tag = "type", content = "value")]
pub enum Literal {
    Number(f64),
    Boolean(bool),
    Text(String),
    /// Local date and time in the ISO 8601 format.
    Date(String),
}

/// Comparison of a property with a value.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Operator {
    Equal,
    Less,
    LessOrEqual,
    Greater,
    GreaterOrEqual,
}

/// Part of a text in which a search looks for a value.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Place {
    Anywhere,
    Start,
    End,
}

/// Condition for notes.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", tag = "type")]
pub enum Filter {
    And {
        filters: Vec<Filter>,
    },
    Or {
        filters: Vec<Filter>,
    },
    Not {
        filter: Box<Filter>,
    },
    Compare {
        property: Property,
        operator: Operator,
        value: Literal,
    },
    /// A list has the value, or a text has it at the given place.
    Contains {
        property: Property,
        value: Literal,
        place: Place,
    },
    IsEmpty {
        property: Property,
    },
    HasProperty {
        name: String,
    },
    HasTag {
        tag: String,
    },
    InFolder {
        folder: String,
    },
}

/// Order of notes by one property.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Order {
    pub property: Property,
    pub is_descending: bool,
}

/// Request for a table.
#[derive(Debug, Clone, Deserialize)]
pub struct Query {
    pub filter: Filter,
    pub sort: Vec<Order>,
    pub columns: Vec<Property>,
    pub limit: u32,
}

/// Note with the values of the requested properties.
#[derive(Debug, PartialEq, Serialize)]
pub struct Row {
    pub path: String,
    pub values: Vec<Value>,
}

/// Part of a table.
#[derive(Debug, Serialize)]
pub struct Rows {
    pub rows: Vec<Row>,
    /// Number of all notes that satisfy the filter.
    pub total: u32,
}

/// Property that occurs in the notes.
#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KnownProperty {
    pub name: String,
    pub kind: &'static str,
    pub is_list: bool,
}

/// Properties and tags of all notes of a folder. It is built from the files and can be built again.
pub struct Index {
    connection: Connection,
}

/// SQL condition with its parameters.
struct Condition {
    sql: String,
    parameters: Vec<Parameter>,
}

/// Returns the properties block at the start of a text and the text after it.
fn split_front(text: &str) -> Option<(&str, &str)> {
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);
    let start = text.find('\n')? + 1;
    if text[..start].trim_end() != "---" {
        return None;
    }
    let mut position = start;
    for line in text[start..].split_inclusive('\n') {
        let end = position + line.len();
        if line.trim_end() == "---" {
            return Some((&text[start..position], &text[end..]));
        }
        position = end;
    }
    None
}

/// Converts a scalar of YAML to JSON.
fn convert_scalar(scalar: &Scalar) -> Value {
    match scalar {
        Scalar::Null => Value::Null,
        Scalar::Boolean(value) => Value::from(*value),
        Scalar::Integer(value) => Value::from(*value),
        Scalar::FloatingPoint(value) => Value::from(value.into_inner()),
        Scalar::String(value) => Value::from(value.as_ref()),
    }
}

/// Converts a value of YAML to JSON.
fn convert(yaml: &Yaml) -> Value {
    match yaml {
        Yaml::Value(scalar) => convert_scalar(scalar),
        Yaml::Representation(text, ..) => Value::from(text.as_ref()),
        Yaml::Sequence(items) => items.iter().map(convert).collect(),
        Yaml::Mapping(items) => items
            .iter()
            .map(|(key, value)| (key_name(key), convert(value)))
            .collect::<Map<_, _>>()
            .into(),
        Yaml::Tagged(_, value) => convert(value),
        Yaml::Alias(_) | Yaml::BadValue => Value::Null,
    }
}

/// Returns the text of a key of YAML.
fn key_name(key: &Yaml) -> String {
    match convert(key) {
        Value::String(text) => text,
        value => value.to_string(),
    }
}

/// Reads the properties of a note. Returns nothing if the block is not valid.
fn read_properties(front: &str) -> Vec<(String, Value)> {
    match Yaml::load_from_str(front) {
        Ok(documents) => match documents.first() {
            Some(Yaml::Mapping(items)) => items
                .iter()
                .map(|(key, value)| (key_name(key), convert(value)))
                .collect(),
            _ => Vec::new(),
        },
        Err(_) => Vec::new(),
    }
}

/// Returns true if a text is a date with an optional time.
fn is_date(text: &str) -> bool {
    let matches = |pattern: &str| {
        text.len() == pattern.len()
            && text
                .bytes()
                .zip(pattern.bytes())
                .all(|(byte, mark)| match mark {
                    b'0' => byte.is_ascii_digit(),
                    b'T' => matches!(byte, b'T' | b' '),
                    mark => byte == mark,
                })
    };
    ["0000-00-00", "0000-00-00T00:00", "0000-00-00T00:00:00"]
        .iter()
        .any(|pattern| matches(pattern))
}

/// Returns the tags in the text of a note without the leading sign.
fn find_tags(text: &str) -> HashSet<String> {
    let mut tags = HashSet::new();
    links::visit_lines(text, |line, _| {
        let masked = links::mask_code(line);
        for (index, _) in line.match_indices('#') {
            let is_start = line[..index]
                .chars()
                .next_back()
                .is_none_or(char::is_whitespace);
            if masked[index] != b'#' || !is_start {
                continue;
            }
            let tag: String = line[index + 1..]
                .chars()
                .take_while(|char| char.is_alphanumeric() || matches!(char, '_' | '-' | '/'))
                .collect();
            if tag.chars().any(|char| !char.is_numeric()) {
                tags.insert(fold(tag.trim_end_matches('/')));
            }
        }
    });
    tags
}

/// Returns the tags of the properties without the leading sign.
fn front_tags(value: &Value) -> Vec<String> {
    let texts: Vec<&str> = match value {
        Value::Array(items) => items.iter().filter_map(Value::as_str).collect(),
        Value::String(text) => text.split([',', ' ']).collect(),
        _ => Vec::new(),
    };
    texts
        .into_iter()
        .map(|tag| fold(tag.trim().trim_start_matches('#')))
        .filter(|tag| !tag.is_empty())
        .collect()
}

/// Returns the number of seconds since the Unix epoch.
fn seconds(time: SystemTime) -> f64 {
    time.duration_since(UNIX_EPOCH)
        .map_or(0.0, |time| time.as_secs_f64())
}

/// Returns the number that identifies the time of a change.
fn state(time: SystemTime) -> i64 {
    time.duration_since(UNIX_EPOCH)
        .ok()
        .and_then(|time| i64::try_from(time.as_nanos()).ok())
        .unwrap_or_default()
}

/// Returns the column of a property of a file and the kind of its values.
fn file_column(name: &str) -> Result<(&'static str, i64), AppError> {
    Ok(match name {
        "name" => ("n.name", TEXT),
        "basename" => ("n.basename", TEXT),
        "path" => ("n.path", TEXT),
        "folder" => ("n.folder", TEXT),
        "ext" => ("n.ext", TEXT),
        "size" => ("n.size", NUMBER),
        "ctime" => ("n.ctime", DATE),
        "mtime" => ("n.mtime", DATE),
        _ => return Err(AppError::other("the file has no such property")),
    })
}

impl Condition {
    /// Creates a condition.
    fn new(sql: impl Into<String>, parameters: Vec<Parameter>) -> Self {
        Self {
            sql: sql.into(),
            parameters,
        }
    }

    /// Joins conditions. Without conditions, returns the given constant.
    fn join(filters: &[Filter], separator: &str, empty: &str) -> Result<Self, AppError> {
        let mut parts = Vec::new();
        let mut parameters = Vec::new();
        for filter in filters {
            let condition = Self::from_filter(filter)?;
            parts.push(condition.sql);
            parameters.extend(condition.parameters);
        }
        let sql = if parts.is_empty() {
            empty.to_string()
        } else {
            format!("({})", parts.join(separator))
        };
        Ok(Self { sql, parameters })
    }

    /// Creates a condition that a note has a value of a property.
    fn exists(name: &str, sql: &str, mut parameters: Vec<Parameter>) -> Self {
        parameters.insert(0, fold(name).into());
        Self::new(
            format!("exists (select 1 from props p where p.note = n.id and p.name = ? and {sql})"),
            parameters,
        )
    }

    /// Converts a filter to SQL.
    fn from_filter(filter: &Filter) -> Result<Self, AppError> {
        match filter {
            Filter::And { filters } => Self::join(filters, " and ", "1"),
            Filter::Or { filters } => Self::join(filters, " or ", "0"),
            Filter::Not { filter } => {
                let condition = Self::from_filter(filter)?;
                Ok(Self::new(
                    format!("not {}", condition.sql),
                    condition.parameters,
                ))
            }
            Filter::Compare {
                property,
                operator,
                value,
            } => Self::compare(property, *operator, value),
            Filter::Contains {
                property,
                value,
                place,
            } => Self::contains(property, value, *place),
            Filter::IsEmpty { property } => match property.scope {
                Scope::File if property.name == "tags" => Ok(Self::new(
                    "not exists (select 1 from tags t where t.note = n.id)",
                    Vec::new(),
                )),
                Scope::File => {
                    let (column, _) = file_column(&property.name)?;
                    Ok(Self::new(format!("{column} = ''"), Vec::new()))
                }
                Scope::Note => {
                    let filled = Self::exists(&property.name, "p.kind != 0", Vec::new());
                    Ok(Self::new(format!("not {}", filled.sql), filled.parameters))
                }
            },
            Filter::HasProperty { name } => Ok(Self::exists(name, "1", Vec::new())),
            Filter::HasTag { tag } => {
                let tag = fold(tag.trim_start_matches('#'));
                let children = format!("{tag}/");
                let length = i64::try_from(children.chars().count()).map_err(AppError::other)?;
                Ok(Self::new(
                    "exists (select 1 from tags t where t.note = n.id and (t.tag = ? or substr(t.tag, 1, ?) = ?))",
                    vec![tag.into(), length.into(), children.into()],
                ))
            }
            Filter::InFolder { folder } => {
                let folder = folder.trim_matches('/');
                if folder.is_empty() {
                    return Ok(Self::new("1", Vec::new()));
                }
                let children = format!("{folder}/");
                let length = i64::try_from(children.chars().count()).map_err(AppError::other)?;
                Ok(Self::new(
                    "(n.folder = ? or substr(n.folder, 1, ?) = ?)",
                    vec![folder.to_string().into(), length.into(), children.into()],
                ))
            }
        }
    }

    /// Creates a comparison. Only values of the same kind are compared.
    fn compare(property: &Property, operator: Operator, value: &Literal) -> Result<Self, AppError> {
        let sign = match operator {
            Operator::Equal => "=",
            Operator::Less => "<",
            Operator::LessOrEqual => "<=",
            Operator::Greater => ">",
            Operator::GreaterOrEqual => ">=",
        };
        let (kinds, column, mark, parameter): (&[i64], _, _, Parameter) = match value {
            Literal::Number(value) => (&[NUMBER], "number", "?", (*value).into()),
            Literal::Boolean(value) => (&[BOOLEAN], "number", "?", i64::from(*value).into()),
            Literal::Text(value) => (&[TEXT, DATE, EMPTY], "text", "?", value.clone().into()),
            Literal::Date(value) => (
                &[DATE],
                "number",
                "unixepoch(?, 'utc')",
                value.clone().into(),
            ),
        };
        if property.scope == Scope::File {
            let (column, kind) = file_column(&property.name)?;
            return Ok(if kinds.contains(&kind) {
                Self::new(format!("{column} {sign} {mark}"), vec![parameter])
            } else {
                Self::new("0", Vec::new())
            });
        }
        let kinds: Vec<String> = kinds.iter().map(ToString::to_string).collect();
        Ok(Self::exists(
            &property.name,
            &format!(
                "p.is_list = 0 and p.kind in ({}) and p.{column} {sign} {mark}",
                kinds.join(", ")
            ),
            vec![parameter],
        ))
    }

    /// Creates a search in a list or in a text.
    fn contains(property: &Property, value: &Literal, place: Place) -> Result<Self, AppError> {
        let (is_number, parameter): (bool, Parameter) = match value {
            Literal::Number(value) => (true, (*value).into()),
            Literal::Boolean(value) => (true, i64::from(*value).into()),
            Literal::Text(value) | Literal::Date(value) => (false, value.clone().into()),
        };
        let search = |column: &str| match place {
            Place::Anywhere => format!("instr({column}, ?) > 0"),
            Place::Start => format!("instr({column}, ?) = 1"),
            Place::End => format!("substr({column}, -length(?1)) = ?1").replace("?1", "?"),
        };
        let texts = |count: usize| vec![parameter.clone(); count];
        let count = if place == Place::End { 2 } else { 1 };
        if property.scope == Scope::File {
            let (column, kind) = file_column(&property.name)?;
            return Ok(if kind == TEXT && !is_number {
                Self::new(format!("({})", search(column)), texts(count))
            } else {
                Self::new("0", Vec::new())
            });
        }
        if is_number {
            return Ok(Self::exists(
                &property.name,
                "p.is_list = 1 and p.number = ?",
                texts(1),
            ));
        }
        let in_text = format!(
            "p.is_list = 0 and p.kind in (3, 4) and {}",
            search("p.text")
        );
        Ok(if place == Place::Anywhere {
            Self::exists(
                &property.name,
                &format!("(p.is_list = 1 and p.text = ? or {in_text})"),
                texts(2),
            )
        } else {
            Self::exists(&property.name, &in_text, texts(count))
        })
    }
}

impl Index {
    /// Opens the index of a folder. Builds a new one if the file is damaged or has other tables.
    pub fn open(path: &Path) -> Result<Self, AppError> {
        if let Some(folder) = path.parent() {
            fs::create_dir_all(folder)?;
        }
        if let Ok(index) = Self::prepare(Connection::open(path)?) {
            return Ok(index);
        }
        for end in ["", "-wal", "-shm"] {
            let mut file = path.as_os_str().to_owned();
            file.push(end);
            match fs::remove_file(file) {
                Err(error) if error.kind() != std::io::ErrorKind::NotFound => {
                    return Err(error.into());
                }
                _ => {}
            }
        }
        Self::prepare(Connection::open(path)?)
    }

    /// Creates the tables in an empty database. Fails if the database has other tables.
    fn prepare(connection: Connection) -> Result<Self, AppError> {
        connection.pragma_update(None, "journal_mode", "wal")?;
        connection.pragma_update(None, "synchronous", "off")?;
        let version: i64 = connection.query_row("pragma user_version", [], |row| row.get(0))?;
        if version == 0 {
            connection.execute_batch(&format!(
                "begin; {SCHEMA} pragma user_version = {SCHEMA_VERSION}; commit;"
            ))?;
        } else if version != SCHEMA_VERSION {
            return Err(AppError::other("the index has other tables"));
        }
        Ok(Self { connection })
    }

    /// Makes the index equal to the files.
    ///
    /// - finds the files whose time of change or size differs
    /// - deletes the data of the changed and missing files
    /// - reads the changed files
    pub fn refresh(&mut self, vault: &Vault) -> Result<(), AppError> {
        let mut known: HashMap<String, (i64, i64, i64)> = self
            .connection
            .prepare("select path, id, state, size from notes")?
            .query_map([], |row| {
                Ok((row.get(0)?, (row.get(1)?, row.get(2)?, row.get(3)?)))
            })?
            .collect::<Result<_, _>>()?;
        let mut changed = Vec::new();
        for file in vault.scan_readable() {
            let Some((modified, size)) = file.state.filter(|_| links::is_note(&file.path)) else {
                continue;
            };
            let size = i64::try_from(size).map_err(AppError::other)?;
            match known.get(&file.path) {
                Some((_, old, old_size)) if *old == state(modified) && *old_size == size => {
                    known.remove(&file.path);
                }
                _ => changed.push((file.path, modified, size)),
            }
        }
        if known.is_empty() && changed.is_empty() {
            return Ok(());
        }
        let transaction = self.connection.transaction()?;
        for (id, ..) in known.values() {
            for sql in [
                "delete from notes where id = ?1",
                "delete from props where note = ?1",
                "delete from tags where note = ?1",
            ] {
                transaction.prepare_cached(sql)?.execute([id])?;
            }
        }
        for (path, modified, size) in changed {
            add(&transaction, vault, &path, modified, size)?;
        }
        transaction.commit()?;
        self.connection.execute_batch("pragma optimize")?;
        Ok(())
    }

    /// Returns the notes that satisfy a filter, in the requested order.
    pub fn query(&self, query: &Query) -> Result<Rows, AppError> {
        let condition = Condition::from_filter(&query.filter)?;
        let total = self
            .connection
            .prepare_cached(&format!(
                "select count(*) from notes n where {}",
                condition.sql
            ))?
            .query_row(params_from_iter(&condition.parameters), |row| row.get(0))?;
        let mut order = String::new();
        let mut parameters = condition.parameters;
        for Order {
            property,
            is_descending,
        } in &query.sort
        {
            let direction = if *is_descending { "desc" } else { "asc" };
            if property.scope == Scope::File {
                let (column, kind) = file_column(&property.name)?;
                let column = if kind == TEXT && matches!(&*property.name, "name" | "basename") {
                    "n.sort"
                } else {
                    column
                };
                order.push_str(&format!("{column} {direction}, "));
                continue;
            }
            let value = |column: &str| {
                format!(
                    "(select {column} from props p where p.note = n.id and p.name = ? and p.kind != 0 order by p.position limit 1)"
                )
            };
            for (column, direction) in [
                ("0", "desc nulls last"),
                ("p.kind", direction),
                ("p.number", direction),
                ("p.sort", direction),
            ] {
                order.push_str(&format!("{} {direction}, ", value(column)));
                parameters.push(fold(&property.name).into());
            }
        }
        parameters.push(i64::from(query.limit).into());
        let mut statement = self.connection.prepare_cached(&format!(
            "select n.id, n.path, n.name, n.basename, n.folder, n.ext, n.size, n.ctime, n.mtime, n.front
             from notes n where {} order by {order} n.sort, n.path limit ?",
            condition.sql
        ))?;
        let mut found = statement.query(params_from_iter(&parameters))?;
        let mut rows = Vec::new();
        while let Some(row) = found.next()? {
            let front: Map<String, Value> =
                serde_json::from_str(&row.get::<_, String>("front")?).map_err(AppError::other)?;
            let mut values = Vec::new();
            for column in &query.columns {
                values.push(match (column.scope, column.name.as_str()) {
                    (Scope::Note, name) => front.get(&fold(name)).cloned().unwrap_or_default(),
                    (Scope::File, "tags") => self.tags(row.get("id")?)?,
                    (Scope::File, "size") => row.get::<_, i64>("size")?.into(),
                    (Scope::File, name @ ("ctime" | "mtime")) => row.get::<_, f64>(name)?.into(),
                    (Scope::File, name @ ("name" | "basename" | "path" | "folder" | "ext")) => {
                        row.get::<_, String>(name)?.into()
                    }
                    _ => Value::Null,
                });
            }
            rows.push(Row {
                path: row.get("path")?,
                values,
            });
        }
        Ok(Rows { rows, total })
    }

    /// Returns the tags of a note.
    fn tags(&self, note: i64) -> Result<Value, AppError> {
        let mut statement = self
            .connection
            .prepare_cached("select tag from tags where note = ?1 order by tag")?;
        let tags = statement
            .query_map([note], |row| row.get::<_, String>(0))?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(tags.into())
    }

    /// Returns the properties that occur in the notes, with the most frequent kind of their values.
    pub fn properties(&self) -> Result<Vec<KnownProperty>, AppError> {
        let mut statement = self.connection.prepare_cached(
            "select name, min(label), kind, max(is_list), count(*) from props
             group by name, kind order by name, kind = 0, count(*) desc",
        )?;
        let mut rows = statement.query([])?;
        let mut properties = Vec::new();
        let mut last = String::new();
        while let Some(row) = rows.next()? {
            let name: String = row.get(0)?;
            if name == last {
                continue;
            }
            properties.push(KnownProperty {
                name: row.get(1)?,
                kind: match row.get(2)? {
                    NUMBER => "number",
                    BOOLEAN => "boolean",
                    DATE => "date",
                    _ => "text",
                },
                is_list: row.get(3)?,
            });
            last = name;
        }
        Ok(properties)
    }
}

/// Reads a note and adds its data to the index. A note that is not a text has no properties.
fn add(
    connection: &Connection,
    vault: &Vault,
    path: &str,
    modified: SystemTime,
    size: i64,
) -> Result<(), AppError> {
    let text = vault.read_exact(path).unwrap_or_default();
    let (front, body) = split_front(&text).unwrap_or(("", &text));
    let properties = read_properties(front);
    let created = fs::metadata(vault.root.join(path))
        .and_then(|data| data.created())
        .unwrap_or(modified);
    let name = file_name(path);
    let basename = strip_extension(name);
    let folder = path.strip_suffix(name).unwrap_or("").trim_end_matches('/');
    let json: Map<String, Value> = properties
        .iter()
        .map(|(name, value)| (fold(name), value.clone()))
        .collect();
    connection
        .prepare_cached(
            "insert into notes (path, name, basename, folder, ext, size, ctime, mtime, state, sort, front)
             values (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
        )?
        .execute(params![
            path,
            name,
            basename,
            folder,
            name[basename.len()..].trim_start_matches('.'),
            size,
            seconds(created),
            seconds(modified),
            state(modified),
            fold(basename),
            Value::Object(json).to_string(),
        ])?;
    let id = connection.last_insert_rowid();
    let mut tags = find_tags(body);
    for (name, value) in &properties {
        if matches!(fold(name).as_str(), "tags" | "tag") {
            tags.extend(front_tags(value));
        }
        add_property(connection, id, name, value)?;
    }
    let mut statement =
        connection.prepare_cached("insert into tags (note, tag) values (?1, ?2)")?;
    for tag in tags {
        statement.execute(params![id, tag])?;
    }
    Ok(())
}

/// Adds the values of a property to the index. Each item of a list becomes a separate value.
fn add_property(
    connection: &Connection,
    note: i64,
    name: &str,
    value: &Value,
) -> Result<(), AppError> {
    let empty = [Value::Null];
    let (is_list, values) = match value {
        Value::Array(items) if items.is_empty() => (true, empty.as_slice()),
        Value::Array(items) => (true, items.as_slice()),
        value => (false, std::slice::from_ref(value)),
    };
    let mut statement = connection.prepare_cached(
        "insert or ignore into props (note, name, position, label, is_list, kind, number, text, sort)
         values (?1, ?2, ?3, ?4, ?5, ?6, coalesce(?7, unixepoch(?8, 'utc')), ?9, ?10)",
    )?;
    for (position, value) in values.iter().enumerate() {
        let (kind, number, text) = match value {
            Value::Null => (EMPTY, None, None),
            Value::Bool(value) => (BOOLEAN, Some(f64::from(u8::from(*value))), None),
            Value::Number(value) => (NUMBER, value.as_f64(), None),
            Value::String(text) if text.is_empty() => (EMPTY, None, Some(text.clone())),
            Value::String(text) if is_date(text) => (DATE, None, Some(text.clone())),
            Value::String(text) => (TEXT, None, Some(text.clone())),
            value => (TEXT, None, Some(value.to_string())),
        };
        let date = text.as_ref().filter(|_| kind == DATE);
        statement.execute(params![
            note,
            fold(name),
            i64::try_from(position).map_err(AppError::other)?,
            name,
            is_list,
            kind,
            number,
            date,
            text,
            text.as_deref().map(fold),
        ])?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    fn vault(files: &[(&str, &str)]) -> (tempfile::TempDir, Vault, Index) {
        let folder = tempfile::tempdir().unwrap();
        for (path, text) in files {
            let full = folder.path().join(path);
            fs::create_dir_all(full.parent().unwrap()).unwrap();
            fs::write(full, text).unwrap();
        }
        let vault = Vault::open(folder.path()).unwrap();
        let mut index = Index::open(&folder.path().join(".index/i.sqlite")).unwrap();
        index.refresh(&vault).unwrap();
        (folder, vault, index)
    }

    fn find(index: &Index, filter: Value, sort: Value) -> Vec<String> {
        let query = json!({"filter": filter, "sort": sort, "columns": [], "limit": 10});
        index
            .query(&serde_json::from_value(query).unwrap())
            .unwrap()
            .rows
            .into_iter()
            .map(|row| row.path)
            .collect()
    }

    fn note(name: &str) -> Value {
        json!({"scope": "note", "name": name})
    }

    fn compare(property: Value, operator: &str, kind: &str, value: Value) -> Value {
        json!({"type": "compare", "property": property, "operator": operator, "value": {"type": kind, "value": value}})
    }

    const FILES: &[(&str, &str)] = &[
        (
            "a/Лён.md",
            "---\nRating: 9\ntags: [Проза, x/y]\nstart: 2026-01-10\ndone: true\n---\ntext #inline `#code`\n",
        ),
        (
            "a/b/Мак.md",
            "\u{feff}---\r\nrating: 10\r\ntags:\r\n  - проза\r\nstart: 2026-02-01T10:00\r\nдоўгая назва: \"слова #1\"\r\n---\r\n",
        ),
        ("Поле.md", "---\nrating: \"9\"\nempty:\n---\n#x #12\n"),
        ("Broken.md", "---\na: [\n---\n"),
        ("Plain.md", "no properties\n---\nrating: 1\n---\n"),
    ];

    #[test]
    fn filters_by_values_of_the_same_kind() {
        let (_folder, _vault, index) = vault(FILES);
        let all = json!({"type": "and", "filters": []});
        assert_eq!(find(&index, all, json!([])).len(), 5);
        let rating = |operator, value| compare(note("rating"), operator, "number", json!(value));
        assert_eq!(
            find(&index, rating("greater", 9), json!([])),
            ["a/b/Мак.md"]
        );
        assert_eq!(find(&index, rating("equal", 9), json!([])), ["a/Лён.md"]);
        let text = compare(note("RATING"), "equal", "text", json!("9"));
        assert_eq!(find(&index, text, json!([])), ["Поле.md"]);
        let done = compare(note("done"), "equal", "boolean", json!(true));
        assert_eq!(find(&index, done.clone(), json!([])), ["a/Лён.md"]);
        let not = json!({"type": "not", "filter": done});
        assert_eq!(find(&index, not, json!([])).len(), 4);
        let date = compare(note("start"), "greater", "date", json!("2026-02-01"));
        assert_eq!(find(&index, date, json!([])), ["a/b/Мак.md"]);
        let modified = compare(
            json!({"scope": "file", "name": "mtime"}),
            "greater",
            "date",
            json!("2020-01-01T00:00:00"),
        );
        assert_eq!(find(&index, modified, json!([])).len(), 5);
    }

    #[test]
    fn finds_tags_folders_and_parts_of_texts() {
        let (_folder, _vault, index) = vault(FILES);
        let tag = |tag: &str| json!({"type": "hasTag", "tag": tag});
        assert_eq!(
            find(&index, tag("#проза"), json!([])),
            ["a/Лён.md", "a/b/Мак.md"]
        );
        assert_eq!(find(&index, tag("x"), json!([])), ["a/Лён.md", "Поле.md"]);
        assert_eq!(find(&index, tag("inline"), json!([])), ["a/Лён.md"]);
        assert!(find(&index, tag("code"), json!([])).is_empty());
        assert!(find(&index, tag("12"), json!([])).is_empty());
        let folder = json!({"type": "inFolder", "folder": "a"});
        assert_eq!(find(&index, folder, json!([])).len(), 2);
        let contains = |name: &str, value: &str, place: &str| json!({"type": "contains", "property": note(name), "place": place, "value": {"type": "text", "value": value}});
        let long = "доўгая назва";
        assert_eq!(
            find(&index, contains(long, "#1", "end"), json!([])).len(),
            1
        );
        assert_eq!(
            find(&index, contains(long, "сло", "start"), json!([])).len(),
            1
        );
        assert_eq!(
            find(&index, contains("tags", "x", "anywhere"), json!([])).len(),
            0
        );
        assert_eq!(
            find(&index, contains("tags", "проза", "anywhere"), json!([])),
            ["a/b/Мак.md"]
        );
        let empty = json!({"type": "isEmpty", "property": note("empty")});
        assert_eq!(find(&index, empty, json!([])).len(), 5);
        let has = json!({"type": "hasProperty", "name": "empty"});
        assert_eq!(find(&index, has, json!([])), ["Поле.md"]);
    }

    #[test]
    fn sorts_and_returns_values() {
        let (_folder, _vault, index) = vault(FILES);
        let all = json!({"type": "and", "filters": []});
        let sort =
            |is_descending| json!([{"property": note("rating"), "isDescending": is_descending}]);
        assert_eq!(
            find(&index, all.clone(), sort(false))[..3],
            ["a/Лён.md", "a/b/Мак.md", "Поле.md"]
        );
        assert_eq!(
            find(&index, all.clone(), sort(true))[..3],
            ["Поле.md", "a/b/Мак.md", "a/Лён.md"]
        );
        let query = json!({
            "filter": {"type": "hasTag", "tag": "inline"},
            "sort": [],
            "columns": [note("rating"), note("missing"), {"scope": "file", "name": "tags"}, {"scope": "file", "name": "folder"}],
            "limit": 1
        });
        let rows = index
            .query(&serde_json::from_value(query).unwrap())
            .unwrap();
        assert_eq!(rows.total, 1);
        assert_eq!(
            rows.rows[0].values,
            [
                json!(9),
                json!(null),
                json!(["inline", "x/y", "проза"]),
                json!("a")
            ]
        );
        let properties = index.properties().unwrap();
        let rating = properties
            .iter()
            .find(|item| fold(&item.name) == "rating")
            .unwrap();
        assert_eq!((rating.kind, rating.is_list), ("number", false));
    }

    #[test]
    fn follows_the_files() {
        let (folder, vault, mut index) = vault(FILES);
        fs::write(folder.path().join("Поле.md"), "---\nrating: 100\n---\n").unwrap();
        fs::remove_file(folder.path().join("a/Лён.md")).unwrap();
        index.refresh(&vault).unwrap();
        let high = compare(note("rating"), "greater", "number", json!(8));
        assert_eq!(find(&index, high, json!([])), ["a/b/Мак.md", "Поле.md"]);
        drop(index);
        let path = folder.path().join(".index/i.sqlite");
        for end in ["-wal", "-shm"] {
            let _ = fs::remove_file(format!("{}{end}", path.display()));
        }
        fs::write(&path, "damaged file that is not a database").unwrap();
        let mut index = Index::open(&path).unwrap();
        index.refresh(&vault).unwrap();
        assert_eq!(index.query(&serde_json::from_value(json!({"filter": {"type": "and", "filters": []}, "sort": [], "columns": [], "limit": 1})).unwrap()).unwrap().total, 4);
    }
}
