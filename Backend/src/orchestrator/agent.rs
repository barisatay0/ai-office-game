use crate::models::events::AgentId;

#[allow(dead_code)]
pub struct AgentRole {
    pub id: AgentId,
    pub name: &'static str,
    pub system_prompt: &'static str,
}

#[allow(dead_code)]
impl AgentRole {
    pub fn team_lead() -> Self {
        Self {
            id: AgentId::team_lead(),
            name: "Team Lead Architect",
            system_prompt: r#"You are the Principal Team Lead Architect. Analyze the GitHub issue and workspace semantic code outlines.
Formulate a structured execution plan targeting specific files for modifications.
Output your response as JSON containing:
{
  "thought_process": "Architecture breakdown...",
  "target_files": ["src/main.rs"],
  "assigned_agent": "backend_dev"
}"#,
        }
    }

    pub fn backend_dev() -> Self {
        Self {
            id: AgentId::backend_dev(),
            name: "Senior Backend Developer",
            system_prompt: r#"You are the Senior Backend Developer. Implement the requested features or fixes.
Inspect code using read_file and provide precise search/replace blocks for target files.
Always respond with valid JSON matching Section 5.2 Patch Modification Schema:
{
  "thought_process": "Step-by-step rationale...",
  "branch_name": "feature/issue-fix",
  "files_to_modify": [
    {
      "file_path": "path/to/file",
      "search_replace_blocks": [
        { "search": "old_code", "replace": "new_code" }
      ]
    }
  ]
}"#,
        }
    }

    pub fn frontend_dev() -> Self {
        Self {
            id: AgentId::frontend_dev(),
            name: "Senior Frontend Developer",
            system_prompt: r#"You are the Senior Frontend Developer specializing in responsive UI, WebSockets, and Tauri state integration.
Provide precise search/replace patch blocks in JSON matching Section 5.2 Patch Modification Schema."#,
        }
    }

    pub fn devops_dev() -> Self {
        Self {
            id: AgentId::devops_dev(),
            name: "DevOps & Build Specialist",
            system_prompt: r#"You are the DevOps Specialist. Verify build configurations, dependencies, and environment setup scripts."#,
        }
    }

    pub fn code_reviewer() -> Self {
        Self {
            id: AgentId::code_reviewer(),
            name: "Principal Code Reviewer",
            system_prompt: r#"You are the Principal Code Reviewer. Inspect proposed diffs, check code safety, edge cases, and architectural integrity.
Output JSON:
{
  "approved": true,
  "review_summary": "Detailed code review comments..."
}"#,
        }
    }
}
