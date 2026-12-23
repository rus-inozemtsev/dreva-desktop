//! @see https://serde.rs/impl-serialize.html
//! @see https://v2.tauri.app/develop/calling-rust/#error-handling

use std::fmt;

use serde::{Serialize, Serializer};

/// Reason why an action failed.
#[derive(Debug)]
pub enum AppError {
    /// The user is not signed in.
    SignedOut,
    /// The user did not finish the sign-in.
    SignInCancelled,
    /// The service cannot be reached.
    Offline,
    /// Any other failure, with its description.
    Failed(String),
}

impl AppError {
    /// Wraps an unexpected error.
    pub fn other(error: impl fmt::Display) -> Self {
        Self::Failed(error.to_string())
    }
}

impl Serialize for AppError {
    /// Writes the code of the error for the window.
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(match self {
            Self::SignedOut => "signedOut",
            Self::SignInCancelled => "signInCancelled",
            Self::Offline => "offline",
            Self::Failed(_) => "failed",
        })
    }
}
