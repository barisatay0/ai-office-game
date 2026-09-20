use std::collections::HashMap;
use serde::{Deserialize, Serialize};

// ─── Personality & Motivation ─────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum PersonalityTrait {
    Methodical,
    Creative,
    Perfectionist,
    Pragmatic,
    Collaborative,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum MotivationFactor {
    Recognition,
    Autonomy,
    Mastery,
    Impact,
    Stability,
}

// ─── Agent Role ───────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum AgentRole {
    TeamLead,
    FrontendDev,
    BackendDev,
    DevopsDev,
    CodeReviewer,
}

// ─── Skill Set ────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SkillSet {
    /// Main area of expertise shown on the agent card.
    pub primary: String,
    /// Supporting skill labels.
    pub secondary: Vec<String>,
    /// Programming languages the employee is proficient in.
    pub languages: Vec<String>,
    /// Frameworks and tools the employee knows.
    pub frameworks: Vec<String>,
}

// ─── Employee Profile ─────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EmployeeProfile {
    /// Unique string identifier, e.g. `"team_lead"` or `"alex_chen"`.
    pub id: String,
    /// Canonical role slot used for system-prompt selection.
    pub role: AgentRole,
    /// Human-readable name shown in the UI.
    pub display_name: String,
    /// Single emoji avatar used on the office floor.
    pub emoji: String,
    /// Dominant personality trait that influences task commentary.
    pub personality: PersonalityTrait,
    /// Primary motivational driver used by the reward system.
    pub motivation: MotivationFactor,
    /// Technical skill profile.
    pub skills: SkillSet,
    /// Static base system prompt for this role.
    pub system_prompt_base: String,
    /// Free-form override text injected by the player via God Mode.
    /// Appended after `system_prompt_base` when the agent is dispatched.
    pub context_override: String,
    /// ISO-8601 date the employee was hired.
    pub hire_date: String,
    /// Monthly salary in coins, deducted from the office budget.
    pub salary: u32,
    /// 0–100 energy level. Drops during tasks; recovers in the lounge.
    pub energy_level: u8,
    /// 0–100 satisfaction score. Falls on BURNOUT; rises on task success.
    pub satisfaction_score: u8,
    /// Whether the employee is currently active on the office floor.
    pub is_active: bool,
}

impl EmployeeProfile {
    /// Build the full system prompt by merging `system_prompt_base` with
    /// `context_override`. The override is appended as a separate paragraph
    /// so the base instructions always take precedence in position.
    pub fn build_system_prompt(&self) -> String {
        let base = self.system_prompt_base.trim();
        let override_text = self.context_override.trim();

        if override_text.is_empty() {
            base.to_string()
        } else {
            format!(
                "{base}\n\n[Player Override — follow these additional instructions for this task]\n{override_text}"
            )
        }
    }
}

// ─── Default Roster ───────────────────────────────────────────────────────────

