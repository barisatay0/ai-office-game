use tracing::info;
use crate::sync::db::UserStateVector;

pub struct StateReconciler;

impl StateReconciler {
    /// Reconcile local and remote user state vectors using Last-Write-Wins (LWW)
    /// combined with field-level merging for accumulated assets (XP, Coins, Unlocked items, Tokens used).
    pub fn reconcile(local: &UserStateVector, remote: &UserStateVector) -> UserStateVector {
        info!(
            "Reconciling state vectors (Local TS: {}, Remote TS: {})",
            local.updated_at_timestamp, remote.updated_at_timestamp
        );

        // Highest timestamp wins for base settings, office tier, and equipped items
        let latest_ts = local.updated_at_timestamp.max(remote.updated_at_timestamp);
        let (settings, tier, equipped) = if local.updated_at_timestamp >= remote.updated_at_timestamp {
            (local.workspace_settings.clone(), local.office_tier, local.equipped_items.clone())
        } else {
            (remote.workspace_settings.clone(), remote.office_tier, remote.equipped_items.clone())
        };

        // Merge accumulated XP, Coins, and Tokens Used (take max)
        let xp_points = local.xp_points.max(remote.xp_points);
        let coin_balance = local.coin_balance.max(remote.coin_balance);
        let tokens_used = local.tokens_used.max(remote.tokens_used);

        // Deduplicate and union unlocked office items across devices
        let mut unlocked_set = std::collections::HashSet::new();
        for item in &local.unlocked_items {
            unlocked_set.insert(item.clone());
        }
        for item in &remote.unlocked_items {
            unlocked_set.insert(item.clone());
        }

        let mut unlocked_items: Vec<String> = unlocked_set.into_iter().collect();
        unlocked_items.sort();

        let (google_ai_enabled, google_access_token) = if local.updated_at_timestamp >= remote.updated_at_timestamp {
            (local.google_ai_enabled, local.google_access_token.clone().or_else(|| remote.google_access_token.clone()))
        } else {
            (remote.google_ai_enabled, remote.google_access_token.clone().or_else(|| local.google_access_token.clone()))
        };

        UserStateVector {
            user_id: local.user_id.clone(),
            updated_at_timestamp: latest_ts,
            xp_points,
            coin_balance,
            unlocked_items,
            equipped_items: equipped,
            office_tier: tier,
            tokens_used,
            workspace_settings: settings,
            google_ai_enabled,
            google_access_token,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::office::OfficeTier;
    use crate::models::state::WorkspaceSettings;

    #[test]
    fn test_reconciliation_merging() {
        let local = UserStateVector {
            user_id: "user_1".into(),
            updated_at_timestamp: 100,
            xp_points: 50,
            coin_balance: 100,
            unlocked_items: vec!["desk_wood_01".into()],
            equipped_items: vec!["desk_wood_01".into()],
            office_tier: OfficeTier::Garage,
            tokens_used: 500,
            workspace_settings: WorkspaceSettings {
                theme: "dark".into(),
                ..Default::default()
            },
            google_ai_enabled: false,
            google_access_token: None,
        };

        let remote = UserStateVector {
            user_id: "user_1".into(),
            updated_at_timestamp: 200,
            xp_points: 80,
            coin_balance: 90,
            unlocked_items: vec!["desk_cyberpunk_01".into()],
            equipped_items: vec!["desk_cyberpunk_01".into()],
            office_tier: OfficeTier::CoWorkingHub,
            tokens_used: 1200,
            workspace_settings: WorkspaceSettings {
                theme: "synthwave".into(),
                ..Default::default()
            },
            google_ai_enabled: true,
            google_access_token: Some("mock_token".into()),
        };

        let merged = StateReconciler::reconcile(&local, &remote);
        assert_eq!(merged.updated_at_timestamp, 200);
        assert_eq!(merged.xp_points, 80);
        assert_eq!(merged.coin_balance, 100);
        assert_eq!(merged.tokens_used, 1200);
        assert_eq!(merged.office_tier, OfficeTier::CoWorkingHub);
        assert_eq!(merged.unlocked_items, vec!["desk_cyberpunk_01", "desk_wood_01"]);
        assert_eq!(merged.workspace_settings.theme, "synthwave");
        assert_eq!(merged.google_ai_enabled, true);
    }

    #[test]
    fn test_reconciliation_google_ai_opt_out() {
        let local = UserStateVector {
            user_id: "user_1".into(),
            updated_at_timestamp: 300, // Newer local state where user disabled Google AI
            xp_points: 100,
            coin_balance: 200,
            unlocked_items: vec!["desk_wood_01".into()],
            equipped_items: vec!["desk_wood_01".into()],
            office_tier: OfficeTier::Garage,
            tokens_used: 500,
            workspace_settings: WorkspaceSettings {
                theme: "dark".into(),
                ..Default::default()
            },
            google_ai_enabled: false,
            google_access_token: None,
        };

        let remote = UserStateVector {
            user_id: "user_1".into(),
            updated_at_timestamp: 200, // Older remote state where Google AI was enabled
            xp_points: 80,
            coin_balance: 90,
            unlocked_items: vec!["desk_wood_01".into()],
            equipped_items: vec!["desk_wood_01".into()],
            office_tier: OfficeTier::Garage,
            tokens_used: 400,
            workspace_settings: WorkspaceSettings {
                theme: "dark".into(),
                ..Default::default()
            },
            google_ai_enabled: true,
            google_access_token: Some("old_token".into()),
        };

        let merged = StateReconciler::reconcile(&local, &remote);
        assert_eq!(merged.updated_at_timestamp, 300);
        assert_eq!(merged.google_ai_enabled, false);
    }
}
