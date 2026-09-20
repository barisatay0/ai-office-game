use std::collections::HashMap;
use serde::{Deserialize, Serialize};
use tracing::info;
use crate::models::events::AgentId;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum FatigueStatus {
    Ready,
    Tired,
    Burnout,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentFatigueState {
    pub agent_id: AgentId,
    pub consecutive_failures: u32,
    pub status: FatigueStatus,
}

#[derive(Debug, Clone, Default)]
pub struct FatigueTracker {
    states: HashMap<AgentId, AgentFatigueState>,
}

impl FatigueTracker {
    pub fn new() -> Self {
        Self {
            states: HashMap::new(),
        }
    }

    pub fn record_failure(&mut self, agent_id: AgentId) -> FatigueStatus {
        let state = self.states.entry(agent_id.clone()).or_insert(AgentFatigueState {
            agent_id: agent_id.clone(),
            consecutive_failures: 0,
            status: FatigueStatus::Ready,
        });

        state.consecutive_failures += 1;
        if state.consecutive_failures >= 3 {
            state.status = FatigueStatus::Burnout;
            info!("Agent {:?} entered BURNOUT status after 3 consecutive failures.", agent_id);
        } else if state.consecutive_failures >= 2 {
            state.status = FatigueStatus::Tired;
        }

        state.status
    }

    pub fn record_success(&mut self, agent_id: &AgentId) {
        if let Some(state) = self.states.get_mut(agent_id) {
            state.consecutive_failures = 0;
            state.status = FatigueStatus::Ready;
        }
    }

    pub fn is_burnt_out(&self, agent_id: &AgentId) -> bool {
        if let Some(state) = self.states.get(agent_id) {
            state.status == FatigueStatus::Burnout
        } else {
            false
        }
    }

    pub fn rest_agent(&mut self, agent_id: &AgentId, item_used: &str) -> bool {
        info!("Resting agent {:?} using lounge item '{}'", agent_id, item_used);
        if let Some(state) = self.states.get_mut(agent_id) {
            state.consecutive_failures = 0;
            state.status = FatigueStatus::Ready;
            true
        } else {
            self.states.insert(agent_id.clone(), AgentFatigueState {
                agent_id: agent_id.clone(),
                consecutive_failures: 0,
                status: FatigueStatus::Ready,
            });
            true
        }
    }

    #[allow(dead_code)]
    pub fn get_all_states(&self) -> Vec<AgentFatigueState> {
        self.states.values().cloned().collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_fatigue_burnout_cycle() {
        let mut tracker = FatigueTracker::new();
        let agent = AgentId::backend_dev();

        assert_eq!(tracker.record_failure(agent.clone()), FatigueStatus::Ready);
        assert_eq!(tracker.record_failure(agent.clone()), FatigueStatus::Tired);
        assert_eq!(tracker.record_failure(agent.clone()), FatigueStatus::Burnout);

        assert!(tracker.is_burnt_out(&agent));

        assert!(tracker.rest_agent(&agent, "coffee_gold"));
        assert!(!tracker.is_burnt_out(&agent));
    }
}
