use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum EventType {
    AgentStateChange,
    FileAccessed,
    PatchApplied,
    VerificationStatus,
    PrDelivered,
    ErrorOccurred,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Hash)]
#[serde(rename_all = "snake_case")]
pub enum AgentId {
    TeamLead,
    FrontendDev,
    BackendDev,
    DevopsDev,
    CodeReviewer,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum AgentState {
    Idle,
    Planning,
    Coding,
    Reviewing,
    Verifying,
    Burnout,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct EventMetadata {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub target_file: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub active_action: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub thought_process: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub attempt_number: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub max_attempts: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pr_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_message: Option<String>,
    // Audio & Visual FX Telemetry Metadata
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sfx_trigger: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub vfx_trigger: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TelemetryEvent {
    pub event_id: String,
    pub timestamp_utc: i64,
    pub issue_number: u64,
    pub event_type: EventType,
    pub agent_id: AgentId,
    pub current_state: AgentState,
    pub metadata: EventMetadata,
}

impl TelemetryEvent {
    pub fn new(
        issue_number: u64,
        event_type: EventType,
        agent_id: AgentId,
        current_state: AgentState,
        metadata: EventMetadata,
    ) -> Self {
        Self {
            event_id: format!("evt_{}", uuid::Uuid::new_v4().simple()),
            timestamp_utc: chrono::Utc::now().timestamp(),
            issue_number,
            event_type,
            agent_id,
            current_state,
            metadata,
        }
    }
}
