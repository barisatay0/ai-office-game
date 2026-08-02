use aes_gcm::{
    aead::{Aead, KeyInit},
    Aes256Gcm, Nonce, Key
};
use axum::{
    extract::FromRequestParts,
    http::{header, request::Parts, StatusCode},
};
use jsonwebtoken::{decode, encode, DecodingKey, EncodingKey, Header, Validation};
use rand::RngCore;
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Claims {
    pub sub: String,
    pub user_id: String,
    pub exp: usize,
    pub iat: usize,
}

fn get_jwt_secret() -> Vec<u8> {
    match std::env::var("JWT_SECRET") {
        Ok(s) => s.into_bytes(),
        Err(_) => {
            tracing::warn!("JWT_SECRET environment variable not set! Using development fallback secret.");
            b"ai_office_dynamic_runtime_jwt_secret_key_2026".to_vec()
        }
    }
}

fn get_aes_key() -> [u8; 32] {
    if let Ok(key_str) = std::env::var("ENCRYPTION_KEY") {
        let bytes = key_str.as_bytes();
        if bytes.len() >= 32 {
            let mut key = [0u8; 32];
            key.copy_from_slice(&bytes[..32]);
            return key;
        }
    }
    tracing::warn!("ENCRYPTION_KEY environment variable not set! Using 32-byte development fallback key.");
    *b"0123456789abcdef0123456789abcdef"
}

pub fn encode_jwt(user_id: &str, secret: Option<&[u8]>) -> Result<String, String> {
    let default_sec = get_jwt_secret();
    let key_bytes = secret.unwrap_or(&default_sec);
    let now = chrono::Utc::now().timestamp() as usize;
    let exp = now + (24 * 3600); // 24 hours validity

    let claims = Claims {
        sub: user_id.to_string(),
        user_id: user_id.to_string(),
        exp,
        iat: now,
    };

    encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(key_bytes),
    )
    .map_err(|e| format!("JWT Encoding Error: {e}"))
}

pub fn decode_jwt(token: &str, secret: Option<&[u8]>) -> Result<Claims, String> {
    let default_sec = get_jwt_secret();
    let key_bytes = secret.unwrap_or(&default_sec);
    let token_data = decode::<Claims>(
        token,
        &DecodingKey::from_secret(key_bytes),
        &Validation::default(),
    )
    .map_err(|e| format!("JWT Validation Error: {e}"))?;

    Ok(token_data.claims)
}

/// AES-256-GCM encryption at rest for sensitive user API keys and OAuth tokens.
pub fn encrypt_key_at_rest(plaintext: &str, key_bytes: Option<&[u8; 32]>) -> Result<String, String> {
    let default_key = get_aes_key();
    let key_arr = key_bytes.unwrap_or(&default_key);
    let cipher = Aes256Gcm::new(Key::<Aes256Gcm>::from_slice(key_arr));

    let mut nonce_bytes = [0u8; 12];
    rand::rng().fill_bytes(&mut nonce_bytes);
    let nonce = Nonce::from_slice(&nonce_bytes);

    let ciphertext = cipher
        .encrypt(nonce, plaintext.as_bytes())
        .map_err(|e| format!("AES Encryption Error: {e}"))?;

    let mut combined = nonce_bytes.to_vec();
    combined.extend(ciphertext);

    Ok(hex::encode(combined))
}

/// AES-256-GCM decryption at rest for sensitive user API keys and OAuth tokens.
pub fn decrypt_key_at_rest(hex_ciphertext: &str, key_bytes: Option<&[u8; 32]>) -> Result<String, String> {
    let default_key = get_aes_key();
    let key_arr = key_bytes.unwrap_or(&default_key);
    let combined = hex::decode(hex_ciphertext).map_err(|e| format!("Hex decode error: {e}"))?;

    if combined.len() < 12 {
        return Err("Invalid ciphertext length".into());
    }

    let (nonce_bytes, ciphertext) = combined.split_at(12);
    let cipher = Aes256Gcm::new(Key::<Aes256Gcm>::from_slice(key_arr));
    let nonce = Nonce::from_slice(nonce_bytes);

    let decrypted = cipher
        .decrypt(nonce, ciphertext)
        .map_err(|e| format!("AES Decryption Error: {e}"))?;

    String::from_utf8(decrypted).map_err(|e| format!("UTF-8 decoding error: {e}"))
}

#[derive(Debug, Clone)]
pub struct AuthenticatedUser {
    pub user_id: String,
}

impl<S> FromRequestParts<S> for AuthenticatedUser
where
    S: Send + Sync,
{
    type Rejection = (StatusCode, String);

    async fn from_request_parts(parts: &mut Parts, _state: &S) -> Result<Self, Self::Rejection> {
        if let Some(auth_header) = parts.headers.get(header::AUTHORIZATION) {
            if let Ok(auth_str) = auth_header.to_str() {
                if auth_str.starts_with("Bearer ") {
                    let token = &auth_str[7..];
                    match decode_jwt(token, None) {
                        Ok(claims) => return Ok(AuthenticatedUser { user_id: claims.user_id }),
                        Err(err) => return Err((StatusCode::UNAUTHORIZED, err)),
                    }
                }
            }
        }
        Err((StatusCode::UNAUTHORIZED, "Missing or invalid Authorization header".into()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_jwt_lifecycle() {
        let user_id = "user_oauth_123";
        let token = encode_jwt(user_id, None).unwrap();
        let decoded = decode_jwt(&token, None).unwrap();
        assert_eq!(decoded.user_id, user_id);
    }

    #[test]
    fn test_aes_gcm_encryption_decryption() {
        let api_key = "sk-proj-super-secret-openai-key-999";
        let encrypted = encrypt_key_at_rest(api_key, None).unwrap();
        assert_ne!(api_key, encrypted);

        let decrypted = decrypt_key_at_rest(&encrypted, None).unwrap();
        assert_eq!(api_key, decrypted);
    }
}
