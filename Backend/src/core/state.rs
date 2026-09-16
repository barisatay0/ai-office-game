use std::collections::{HashMap, HashSet};
use std::sync::Arc;
use tokio::sync::RwLock;

use crate::core::config::AppConfig;
use crate::bridge::event_bus::TelemetryEventBus;
use crate::models::employee::{default_employee_roster, EmployeeProfile};
use crate::models::office::OfficeState;
use crate::models::registry::CosmeticsRegistry;
use crate::orchestrator::fatigue::FatigueTracker;
use crate::services::registry::RegistryService;
use crate::sync::db::UserStateVector;

use crate::models::state::WorkspaceSettings;

#[derive(Clone)]
pub struct AppState {
    pub config: Arc<AppConfig>,
    pub event_bus: TelemetryEventBus,
    pub is_active_task: Arc<RwLock<bool>>,
    pub office_state: Arc<RwLock<OfficeState>>,
    pub cosmetics_registry: Arc<CosmeticsRegistry>,
    pub fatigue_tracker: Arc<RwLock<FatigueTracker>>,
    pub user_vector: Arc<RwLock<UserStateVector>>,
    pub active_oauth_states: Arc<RwLock<HashSet<String>>>,
    /// Dynamic employee roster — keyed by agent ID string.
    /// Initialized with the 5-person default team and mutated at runtime
    /// by hire/fire operations.
    pub employee_registry: Arc<RwLock<HashMap<String, EmployeeProfile>>>,
    pub workspace_issues: Arc<RwLock<Vec<crate::models::workspace::WorkspaceIssue>>>,
}

impl AppState {
    pub fn new(config: AppConfig, event_bus: TelemetryEventBus) -> Self {
        let registry = RegistryService::load_registry(None);
        let office = OfficeState::default();

        let initial_vector = UserStateVector {
            user_id: "default_user".into(),
            updated_at_timestamp: chrono::Utc::now().timestamp(),
            xp_points: 0,
            coin_balance: 1000, // Initial starter coins for testing store & office upgrades
            unlocked_items: vec!["desk_wood_01".into()],
            equipped_items: vec!["desk_wood_01".into()],
            office_tier: office.tier,
            tokens_used: 0,
            workspace_settings: WorkspaceSettings::default(),
            google_ai_enabled: false,
            google_access_token: None,
        };

        Self {
            config: Arc::new(config),
            event_bus,
            is_active_task: Arc::new(RwLock::new(false)),
            office_state: Arc::new(RwLock::new(office)),
            cosmetics_registry: Arc::new(registry),
            fatigue_tracker: Arc::new(RwLock::new(FatigueTracker::new())),
            user_vector: Arc::new(RwLock::new(initial_vector)),
            active_oauth_states: Arc::new(RwLock::new(HashSet::new())),
            employee_registry: Arc::new(RwLock::new(default_employee_roster())),
            workspace_issues: Arc::new(RwLock::new(Vec::new())),
        }
    }
}
