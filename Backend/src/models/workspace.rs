use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WorkspaceIssue {
    pub id: u64,
    pub title: String,
    pub description: String,
    pub status: String,
    pub priority: String,
    pub repo: String,
    #[serde(rename = "assignedAgent")]
    pub assigned_agent: Option<String>,
    #[serde(rename = "attemptCount")]
    pub attempt_count: Option<u32>,
    #[serde(rename = "maxAttempts")]
    pub max_attempts: Option<u32>,
}
