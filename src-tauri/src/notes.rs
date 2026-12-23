//! @see https://github.com/rus-inozemtsev/dreva#api
//! @see https://docs.rs/ureq/latest/ureq/struct.RequestBuilder.html

use serde::Serialize;

use crate::{
    account,
    config::DREVA_URL,
    error::AppError,
    http::{CLIENT, convert_error},
};

/// New note.
#[derive(Serialize)]
struct NewNote<'a> {
    title: &'a str,
    content: &'a str,
}

/// Sends a note to the service and returns the status of the answer.
fn send(note: &NewNote) -> Result<u16, AppError> {
    let token = account::access_token()?;
    CLIENT
        .post(format!("{DREVA_URL}/api/notes"))
        .header("authorization", format!("Bearer {token}"))
        .send_json(note)
        .map(|answer| answer.status().as_u16())
        .map_err(convert_error)
}

/// Creates a note in the account of the user.
///
/// - sends the text to the service
/// - repeats the request with a new access token if the service rejects the current one
pub fn create(title: &str, content: &str) -> Result<(), AppError> {
    let note = NewNote { title, content };
    let mut status = send(&note)?;
    if status == 401 {
        account::expire_access_token();
        status = send(&note)?;
    }
    match status {
        201 => Ok(()),
        401 => Err(AppError::SignedOut),
        status => Err(AppError::Failed(format!("note status {status}"))),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[ignore = "needs the service and an auth server that signs in without a user"]
    fn signs_in_and_creates_a_note() {
        account::sign_in(|page| {
            let page = page.to_string();
            std::thread::spawn(move || ureq::get(&page).call().unwrap());
            Ok(())
        })
        .unwrap();
        assert!(account::is_signed_in());
        create("Desktop", "text").unwrap();
        account::expire_access_token();
        create("Desktop", "text").unwrap();
        account::sign_out().unwrap();
        assert!(matches!(
            create("Desktop", "text"),
            Err(AppError::SignedOut)
        ));
    }
}
