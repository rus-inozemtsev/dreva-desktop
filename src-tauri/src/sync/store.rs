//! @see https://docs.rs/rusqlite/latest/rusqlite/
//! @see https://www.sqlite.org/pragma.html#pragma_user_version

use std::{
    collections::HashMap,
    path::Path,
    time::{SystemTime, UNIX_EPOCH},
};

use rusqlite::{Connection, OptionalExtension, params};

use crate::error::AppError;

/// Tables of the database.
const SCHEMA: &str = "
    create table if not exists account (user_id text not null);
    create table if not exists latest (synced_at integer not null);
    create table if not exists records (
        id text primary key,
        path text not null,
        remote_path text not null,
        version integer not null,
        hash text not null
    );
    create table if not exists files (
        path text primary key,
        modified integer not null,
        size integer not null,
        hash text not null
    );
";

/// State of a note after its last synchronization.
#[derive(Debug, Clone, PartialEq)]
pub struct Record {
    /// Identifier of the note on the server.
    pub id: String,
    /// Path of the file.
    pub path: String,
    /// Path on the server.
    pub remote_path: String,
    /// Version on the server.
    pub version: i64,
    /// Hash of the text.
    pub hash: String,
}

/// Database with the state of the synchronization of one folder.
pub struct Store {
    connection: Connection,
}

impl From<rusqlite::Error> for AppError {
    fn from(error: rusqlite::Error) -> Self {
        Self::other(error)
    }
}

/// Converts a time to the number that the database keeps.
fn to_number(time: SystemTime) -> i64 {
    time.duration_since(UNIX_EPOCH)
        .ok()
        .and_then(|time| i64::try_from(time.as_nanos()).ok())
        .unwrap_or_default()
}

impl Store {
    /// Opens or creates the database.
    pub fn open(path: &Path) -> Result<Self, AppError> {
        if let Some(folder) = path.parent() {
            std::fs::create_dir_all(folder)?;
        }
        Self::prepare(Connection::open(path)?)
    }

    /// Sets the database up.
    fn prepare(connection: Connection) -> Result<Self, AppError> {
        connection.pragma_update(None, "journal_mode", "wal")?;
        connection.pragma_update(None, "synchronous", "normal")?;
        connection.execute_batch(SCHEMA)?;
        Ok(Self { connection })
    }

    /// Creates a database in memory.
    #[cfg(test)]
    pub fn in_memory() -> Self {
        Self::prepare(Connection::open_in_memory().unwrap()).unwrap()
    }

    /// Returns the user with whose account the folder is synchronized.
    pub fn user(&self) -> Result<Option<String>, AppError> {
        Ok(self
            .connection
            .query_row("select user_id from account", [], |row| row.get(0))
            .optional()?)
    }

    /// Forgets the previous synchronization and sets the user.
    pub fn reset(&mut self, user: &str) -> Result<(), AppError> {
        let transaction = self.connection.transaction()?;
        transaction.execute("delete from records", [])?;
        transaction.execute("delete from account", [])?;
        transaction.execute("delete from latest", [])?;
        transaction.execute("insert into account values (?1)", [user])?;
        transaction.commit()?;
        Ok(())
    }

    /// Returns the time of the latest successful synchronization in milliseconds.
    pub fn synced_at(&self) -> Result<Option<i64>, AppError> {
        Ok(self
            .connection
            .query_row("select synced_at from latest", [], |row| row.get(0))
            .optional()?)
    }

    /// Replaces the time of the latest successful synchronization.
    ///
    /// - deletes the previous time
    /// - saves the new one if it is given
    pub fn save_synced_at(&mut self, time: Option<i64>) -> Result<(), AppError> {
        let transaction = self.connection.transaction()?;
        transaction.execute("delete from latest", [])?;
        if let Some(time) = time {
            transaction.execute("insert into latest values (?1)", [time])?;
        }
        transaction.commit()?;
        Ok(())
    }

    /// Returns all records.
    pub fn records(&self) -> Result<Vec<Record>, AppError> {
        let mut statement = self
            .connection
            .prepare("select id, path, remote_path, version, hash from records order by path")?;
        let records = statement
            .query_map([], |row| {
                Ok(Record {
                    id: row.get(0)?,
                    path: row.get(1)?,
                    remote_path: row.get(2)?,
                    version: row.get(3)?,
                    hash: row.get(4)?,
                })
            })?
            .collect::<Result<_, _>>()?;
        Ok(records)
    }

    /// Saves a record.
    pub fn save(&self, record: &Record) -> Result<(), AppError> {
        self.connection.execute(
            "insert or replace into records values (?1, ?2, ?3, ?4, ?5)",
            params![
                record.id,
                record.path,
                record.remote_path,
                record.version,
                record.hash
            ],
        )?;
        Ok(())
    }

    /// Deletes a record.
    pub fn remove(&self, id: &str) -> Result<(), AppError> {
        self.connection
            .execute("delete from records where id = ?1", [id])?;
        Ok(())
    }

    /// Returns the known hashes of the files by their paths, times of change and sizes.
    pub fn hashes(&self) -> Result<HashMap<(String, i64, i64), String>, AppError> {
        let mut statement = self
            .connection
            .prepare("select path, modified, size, hash from files")?;
        let hashes = statement
            .query_map([], |row| {
                Ok(((row.get(0)?, row.get(1)?, row.get(2)?), row.get(3)?))
            })?
            .collect::<Result<_, _>>()?;
        Ok(hashes)
    }

    /// Replaces the known hashes of the files.
    pub fn save_hashes(
        &mut self,
        files: &[(String, SystemTime, u64, String)],
    ) -> Result<(), AppError> {
        let transaction = self.connection.transaction()?;
        transaction.execute("delete from files", [])?;
        {
            let mut statement =
                transaction.prepare("insert or replace into files values (?1, ?2, ?3, ?4)")?;
            for (path, modified, size, hash) in files {
                statement.execute(params![path, to_number(*modified), *size as i64, hash])?;
            }
        }
        transaction.commit()?;
        Ok(())
    }

    /// Returns the key of a file in the known hashes.
    pub fn hash_key(path: &str, modified: SystemTime, size: u64) -> (String, i64, i64) {
        (path.to_string(), to_number(modified), size as i64)
    }
}

#[cfg(test)]
mod tests {
    use super::Store;

    #[test]
    fn keeps_the_time_until_a_reset() {
        let mut store = Store::in_memory();
        assert_eq!(store.synced_at().unwrap(), None);
        store.save_synced_at(Some(1)).unwrap();
        store.save_synced_at(Some(2)).unwrap();
        assert_eq!(store.synced_at().unwrap(), Some(2));
        store.reset("ann").unwrap();
        assert_eq!(store.synced_at().unwrap(), None);
    }
}
