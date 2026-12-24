//! @see https://github.com/rus-inozemtsev/plotno-desktop
//! @see https://github.com/rus-inozemtsev/dreva#api
//! @see https://docs.rs/ureq/latest/ureq/struct.Agent.html#method.run

use plotno_desktop::http::CLIENT;
use serde::{Serialize, de::DeserializeOwned};
use ureq::{
    Body, SendBody,
    http::{Method, Request, Response, header},
};

use crate::{account::ACCOUNT, config::DREVA_URL, error::AppError};

/// Largest size of an answer in bytes.
const MAX_ANSWER: u64 = 256 * 1024 * 1024;

/// Sends one request with an access token.
fn send(
    token: &str,
    method: &Method,
    path: &str,
    tag: Option<&str>,
    body: Option<&[u8]>,
) -> Result<Response<Body>, AppError> {
    let mut request = Request::builder()
        .method(method)
        .uri(format!("{DREVA_URL}/api{path}"))
        .header(header::AUTHORIZATION, format!("Bearer {token}"));
    if let Some(tag) = tag {
        request = request.header(header::IF_NONE_MATCH, tag);
    }
    if body.is_some() {
        request = request.header(header::CONTENT_TYPE, "application/json");
    }
    let body = body.map_or_else(SendBody::none, |bytes| {
        SendBody::from_owned_reader(std::io::Cursor::new(bytes.to_vec()))
    });
    let request = request.body(body).map_err(AppError::other)?;
    Ok(CLIENT.run(request)?)
}

/// Sends a request to the service on behalf of the user.
///
/// - repeats the request with a new access token if the service rejects the current one
/// - returns the signed-out error if the service rejects the new one too
/// - returns the offline error if the service is not available
pub fn call(
    method: Method,
    path: &str,
    tag: Option<&str>,
    body: Option<&impl Serialize>,
) -> Result<Response<Body>, AppError> {
    let body = body
        .map(serde_json::to_vec)
        .transpose()
        .map_err(AppError::other)?;
    let token = ACCOUNT.access_token()?;
    let mut answer = send(&token, &method, path, tag, body.as_deref())?;
    if answer.status() == 401 {
        ACCOUNT.expire_access_token(&token);
        answer = send(
            &ACCOUNT.access_token()?,
            &method,
            path,
            tag,
            body.as_deref(),
        )?;
    }
    match answer.status().as_u16() {
        401 => Err(AppError::SignedOut),
        429 | 502..=504 | 520..=530 => Err(AppError::Offline),
        _ => Ok(answer),
    }
}

/// Reads the JSON of an answer.
pub fn read<T: DeserializeOwned>(answer: &mut Response<Body>) -> Result<T, AppError> {
    Ok(answer
        .body_mut()
        .with_config()
        .limit(MAX_ANSWER)
        .read_json()?)
}

/// Converts an unexpected answer to an error.
pub fn unexpected(answer: &Response<Body>) -> AppError {
    AppError::Failed(format!("the service answered with {}", answer.status()))
}
