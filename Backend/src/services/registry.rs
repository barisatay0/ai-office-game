use std::path::Path;
use tracing::{info, warn};
use crate::models::registry::CosmeticsRegistry;

pub struct RegistryService;

impl RegistryService {
    pub fn load_registry(custom_path: Option<&str>) -> CosmeticsRegistry {
        if let Some(path_str) = custom_path {
            let path = Path::new(path_str);
            if path.exists() {
                if let Ok(content) = std::fs::read_to_string(path) {
                    if let Ok(registry) = serde_json::from_str::<CosmeticsRegistry>(&content) {
                        info!("Loaded data-driven cosmetics registry from {}", path_str);
                        return registry;
                    }
                }
            }
            warn!("Failed to load registry from {path_str}. Falling back to default registry.");
        }
        CosmeticsRegistry::default_registry()
    }
}
