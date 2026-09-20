use tracing::warn;
use crate::models::office::OfficeTier;

pub struct CapacityGuard;

impl CapacityGuard {
    pub fn check_capacity(
        current_tier: OfficeTier,
        requested_agent_count: usize,
    ) -> Result<(), String> {
        let max_desks = current_tier.max_agent_desks();
        if requested_agent_count > max_desks {
            let err_msg = format!(
                "Capacity Exceeded Guard: Current office tier {:?} allows maximum {} agent desk(s), but {} were requested. Upgrade office tier via /api/office/upgrade-tier.",
                current_tier, max_desks, requested_agent_count
            );
            warn!("{err_msg}");
            Err(err_msg)
        } else {
            Ok(())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_capacity_guard_garage() {
        let tier = OfficeTier::Garage;
        assert!(CapacityGuard::check_capacity(tier, 5).is_ok());
        assert!(CapacityGuard::check_capacity(tier, 6).is_err());
    }

    #[test]
    fn test_capacity_guard_enterprise() {
        let tier = OfficeTier::EnterpriseCampus;
        assert!(CapacityGuard::check_capacity(tier, 25).is_ok());
        assert!(CapacityGuard::check_capacity(tier, 26).is_err());
    }
}
