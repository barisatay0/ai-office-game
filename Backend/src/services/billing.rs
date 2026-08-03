use hmac::{Hmac, Mac};
use sha2::Sha256;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tracing::info;
use crate::sync::db::UserStateVector;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StripeEvent {
    pub id: String,
    pub r#type: String,
    pub data: StripeData,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StripeData {
    pub object: Value,
}

pub struct BillingService;

impl BillingService {
    /// Perform exact cryptographic HMAC-SHA256 Stripe Webhook signature verification
    pub fn validate_signature(sig_header: Option<&str>, raw_body: &[u8]) -> Result<(), String> {
        let secret = std::env::var("STRIPE_WEBHOOK_SECRET")
            .map_err(|_| "STRIPE_WEBHOOK_SECRET env var not set".to_string())?;
        let sig = sig_header.ok_or("Missing Stripe-Signature header")?;

        let ts = sig
            .split(',')
            .find_map(|p| p.trim().strip_prefix("t="))
            .ok_or("Stripe-Signature missing t= field")?;
        let v1 = sig
            .split(',')
            .find_map(|p| p.trim().strip_prefix("v1="))
            .ok_or("Stripe-Signature missing v1= field")?;

        let signed = format!("{}.{}", ts, String::from_utf8_lossy(raw_body));
        let mut mac = Hmac::<Sha256>::new_from_slice(secret.as_bytes())
            .map_err(|e| format!("HMAC init: {e}"))?;
        mac.update(signed.as_bytes());
        let computed = hex::encode(mac.finalize().into_bytes());

        if computed.to_lowercase() != v1.to_lowercase() {
            return Err("Stripe HMAC-SHA256 signature verification FAILED".into());
        }
        Ok(())
    }

    pub fn handle_webhook_event(
        event: StripeEvent,
        user_vector: &mut UserStateVector,
    ) -> Result<String, String> {
        info!("Processing Stripe Webhook Event: {}", event.r#type);

        match event.r#type.as_str() {
            "checkout.session.completed" | "invoice.payment_succeeded" => {
                user_vector.coin_balance += 5000;
                user_vector.tokens_used = user_vector.tokens_used.saturating_sub(100_000);
                user_vector.workspace_settings.subscription_mode = "managed_pro".to_string();

                let msg = format!("Subscription active! Deposited 5,000 bonus coins and granted Managed Pro tier for user {}", user_vector.user_id);
                info!("{msg}");
                Ok(msg)
            }
            "customer.subscription.deleted" => {
                user_vector.workspace_settings.subscription_mode = "byok_free".to_string();
                let msg = format!("Subscription cancelled. Downgraded user {} to Free BYOK mode.", user_vector.user_id);
                info!("{msg}");
                Ok(msg)
            }
            _ => Ok(format!("Ignored event type: {}", event.r#type)),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::office::OfficeTier;
    use crate::models::state::WorkspaceSettings;

    #[test]
    fn test_stripe_webhook_processing() {
        let mut user = UserStateVector {
            user_id: "user_stripe_1".into(),
            updated_at_timestamp: 100,
            xp_points: 100,
            coin_balance: 500,
            unlocked_items: vec![],
            equipped_items: vec![],
            office_tier: OfficeTier::Garage,
            tokens_used: 50000,
            workspace_settings: WorkspaceSettings {
                subscription_mode: "free".into(),
                ..Default::default()
            },
            google_ai_enabled: false,
            google_access_token: None,
        };

        let event = StripeEvent {
            id: "evt_stripe_100".into(),
            r#type: "checkout.session.completed".into(),
            data: StripeData { object: serde_json::json!({}) },
        };

        let res = BillingService::handle_webhook_event(event, &mut user);
        assert!(res.is_ok());
        assert_eq!(user.coin_balance, 5500);
        assert_eq!(user.workspace_settings.subscription_mode, "managed_pro");
    }

    #[test]
    fn test_stripe_hmac_verification() {
        std::env::set_var("STRIPE_WEBHOOK_SECRET", "whsec_test_secret_123");
        let payload = b"{\"id\":\"evt_test\"}";
        let ts = "1700000000";

        // Compute valid signature for test
        let signed = format!("{}.{}", ts, String::from_utf8_lossy(payload));
        let mut mac = Hmac::<Sha256>::new_from_slice(b"whsec_test_secret_123").unwrap();
        mac.update(signed.as_bytes());
        let expected_v1 = hex::encode(mac.finalize().into_bytes());

        let sig_header = format!("t={},v1={}", ts, expected_v1);
        let res = BillingService::validate_signature(Some(&sig_header), payload);
        assert!(res.is_ok());
    }
}
