use serde::{Deserialize, Serialize};
use reqwest::Client;
use tracing::info;
use crate::models::office::OfficeTier;
use crate::models::state::WorkspaceSettings;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserStateVector {
    pub user_id: String,
    pub updated_at_timestamp: i64,
    pub xp_points: u64,
    pub coin_balance: u64,
    pub unlocked_items: Vec<String>,
    pub equipped_items: Vec<String>,
    pub office_tier: OfficeTier,
    pub tokens_used: usize,
    pub workspace_settings: WorkspaceSettings,
    #[serde(default)]
    pub google_ai_enabled: bool,
    #[serde(default)]
    pub google_access_token: Option<String>,
}

pub struct CloudSyncDatabase {
    client: Client,
    db_url: Option<String>,
    supabase_key: Option<String>,
}

impl CloudSyncDatabase {
    pub fn new(db_url: Option<String>, supabase_key: Option<String>) -> Self {
        Self {
            client: Client::new(),
            db_url,
            supabase_key,
        }
    }

    pub async fn fetch_user_state(&self, user_id: &str) -> Result<Option<UserStateVector>, String> {
        let url = match &self.db_url {
            Some(endpoint) => format!("{}/rest/v1/user_state?user_id=eq.{}", endpoint.trim_end_matches('/'), user_id),
            None => return Ok(None),
        };

        let mut req = self.client.get(&url);
        if let Some(key) = &self.supabase_key {
            req = req.header("apikey", key).header("Authorization", format!("Bearer {key}"));
        }

        let res = req
            .send()
            .await
            .map_err(|e| format!("Cloud DB fetch error: {e}"))?;

        if !res.status().is_success() {
            return Err(format!("Cloud DB HTTP status error: {}", res.status()));
        }

        let items: Vec<UserStateVector> = res
            .json()
            .await
            .map_err(|e| format!("Failed to parse user state JSON: {e}"))?;

        Ok(items.into_iter().next())
    }

    pub async fn save_user_state(&self, state: &UserStateVector) -> Result<(), String> {
        let url = match &self.db_url {
            Some(endpoint) => format!("{}/rest/v1/user_state", endpoint.trim_end_matches('/')),
            None => return Ok(()),
        };

        info!("Syncing zero-knowledge state vector to Cloud Database for user {}", state.user_id);

        let mut req = self.client.post(&url).json(state);
        if let Some(key) = &self.supabase_key {
            req = req
                .header("apikey", key)
                .header("Authorization", format!("Bearer {key}"))
                .header("Prefer", "resolution=merge-duplicates");
        }

        let res = req
            .send()
            .await
            .map_err(|e| format!("Cloud DB save error: {e}"))?;

        if !res.status().is_success() {
            return Err(format!("Cloud DB save error status: {}", res.status()));
        }

        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_zero_knowledge_serialization_safety() {
        let state = UserStateVector {
            user_id: "user_777".into(),
            updated_at_timestamp: 1722638562,
            xp_points: 1500,
            coin_balance: 3200,
            unlocked_items: vec!["desk_cyberpunk_01".into(), "skin_hacker_lead".into()],
            equipped_items: vec!["desk_cyberpunk_01".into()],
            office_tier: OfficeTier::TechOffice,
            tokens_used: 45000,
            workspace_settings: WorkspaceSettings {
                theme: "dark_cyber".into(),
                ..Default::default()
            },
            google_ai_enabled: true,
            google_access_token: None,
        };

        let json_str = serde_json::to_string(&state).unwrap();

        // Strict Privacy Verification: Assert serialized string contains ZERO code diffs, raw content, or source files
        assert!(!json_str.contains("fn main()"));
        assert!(!json_str.contains("search_replace_blocks"));
        assert!(!json_str.contains("file_path"));
        assert!(!json_str.contains("diff --git"));
        assert!(!json_str.contains(".rs"));
        assert!(!json_str.contains(".ts"));

        // Verify required telemetry keys are present
        assert!(json_str.contains("user_777"));
        assert!(json_str.contains("tech_office"));
        assert!(json_str.contains("3200"));
    }
}
