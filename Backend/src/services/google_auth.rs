use reqwest::Client;
use serde::{Deserialize, Serialize};
use tracing::info;
use uuid::Uuid;
use crate::core::auth::{generate_pkce_pair, PkcePair};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GoogleAuthUrlResponse {
    pub url: String,
    pub code_verifier: String,
    pub state: String,
}

#[derive(Debug, Clone, Deserialize)]
#[allow(dead_code)]
pub struct GoogleCallbackPayload {
    pub code: String,
    pub state: Option<String>,
    pub code_verifier: Option<String>,
    pub redirect_uri: Option<String>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct GoogleTokenResponse {
    pub access_token: String,
    pub expires_in: Option<u64>,
    pub token_type: Option<String>,
    pub scope: Option<String>,
    pub id_token: Option<String>,
    pub refresh_token: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GoogleUserProfile {
    pub sub: String,
    pub email: Option<String>,
    pub name: Option<String>,
    pub picture: Option<String>,
    pub access_token: String,
    pub refresh_token: Option<String>,
}

#[derive(Clone)]
pub struct GoogleAuthService {
    client: Client,
    client_id: String,
    client_secret: String,
    redirect_uri: String,
}

impl Default for GoogleAuthService {
    fn default() -> Self {
        Self::new()
    }
}

impl GoogleAuthService {
    pub fn new() -> Self {
        let client_id = std::env::var("GOOGLE_CLIENT_ID")
            .unwrap_or_else(|_| "mock_google_client_id.apps.googleusercontent.com".to_string());
        let client_secret = std::env::var("GOOGLE_CLIENT_SECRET")
            .unwrap_or_else(|_| "mock_google_client_secret".to_string());
        let redirect_uri = std::env::var("GOOGLE_REDIRECT_URI")
            .unwrap_or_else(|_| "http://localhost:8080/api/auth/google/callback".to_string());

        Self {
            client: Client::new(),
            client_id,
            client_secret,
            redirect_uri,
        }
    }

    pub fn get_auth_url(&self) -> GoogleAuthUrlResponse {
        let PkcePair {
            code_verifier,
            code_challenge,
            ..
        } = generate_pkce_pair();

        let state = Uuid::new_v4().to_string();
        let scope = "openid email profile https://www.googleapis.com/auth/generative-language";

        let url = format!(
            "https://accounts.google.com/o/oauth2/v2/auth?\
client_id={}&\
redirect_uri={}&\
response_type=code&\
scope={}&\
code_challenge={}&\
code_challenge_method=S256&\
state={}&\
access_type=offline&\
prompt=consent",
            urlencoding(&self.client_id),
            urlencoding(&self.redirect_uri),
            urlencoding(scope),
            urlencoding(&code_challenge),
            urlencoding(&state)
        );

        GoogleAuthUrlResponse {
            url,
            code_verifier,
            state,
        }
    }

    pub async fn exchange_code(
        &self,
        payload: &GoogleCallbackPayload,
    ) -> Result<GoogleUserProfile, String> {
        info!("Processing Google OAuth authorization code exchange...");

        // Development / testing fallback for mock or offline credentials
        if payload.code.starts_with("mock_") || self.client_id.starts_with("mock_") {
            info!("Using mock Google OAuth code exchange fallback for dev mode.");
            let code_prefix = if payload.code.len() >= 8 { &payload.code[..8] } else { &payload.code };
            return Ok(GoogleUserProfile {
                sub: format!("google_user_{code_prefix}"),
                email: Some(format!("{code_prefix}@example.com")),
                name: Some("Google Verified User".to_string()),
                picture: Some("https://lh3.googleusercontent.com/a/default".to_string()),
                access_token: format!("ya29.mock_access_token_{code_prefix}"),
                refresh_token: Some("mock_refresh_token".to_string()),
            });
        }

        let verifier = payload
            .code_verifier
            .as_deref()
            .unwrap_or_default();

        if verifier.is_empty() && !payload.code.starts_with("mock_") && !self.client_id.starts_with("mock_") {
            return Err("PKCE code_verifier parameter is required for Google OAuth code exchange".to_string());
        }

        let redirect_uri = payload
            .redirect_uri
            .as_deref()
            .unwrap_or(&self.redirect_uri);

        let form_params = vec![
            ("client_id", self.client_id.as_str()),
            ("client_secret", self.client_secret.as_str()),
            ("code", payload.code.as_str()),
            ("grant_type", "authorization_code"),
            ("redirect_uri", redirect_uri),
            ("code_verifier", verifier),
        ];

        let res = self
            .client
            .post("https://oauth2.googleapis.com/token")
            .form(&form_params)
            .send()
            .await
            .map_err(|e| format!("Google OAuth token request failed: {e}"))?;

        if !res.status().is_success() {
            let err_text = res.text().await.unwrap_or_default();
            return Err(format!("Google OAuth token error: {err_text}"));
        }

        let token_resp: GoogleTokenResponse = res
            .json()
            .await
            .map_err(|e| format!("Failed to parse Google OAuth token response: {e}"))?;

        // Fetch User Info
        let userinfo_res = self
            .client
            .get("https://www.googleapis.com/oauth2/v3/userinfo")
            .bearer_auth(&token_resp.access_token)
            .send()
            .await
            .map_err(|e| format!("Google UserInfo request failed: {e}"))?;

        if !userinfo_res.status().is_success() {
            let err_text = userinfo_res.text().await.unwrap_or_default();
            return Err(format!("Google UserInfo error: {err_text}"));
        }

        #[derive(Deserialize)]
        struct RawUserInfo {
            sub: String,
            email: Option<String>,
            name: Option<String>,
            picture: Option<String>,
        }

        let raw_info: RawUserInfo = userinfo_res
            .json()
            .await
            .map_err(|e| format!("Failed to parse Google UserInfo response: {e}"))?;

        Ok(GoogleUserProfile {
            sub: raw_info.sub,
            email: raw_info.email,
            name: raw_info.name,
            picture: raw_info.picture,
            access_token: token_resp.access_token,
            refresh_token: token_resp.refresh_token,
        })
    }
}

fn urlencoding(input: &str) -> String {
    input
        .chars()
        .map(|c| match c {
            'A'..='Z' | 'a'..='z' | '0'..='9' | '-' | '_' | '.' | '~' => c.to_string(),
            _ => format!("%{:02X}", c as u32),
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn test_google_auth_url_generation() {
        let service = GoogleAuthService::new();
        let auth = service.get_auth_url();
        assert!(auth.url.contains("accounts.google.com"));
        assert!(auth.url.contains("response_type=code"));
        assert!(auth.url.contains("code_challenge_method=S256"));
        assert!(!auth.code_verifier.is_empty());
        assert!(!auth.state.is_empty());
    }

    #[tokio::test]
    async fn test_google_mock_code_exchange() {
        let service = GoogleAuthService::new();
        let payload = GoogleCallbackPayload {
            code: "mock_test_code_123".to_string(),
            state: Some("mock_state_123".to_string()),
            code_verifier: Some("test_verifier".to_string()),
            redirect_uri: None,
        };

        let profile = service.exchange_code(&payload).await.unwrap();
        assert!(profile.sub.contains("mock_tes"));
        assert!(profile.access_token.contains("ya29.mock"));
    }
}
