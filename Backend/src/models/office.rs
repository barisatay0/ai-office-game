use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, PartialOrd, Ord)]
#[serde(rename_all = "snake_case")]
pub enum OfficeTier {
    Garage = 1,
    CoWorkingHub = 2,
    TechOffice = 3,
    EnterpriseCampus = 4,
}

impl OfficeTier {
    pub fn max_agent_desks(&self) -> usize {
        match self {
            OfficeTier::Garage => 5,
            OfficeTier::CoWorkingHub => 8,
            OfficeTier::TechOffice => 14,
            OfficeTier::EnterpriseCampus => 25,
        }
    }

    pub fn upgrade_cost(&self) -> Option<u64> {
        match self {
            OfficeTier::Garage => Some(1500),
            OfficeTier::CoWorkingHub => Some(5000),
            OfficeTier::TechOffice => Some(15000),
            OfficeTier::EnterpriseCampus => None,
        }
    }

    pub fn next_tier(&self) -> Option<OfficeTier> {
        match self {
            OfficeTier::Garage => Some(OfficeTier::CoWorkingHub),
            OfficeTier::CoWorkingHub => Some(OfficeTier::TechOffice),
            OfficeTier::TechOffice => Some(OfficeTier::EnterpriseCampus),
            OfficeTier::EnterpriseCampus => None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ActiveBuffs {
    pub token_cost_discount_pct: f32,
    pub coding_speed_boost_pct: f32,
    pub max_retries_bonus: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OfficeState {
    pub tier: OfficeTier,
    pub max_desks: usize,
    pub active_desks_used: usize,
    pub equipped_furniture: Vec<String>,
    pub equipped_skins: std::collections::HashMap<String, String>, // AgentId -> SkinId
    pub active_buffs: ActiveBuffs,
}

impl Default for OfficeState {
    fn default() -> Self {
        Self {
            tier: OfficeTier::Garage,
            max_desks: OfficeTier::Garage.max_agent_desks(),
            active_desks_used: 0,
            equipped_furniture: vec!["desk_wood_01".into()],
            equipped_skins: std::collections::HashMap::new(),
            active_buffs: ActiveBuffs {
                token_cost_discount_pct: 0.0,
                coding_speed_boost_pct: 0.0,
                max_retries_bonus: 0,
            },
        }
    }
}
