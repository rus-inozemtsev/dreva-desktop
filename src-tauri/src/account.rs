//! @see https://github.com/rus-inozemtsev/plotno-desktop#sign-in

use plotno_desktop::account::{Account, Options};
use serde::{Deserialize, Serialize};

use crate::config::{AUTH_URL, DREVA_URL};

/// Account of the user on this computer.
pub static ACCOUNT: Account = Account::new(Options {
    app: "Dreva",
    is_dark: false,
    auth_url: AUTH_URL,
    client_id: "dreva-desktop",
    resource: DREVA_URL,
    keychain_service: "by.plotno.dreva",
});

/// Name and email of the user.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Profile {
    pub name: Option<String>,
    pub email: String,
}
