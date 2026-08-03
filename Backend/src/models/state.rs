use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WorkspaceSettings {
    #[serde(default = "default_theme")]
    pub theme: String,
    #[serde(default = "default_subscription_mode")]
    pub subscription_mode: String,
    #[serde(default)]
    pub auto_sync_enabled: bool,
    #[serde(default = "default_max_agents")]
    pub max_parallel_agents: usize,
}

fn default_theme() -> String {
    "dark".to_string()
}

fn default_subscription_mode() -> String {
    "free".to_string()
}

fn default_max_agents() -> usize {
    5
}

impl Default for WorkspaceSettings {
    fn default() -> Self {
        Self {
            theme: default_theme(),
            subscription_mode: default_subscription_mode(),
            auto_sync_enabled: true,
            max_parallel_agents: default_max_agents(),
        }
    }
}
