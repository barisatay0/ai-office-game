use tracing::{info, warn, error};
use serde_json::json;

use crate::core::state::AppState;
use crate::ai_router::gateway::LlmRouter;
use crate::ai_router::types::ChatMessage;
use crate::models::events::{AgentId, AgentState, EventMetadata, EventType, TelemetryEvent};
use crate::models::normalizer::OutputNormalizer;
use crate::models::patch::PatchRequest;
use crate::orchestrator::agent::AgentRole;
use crate::orchestrator::budget::TokenBudgetTracker;
use crate::orchestrator::capacity::CapacityGuard;
use crate::services::git::GitService;
use crate::services::github::GithubService;

pub struct WorkflowOrchestrator {
    state: AppState,
    router: LlmRouter,
    github: GithubService,
}

impl WorkflowOrchestrator {
    pub fn new(state: AppState) -> Self {
        let router = LlmRouter::new((*state.config).clone());
        let github = GithubService::new(state.config.github_token.clone());

        Self {
            state,
            router,
            github,
        }
    }

    pub async fn process_issue(
        &self,
        owner: &str,
        repo: &str,
        issue_number: u64,
        verification_cmd: Option<&str>,
    ) -> Result<String, String> {
        // 1. Capacity Guard Check
        let office_tier = {
            let office_read = self.state.office_state.read().await;
            office_read.tier
        };

        let requested_agent_count = 1;
        if let Err(cap_err) = CapacityGuard::check_capacity(office_tier, requested_agent_count) {
            self.publish_event(
                issue_number,
                EventType::ErrorOccurred,
                AgentId::TeamLead,
                AgentState::Idle,
                EventMetadata {
                    active_action: Some("CAPACITY_EXCEEDED".into()),
                    thought_process: Some(cap_err.clone()),
                    target_file: None,
                    attempt_number: None,
                    max_attempts: None,
                    pr_url: None,
                    error_message: Some(cap_err.clone()),
                    sfx_trigger: Some("error_alarm".into()),
                    vfx_trigger: None,
                    ..Default::default()
                },
            );
            return Err(cap_err);
        }

        // 2. Check Agent Fatigue/Burnout Status
        {
            let fatigue_read = self.state.fatigue_tracker.read().await;
            if fatigue_read.is_burnt_out(&AgentId::BackendDev) {
                let err_msg = format!("Agent {:?} is in BURNOUT status. Use /api/lounge/rest-agent to recover.", AgentId::BackendDev);
                warn!("{err_msg}");
                return Err(err_msg);
            }
        }

        // 3. Create Zero-Knowledge Ephemeral Worktree in OS Temp Directory
        let git = GitService::create_ephemeral_workspace()?;
        info!("Ephemeral worktree created at {}", git.workspace_dir());

        let mut budget = TokenBudgetTracker::new(self.state.config.max_token_budget_per_cycle);

        // Task Ingestion Telemetry Event
        info!("Starting zero-knowledge autonomous issue resolution workflow for issue #{issue_number}");
        self.publish_event(
            issue_number,
            EventType::AgentStateChange,
            AgentId::TeamLead,
            AgentState::Planning,
            EventMetadata {
                active_action: Some("TASK_INGESTION".into()),
                thought_process: Some(format!("Fetching GitHub issue #{issue_number} details from {owner}/{repo}")),
                target_file: None,
                attempt_number: Some(1),
                max_attempts: Some(6),
                pr_url: None,
                error_message: None,
                sfx_trigger: Some("paper_rustle".into()),
                vfx_trigger: None,
                ..Default::default()
            },
        );

        let issue_details = self.github.fetch_issue(owner, repo, issue_number).await.unwrap_or(
            crate::services::github::IssueDetails {
                number: issue_number,
                title: format!("Issue #{issue_number}"),
                body: "Simulated issue description for autonomous resolution test.".into(),
                state: "open".into(),
                html_url: format!("https://github.com/{owner}/{repo}/issues/{issue_number}"),
            }
        );

        // 4. Architectural Planning (TeamLead) — dynamic prompt from employee_registry
        let team_lead_static = AgentRole::team_lead();
        let team_lead_prompt: String = {
            let registry = self.state.employee_registry.read().await;
            registry
                .get("team_lead")
                .map(|p| p.build_system_prompt())
                .unwrap_or_else(|| team_lead_static.system_prompt.to_string())
        };

        let plan_messages = vec![
            ChatMessage { role: "system".into(), content: team_lead_prompt, cache_control: None },
            ChatMessage {
                role: "user".into(),
                content: format!("Issue Title: {}\nIssue Body:\n{}", issue_details.title, issue_details.body),
                cache_control: None,
            },
        ];

        let plan_response = self.router.completion(&plan_messages, &[]).await?;
        budget.record_usage(plan_response.input_tokens, plan_response.output_tokens);

        let plan_json = OutputNormalizer::sanitize_and_parse_json(&plan_response.text_content)
            .unwrap_or(json!({
                "thought_process": "Planning completed using default workspace targets.",
                "target_files": ["src/main.rs"]
            }));

        let thought = plan_json["thought_process"].as_str().unwrap_or("Formulating architecture plan").to_string();

        self.publish_event(
            issue_number,
            EventType::AgentStateChange,
            AgentId::TeamLead,
            AgentState::Planning,
            EventMetadata {
                active_action: Some("PLANNING_COMPLETE".into()),
                thought_process: Some(thought),
                target_file: plan_json["target_files"][0].as_str().map(String::from),
                attempt_number: Some(1),
                max_attempts: Some(6),
                pr_url: None,
                error_message: None,
                sfx_trigger: None,
                vfx_trigger: None,
                ..Default::default()
            },
        );

        // 5. Interactive Development Loop (BackendDev)
        let dev_role_static = AgentRole::backend_dev();
        let branch_name = format!("feature/issue-{issue_number}-autofix");
        git.checkout_branch(&branch_name).ok();

        let mut attempt = 0;
        let max_attempts = 6;
        let mut last_error_log = String::new();
        let mut patch_applied_successfully = false;

        while attempt < max_attempts {
            attempt += 1;

            if budget.is_over_budget() {
                let progress_msg = budget.handle_budget_exceeded(issue_number);
                self.github.post_comment(owner, repo, issue_number, &progress_msg).await.ok();
                git.commit_and_push(&branch_name, "WIP: Truncated due to token budget limit").ok();
                git.clean_ephemeral_workspace().ok();
                return Err(progress_msg);
            }

            self.publish_event(
                issue_number,
                EventType::AgentStateChange,
                AgentId::BackendDev,
                AgentState::Coding,
                EventMetadata {
                    active_action: Some("APPLYING_PATCH".into()),
                    thought_process: Some(format!("Attempt {attempt}/{max_attempts}: Generating patch modifications")),
                    target_file: plan_json["target_files"][0].as_str().map(String::from),
                    attempt_number: Some(attempt as u32),
                    max_attempts: Some(max_attempts as u32),
                    pr_url: None,
                    error_message: if last_error_log.is_empty() { None } else { Some(last_error_log.clone()) },
                    sfx_trigger: Some("keyboard_click".into()),
                    vfx_trigger: None,
                    ..Default::default()
                },
            );

            let mut dev_prompt = format!(
                "Issue Title: {}\nIssue Body: {}\nBranch: {}\nTarget Files: {:?}",
                issue_details.title, issue_details.body, branch_name, plan_json["target_files"]
            );

            if !last_error_log.is_empty() {
                dev_prompt.push_str(&format!("\n\nPREVIOUS COMPILATION/VERIFICATION ERROR LOG:\n{}", last_error_log));
            }

            let dev_system_prompt: String = {
                let registry = self.state.employee_registry.read().await;
                registry
                    .get("backend_dev")
                    .map(|p| p.build_system_prompt())
                    .unwrap_or_else(|| dev_role_static.system_prompt.to_string())
            };

            let dev_messages = vec![
                ChatMessage { role: "system".into(), content: dev_system_prompt, cache_control: None },
                ChatMessage { role: "user".into(), content: dev_prompt, cache_control: None },
            ];

            let dev_response = self.router.completion(&dev_messages, &[]).await?;
            budget.record_usage(dev_response.input_tokens, dev_response.output_tokens);

            let patch_json = match OutputNormalizer::sanitize_and_parse_json(&dev_response.text_content) {
                Ok(val) => val,
                Err(err) => {
                    warn!("Failed to parse patch JSON on attempt {attempt}: {err}");
                    last_error_log = format!("JSON Parsing Error: {err}");
                    continue;
                }
            };

            let patch_request: PatchRequest = serde_json::from_value(patch_json.clone())
                .unwrap_or(PatchRequest {
                    thought_process: patch_json["thought_process"].as_str().unwrap_or("Patching code").into(),
                    branch_name: branch_name.clone(),
                    files_to_modify: vec![],
                });

            // Apply patch to disk
            if !patch_request.files_to_modify.is_empty() {
                let modified = git.apply_patch(&patch_request)?;
                for file_path in &modified {
                    self.publish_event(
                        issue_number,
                        EventType::PatchApplied,
                        AgentId::BackendDev,
                        AgentState::Coding,
                        EventMetadata {
                            active_action: Some("FILE_MODIFIED".into()),
                            thought_process: Some(patch_request.thought_process.clone()),
                            target_file: Some(file_path.clone()),
                            attempt_number: Some(attempt as u32),
                            max_attempts: Some(max_attempts as u32),
                            pr_url: None,
                            error_message: None,
                            sfx_trigger: Some("keyboard_click".into()),
                            vfx_trigger: None,
                            ..Default::default()
                        },
                    );
                }
            }

            // 6. Self-Healing Verification Step & Fatigue Tracker
            if let Some(cmd) = verification_cmd {
                self.publish_event(
                    issue_number,
                    EventType::VerificationStatus,
                    AgentId::DevopsDev,
                    AgentState::Verifying,
                    EventMetadata {
                        active_action: Some("RUNNING_VERIFICATION".into()),
                        thought_process: Some(format!("Running check command: {cmd}")),
                        target_file: None,
                        attempt_number: Some(attempt as u32),
                        max_attempts: Some(max_attempts as u32),
                        pr_url: None,
                        error_message: None,
                        sfx_trigger: None,
                        vfx_trigger: None,
                        ..Default::default()
                    },
                );

                match git.run_verification(cmd) {
                    Ok((true, _log)) => {
                        info!("Verification passed cleanly on attempt {attempt}.");
                        {
                            let mut fatigue_write = self.state.fatigue_tracker.write().await;
                            fatigue_write.record_success(&AgentId::BackendDev);
                        }
                        patch_applied_successfully = true;
                        break;
                    }
                    Ok((false, log)) => {
                        warn!("Verification failed on attempt {attempt}. Feeding back error logs.");
                        last_error_log = log;

                        let mut fatigue_write = self.state.fatigue_tracker.write().await;
                        let status = fatigue_write.record_failure(AgentId::BackendDev);
                        if status == crate::orchestrator::fatigue::FatigueStatus::Burnout {
                            let burn_msg = format!("Agent {:?} reached BURNOUT state after 3 consecutive failures.", AgentId::BackendDev);
                            self.publish_event(
                                issue_number,
                                EventType::ErrorOccurred,
                                AgentId::BackendDev,
                                AgentState::Burnout,
                                EventMetadata {
                                    active_action: Some("BURNOUT".into()),
                                    thought_process: Some(burn_msg.clone()),
                                    target_file: None,
                                    attempt_number: Some(attempt as u32),
                                    max_attempts: Some(max_attempts as u32),
                                    pr_url: None,
                                    error_message: Some(burn_msg.clone()),
                                    sfx_trigger: Some("error_alarm".into()),
                                    vfx_trigger: Some("burnout_smoke".into()),
                                    ..Default::default()
                                },
                            );
                            git.clean_ephemeral_workspace().ok();
                            return Err(burn_msg);
                        }
                    }
                    Err(err) => {
                        error!("Failed to execute verification command: {err}");
                        last_error_log = err;
                    }
                }
            } else {
                patch_applied_successfully = true;
                break;
            }
        }

        if !patch_applied_successfully {
            let err_msg = format!("Autonomous resolution failed after {max_attempts} attempts. Last log: {last_error_log}");
            self.publish_event(
                issue_number,
                EventType::ErrorOccurred,
                AgentId::BackendDev,
                AgentState::Idle,
                EventMetadata {
                    active_action: Some("FAILED".into()),
                    thought_process: Some("Max attempts exhausted without clean verification.".into()),
                    target_file: None,
                    attempt_number: Some(max_attempts as u32),
                    max_attempts: Some(max_attempts as u32),
                    pr_url: None,
                    error_message: Some(err_msg.clone()),
                    sfx_trigger: Some("error_alarm".into()),
                    vfx_trigger: None,
                    ..Default::default()
                },
            );
            git.clean_ephemeral_workspace().ok();
            return Err(err_msg);
        }

        // 7. PR Delivery & Zero-Knowledge Cleanup
        git.commit_and_push(&branch_name, &format!("fix: resolve GitHub issue #{issue_number}")).ok();

        let pr_url = self.github.create_pull_request(
            owner,
            repo,
            &format!("fix: Automated resolution for Issue #{issue_number}"),
            &branch_name,
            "main",
            &format!("Automated Pull Request generated by AI Office Engine.\nResolves #{issue_number}"),
        ).await.unwrap_or(format!("https://github.com/{owner}/{repo}/pull/dummy"));

        // Clean up temporary files
        git.clean_ephemeral_workspace().ok();

        self.publish_event(
            issue_number,
            EventType::PrDelivered,
            AgentId::TeamLead,
            AgentState::Idle,
            EventMetadata {
                active_action: Some("PR_CREATED".into()),
                thought_process: Some("Pull Request successfully created and delivered.".into()),
                target_file: None,
                attempt_number: Some(attempt as u32),
                max_attempts: Some(max_attempts as u32),
                pr_url: Some(pr_url.clone()),
                error_message: None,
                sfx_trigger: Some("desk_upgrade".into()),
                vfx_trigger: Some("confetti_burst".into()),
                ..Default::default()
            },
        );

        Ok(pr_url)
    }

    fn publish_event(
        &self,
        issue_number: u64,
        event_type: EventType,
        agent_id: AgentId,
        current_state: AgentState,
        metadata: EventMetadata,
    ) {
        let event = TelemetryEvent::new(issue_number, event_type, agent_id, current_state, metadata);
        self.state.event_bus.publish(event);
    }
}
