//! @see https://doc.rust-lang.org/std/macro.option_env.html

/// Public address of Dreva. It is also the resource for which access tokens are issued.
pub const DREVA_URL: &str = match option_env!("DREVA_URL") {
    Some(url) => url,
    None => "https://dreva.plotno.by",
};

/// Address of the auth API.
pub const AUTH_URL: &str = match option_env!("DREVA_AUTH_URL") {
    Some(url) => url,
    None => "https://account.plotno.by/api/auth",
};
