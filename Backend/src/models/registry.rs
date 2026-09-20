use serde::{Deserialize, Serialize};
use crate::models::office::OfficeTier;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ItemCategory {
    Desk,
    Skin,
    Gadget,
    Pet,
    Decor,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct PassivePerk {
    #[serde(default)]
    pub token_cost_discount_pct: f32,
    #[serde(default)]
    pub coding_speed_boost_pct: f32,
    #[serde(default)]
    pub max_retries_bonus: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CosmeticItem {
    #[serde(alias = "id", alias = "item_id", rename = "id")]
    pub item_id: String,
    pub name: String,
    pub category: ItemCategory,
    #[serde(alias = "priceCoins", alias = "cost_coins", rename = "priceCoins")]
    pub cost_coins: u64,
    #[serde(alias = "minTier", alias = "required_office_tier", rename = "minTier")]
    pub required_office_tier: OfficeTier,
    #[serde(default)]
    pub passive_perk: Option<PassivePerk>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CosmeticsRegistry {
    pub items: Vec<CosmeticItem>,
}

impl CosmeticsRegistry {
    pub fn default_registry() -> Self {
        Self {
            items: vec![
                CosmeticItem {
                    item_id: "desk_wood_01".into(),
                    name: "Classic Wooden Desk".into(),
                    category: ItemCategory::Desk,
                    cost_coins: 0,
                    required_office_tier: OfficeTier::Garage,
                    passive_perk: None,
                },
                CosmeticItem {
                    item_id: "desk_cyberpunk_01".into(),
                    name: "Neon Cyberpunk Workstation".into(),
                    category: ItemCategory::Desk,
                    cost_coins: 350,
                    required_office_tier: OfficeTier::Garage,
                    passive_perk: Some(PassivePerk {
                        token_cost_discount_pct: 5.0,
                        coding_speed_boost_pct: 10.0,
                        max_retries_bonus: 0,
                    }),
                },
                CosmeticItem {
                    item_id: "desk_mahogany_01".into(),
                    name: "Executive Mahogany Desk".into(),
                    category: ItemCategory::Desk,
                    cost_coins: 450,
                    required_office_tier: OfficeTier::CoWorkingHub,
                    passive_perk: Some(PassivePerk {
                        token_cost_discount_pct: 8.0,
                        coding_speed_boost_pct: 12.0,
                        max_retries_bonus: 0,
                    }),
                },
                CosmeticItem {
                    item_id: "skin_hacker_lead".into(),
                    name: "Cyber Hacker Team Lead".into(),
                    category: ItemCategory::Skin,
                    cost_coins: 500,
                    required_office_tier: OfficeTier::CoWorkingHub,
                    passive_perk: Some(PassivePerk {
                        token_cost_discount_pct: 10.0,
                        coding_speed_boost_pct: 15.0,
                        max_retries_bonus: 1,
                    }),
                },
                CosmeticItem {
                    item_id: "skin_wizard_hat".into(),
                    name: "Wizard Hat Developer Skin".into(),
                    category: ItemCategory::Skin,
                    cost_coins: 600,
                    required_office_tier: OfficeTier::TechOffice,
                    passive_perk: Some(PassivePerk {
                        token_cost_discount_pct: 12.0,
                        coding_speed_boost_pct: 18.0,
                        max_retries_bonus: 2,
                    }),
                },
                CosmeticItem {
                    item_id: "gadget_gold_coffee".into(),
                    name: "Golden Espresso Machine".into(),
                    category: ItemCategory::Gadget,
                    cost_coins: 800,
                    required_office_tier: OfficeTier::TechOffice,
                    passive_perk: Some(PassivePerk {
                        token_cost_discount_pct: 0.0,
                        coding_speed_boost_pct: 20.0,
                        max_retries_bonus: 2,
                    }),
                },
                CosmeticItem {
                    item_id: "pet_quantum_cat".into(),
                    name: "Quantum Code Cat".into(),
                    category: ItemCategory::Pet,
                    cost_coins: 1200,
                    required_office_tier: OfficeTier::EnterpriseCampus,
                    passive_perk: Some(PassivePerk {
                        token_cost_discount_pct: 15.0,
                        coding_speed_boost_pct: 25.0,
                        max_retries_bonus: 3,
                    }),
                },
                CosmeticItem {
                    item_id: "decor_arcade_01".into(),
                    name: "Retro Arcade Cabinet".into(),
                    category: ItemCategory::Decor,
                    cost_coins: 400,
                    required_office_tier: OfficeTier::Garage,
                    passive_perk: Some(PassivePerk {
                        token_cost_discount_pct: 5.0,
                        coding_speed_boost_pct: 5.0,
                        max_retries_bonus: 1,
                    }),
                },
            ],
        }
    }

    pub fn find_item(&self, item_id: &str) -> Option<&CosmeticItem> {
        self.items.iter().find(|i| i.item_id == item_id)
    }
}
