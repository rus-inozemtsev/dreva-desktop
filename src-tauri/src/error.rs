//! @see https://github.com/rus-inozemtsev/plotno-desktop
//! @see https://serde.rs/impl-serialize.html
//! @see https://v2.tauri.app/develop/calling-rust/#error-handling

use std::{fmt, io};

use plotno_desktop::{error::Error, shortcuts};
use serde::{Serialize, Serializer};

/// Reason why an action failed.
#[derive(Debug, Clone, PartialEq)]
pub enum AppError {
    /// The user is not signed in.
    SignedOut,
    /// The user did not finish the sign-in.
    SignInCancelled,
    /// The folder is synchronized with another account.
    OtherAccount,
    /// The service cannot be reached.
    Offline,
    /// No folder with notes is open.
    NoFolder,
    /// The file or the folder does not exist.
    NotFound,
    /// Another file or folder has this name.
    Exists,
    /// The name cannot be used for a file.
    InvalidName,
    /// The file has changed since it was read.
    Changed,
    /// The file is not a UTF-8 text or is too large.
    NotText,
    /// The system does not allow the access.
    Denied,
    /// The global shortcut has too few modifier keys or an unsuitable key.
    InvalidShortcut,
    /// Another app uses the global shortcut.
    BusyShortcut,
    /// Any other failure, with its description.
    Failed(String),
}

impl AppError {
    /// Wraps an unexpected error.
    pub fn other(error: impl fmt::Display) -> Self {
        Self::Failed(error.to_string())
    }
}

impl From<io::Error> for AppError {
    fn from(error: io::Error) -> Self {
        match error.kind() {
            io::ErrorKind::NotFound => Self::NotFound,
            io::ErrorKind::AlreadyExists => Self::Exists,
            io::ErrorKind::PermissionDenied => Self::Denied,
            _ => Self::other(error),
        }
    }
}

impl From<Error> for AppError {
    fn from(error: Error) -> Self {
        match error {
            Error::SignedOut => Self::SignedOut,
            Error::SignInCancelled => Self::SignInCancelled,
            Error::Offline => Self::Offline,
            Error::Failed(details) => Self::Failed(details),
        }
    }
}

impl From<ureq::Error> for AppError {
    fn from(error: ureq::Error) -> Self {
        Error::from(error).into()
    }
}

impl From<shortcuts::Error> for AppError {
    fn from(error: shortcuts::Error) -> Self {
        match error {
            shortcuts::Error::NotAllowed => Self::InvalidShortcut,
            shortcuts::Error::Taken | shortcuts::Error::UsedByAction => Self::BusyShortcut,
            shortcuts::Error::Failed(details) => Self::Failed(details),
        }
    }
}

impl Serialize for AppError {
    /// Writes the code of the error for the window.
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(match self {
            Self::SignedOut => "signedOut",
            Self::SignInCancelled => "signInCancelled",
            Self::OtherAccount => "otherAccount",
            Self::Offline => "offline",
            Self::NoFolder => "noFolder",
            Self::NotFound => "notFound",
            Self::Exists => "exists",
            Self::InvalidName => "invalidName",
            Self::Changed => "changed",
            Self::NotText => "notText",
            Self::Denied => "denied",
            Self::InvalidShortcut => "invalidShortcut",
            Self::BusyShortcut => "busyShortcut",
            Self::Failed(_) => "failed",
        })
    }
}
