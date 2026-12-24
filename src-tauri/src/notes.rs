//! @see https://github.com/rus-inozemtsev/dreva#api

use serde::Serialize;
use ureq::http::Method;

use crate::{api, error::AppError};

/// New note.
#[derive(Serialize)]
struct NewNote<'a> {
    title: &'a str,
    content: &'a str,
}

/// Creates a note in the account of the user.
pub fn create(title: &str, content: &str) -> Result<(), AppError> {
    let answer = api::call(
        Method::POST,
        "/notes",
        None,
        Some(&NewNote { title, content }),
    )?;
    if answer.status() == 201 {
        Ok(())
    } else {
        Err(api::unexpected(&answer))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::account::ACCOUNT;

    #[test]
    #[ignore = "needs the service and an auth server that signs in without a user"]
    fn signs_in_and_creates_a_note() {
        ACCOUNT
            .sign_in("en", |page| {
                let page = page.to_string();
                std::thread::spawn(move || ureq::get(&page).call().unwrap());
                Ok::<_, AppError>(())
            })
            .unwrap();
        assert!(ACCOUNT.is_signed_in().unwrap());
        create("Desktop", "text").unwrap();
        ACCOUNT.expire_access_token(&ACCOUNT.access_token().unwrap());
        create("Desktop", "text").unwrap();
        ACCOUNT.sign_out().unwrap();
        assert!(matches!(
            create("Desktop", "text"),
            Err(AppError::SignedOut)
        ));
    }
}