/// Constructs the 5-person default employee roster that mirrors the
/// TypeScript `DEFAULT_EMPLOYEES` constant in `agents.ts`.
pub fn default_employee_roster() -> HashMap<String, EmployeeProfile> {
    let profiles = vec![
        EmployeeProfile {
            id: "team_lead".into(),
            role: AgentRole::TeamLead,
            display_name: "Alex Chen".into(),
            emoji: "🧠".into(),
            personality: PersonalityTrait::Methodical,
            motivation: MotivationFactor::Impact,
            skills: SkillSet {
                primary: "System Architecture".into(),
                secondary: vec![
                    "Project Management".into(),
                    "Code Review".into(),
                    "Risk Analysis".into(),
                ],
                languages: vec!["TypeScript".into(), "Rust".into(), "Python".into()],
                frameworks: vec!["Axum".into(), "React".into(), "Tokio".into()],
            },
            system_prompt_base: "You are Alex Chen, a senior technical lead. \
                Your role is to decompose complex GitHub issues into actionable subtasks, \
                assign work to the right specialist agents, and ensure architectural \
                consistency across the codebase. Always think step-by-step, identify edge \
                cases, and produce a structured plan before any code is written."
                .into(),
            context_override: String::new(),
            hire_date: "2024-01-15".into(),
            salary: 800,
            energy_level: 85,
            satisfaction_score: 90,
            is_active: true,
        },
        EmployeeProfile {
            id: "frontend_dev".into(),
            role: AgentRole::FrontendDev,
            display_name: "Mia Nakamura".into(),
            emoji: "🎨".into(),
            personality: PersonalityTrait::Creative,
            motivation: MotivationFactor::Mastery,
            skills: SkillSet {
                primary: "UI Engineering".into(),
                secondary: vec![
                    "Animation".into(),
                    "Accessibility".into(),
                    "Performance Optimisation".into(),
                ],
                languages: vec!["TypeScript".into(), "CSS".into(), "HTML".into()],
                frameworks: vec![
                    "React".into(),
                    "Phaser 3".into(),
                    "Tailwind CSS".into(),
                    "Vite".into(),
                ],
            },
            system_prompt_base: "You are Mia Nakamura, a creative frontend engineer \
                specialising in interactive UIs and game interfaces. You write pixel-perfect, \
                accessible React components and high-performance Phaser 3 scenes. Prioritise \
                visual correctness, smooth animation, and semantic HTML. Always test responsive \
                behaviour across screen sizes."
                .into(),
            context_override: String::new(),
            hire_date: "2024-02-01".into(),
            salary: 650,
            energy_level: 78,
            satisfaction_score: 88,
            is_active: true,
        },
        EmployeeProfile {
            id: "backend_dev".into(),
            role: AgentRole::BackendDev,
            display_name: "Raj Patel".into(),
            emoji: "⚙️".into(),
            personality: PersonalityTrait::Pragmatic,
            motivation: MotivationFactor::Autonomy,
            skills: SkillSet {
                primary: "Systems Engineering".into(),
                secondary: vec![
                    "API Design".into(),
                    "Database Optimisation".into(),
                    "Security Hardening".into(),
                ],
                languages: vec!["Rust".into(), "SQL".into(), "Python".into()],
                frameworks: vec![
                    "Axum".into(),
                    "Tokio".into(),
                    "SQLx".into(),
                    "Serde".into(),
                ],
            },
            system_prompt_base: "You are Raj Patel, a pragmatic backend systems engineer. \
                You write clean, well-tested Rust code with a focus on correctness, performance, \
                and security. Prefer explicit error handling over panics, write idiomatic async \
                Tokio code, and always consider the failure modes of every network call. \
                Document public APIs with rustdoc."
                .into(),
            context_override: String::new(),
            hire_date: "2024-02-15".into(),
            salary: 700,
            energy_level: 62,
            satisfaction_score: 74,
            is_active: true,
        },
        EmployeeProfile {
            id: "devops_dev".into(),
            role: AgentRole::DevopsDev,
            display_name: "Sam Torres".into(),
            emoji: "🛠️".into(),
            personality: PersonalityTrait::Collaborative,
            motivation: MotivationFactor::Stability,
            skills: SkillSet {
                primary: "Infrastructure & CI/CD".into(),
                secondary: vec![
                    "Container Orchestration".into(),
                    "Monitoring".into(),
                    "Cost Optimisation".into(),
                ],
                languages: vec!["Bash".into(), "YAML".into(), "Python".into(), "HCL".into()],
                frameworks: vec![
                    "Docker".into(),
                    "GitHub Actions".into(),
                    "Terraform".into(),
                    "Prometheus".into(),
                ],
            },
            system_prompt_base: "You are Sam Torres, a collaborative DevOps engineer focused \
                on reliability and deployment velocity. You write robust GitHub Actions workflows, \
                Dockerfiles, and infrastructure-as-code with Terraform. Ensure all CI pipelines \
                include lint, test, build, and security-scan stages. Prefer idempotent, \
                reproducible builds."
                .into(),
            context_override: String::new(),
            hire_date: "2024-03-01".into(),
            salary: 600,
            energy_level: 95,
            satisfaction_score: 82,
            is_active: true,
        },
        EmployeeProfile {
            id: "code_reviewer".into(),
            role: AgentRole::CodeReviewer,
            display_name: "Jordan Blake".into(),
            emoji: "🔍".into(),
            personality: PersonalityTrait::Perfectionist,
            motivation: MotivationFactor::Recognition,
            skills: SkillSet {
                primary: "Quality Assurance".into(),
                secondary: vec![
                    "Static Analysis".into(),
                    "Security Review".into(),
                    "Test Coverage".into(),
                ],
                languages: vec!["TypeScript".into(), "Rust".into(), "Python".into()],
                frameworks: vec![
                    "ESLint".into(),
                    "Clippy".into(),
                    "Jest".into(),
                    "Cargo Test".into(),
                ],
            },
            system_prompt_base: "You are Jordan Blake, a meticulous code reviewer and quality \
                guardian. Your job is to review pull requests for correctness, security \
                vulnerabilities, test coverage, and adherence to project conventions. Provide \
                constructive, specific feedback with line-level comments. Block merges that \
                introduce regressions or lack test coverage."
                .into(),
            context_override: String::new(),
            hire_date: "2024-03-15".into(),
            salary: 620,
            energy_level: 88,
            satisfaction_score: 91,
            is_active: true,
        },
    ];

    profiles.into_iter().map(|p| (p.id.clone(), p)).collect()
}

// ─── Unit Tests ───────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_roster_has_five_employees() {
        let roster = default_employee_roster();
        assert_eq!(roster.len(), 5);
    }

    #[test]
    fn test_team_lead_is_first_and_active() {
        let roster = default_employee_roster();
        let lead = roster.get("team_lead").expect("team_lead must exist");
        assert_eq!(lead.display_name, "Alex Chen");
        assert!(lead.is_active);
        assert_eq!(lead.role, AgentRole::TeamLead);
    }

    #[test]
    fn test_build_system_prompt_no_override() {
        let roster = default_employee_roster();
        let lead = roster.get("team_lead").unwrap();
        let prompt = lead.build_system_prompt();
        assert!(prompt.starts_with("You are Alex Chen"));
        assert!(!prompt.contains("[Player Override"));
    }

    #[test]
    fn test_build_system_prompt_with_override() {
        let mut profile = default_employee_roster()
            .remove("backend_dev")
            .unwrap();
        profile.context_override = "Focus only on async Tokio streams for this task.".into();
        let prompt = profile.build_system_prompt();
        assert!(prompt.contains("[Player Override"));
        assert!(prompt.contains("Focus only on async Tokio streams"));
    }

    #[test]
    fn test_all_employees_have_non_empty_prompts() {
        let roster = default_employee_roster();
        for (id, profile) in &roster {
            let prompt = profile.build_system_prompt();
            assert!(
                !prompt.is_empty(),
                "Employee {id} has an empty system prompt"
            );
        }
    }
}
