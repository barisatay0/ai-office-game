use std::path::PathBuf;
use std::process::Command;
use tracing::{info, warn};
use crate::models::patch::PatchRequest;

pub struct GitService {
    workspace_dir: String,
    is_ephemeral: bool,
}

impl GitService {
    pub fn new(workspace_dir: String) -> Self {
        Self {
            workspace_dir,
            is_ephemeral: false,
        }
    }

    /// Create an ephemeral OS temporary directory for zero-knowledge RAM/temp-backed worktrees.
    pub fn create_ephemeral_workspace() -> Result<Self, String> {
        let temp_dir_name = format!("ai_office_worktree_{}", uuid::Uuid::new_v4().simple());
        let temp_path = std::env::temp_dir().join(temp_dir_name);
        
        std::fs::create_dir_all(&temp_path)
            .map_err(|e| format!("Failed to create ephemeral workspace directory: {e}"))?;

        let workspace_dir = temp_path.to_string_lossy().to_string();
        info!("Created ephemeral zero-knowledge workspace at {}", workspace_dir);

        Ok(Self {
            workspace_dir,
            is_ephemeral: true,
        })
    }

    /// Forcibly wipe all local files upon task completion or error to guarantee zero-knowledge privacy.
    pub fn clean_ephemeral_workspace(&self) -> Result<(), String> {
        let path = PathBuf::from(&self.workspace_dir);
        if path.exists() {
            info!("Zero-Knowledge Cleanup: Wiping ephemeral workspace at {}", self.workspace_dir);
            std::fs::remove_dir_all(&path)
                .map_err(|e| format!("Failed to clean ephemeral workspace {}: {e}", self.workspace_dir))?;
        }
        Ok(())
    }

    pub fn workspace_dir(&self) -> &str {
        &self.workspace_dir
    }

    pub fn checkout_branch(&self, branch_name: &str) -> Result<(), String> {
        info!("Git: Checkout new branch '{branch_name}'");
        let output = Command::new("git")
            .args(&["checkout", "-b", branch_name])
            .current_dir(&self.workspace_dir)
            .output()
            .map_err(|e| format!("Failed to run git checkout: {e}"))?;

        if !output.status.success() {
            let _ = Command::new("git")
                .args(&["checkout", branch_name])
                .current_dir(&self.workspace_dir)
                .output();
        }
        Ok(())
    }

    pub fn apply_patch(&self, patch: &PatchRequest) -> Result<Vec<String>, String> {
        info!("Git: Applying patch modification across {} files", patch.files_to_modify.len());
        let mut modified_paths = Vec::new();

        for file_patch in &patch.files_to_modify {
            let full_path = std::path::Path::new(&self.workspace_dir).join(&file_patch.file_path);
            let mut content = std::fs::read_to_string(&full_path)
                .unwrap_or_default();

            for block in &file_patch.search_replace_blocks {
                if content.contains(&block.search) {
                    content = content.replace(&block.search, &block.replace);
                } else {
                    warn!("Search block not found in {}. Appending replacement.", file_patch.file_path);
                    content.push_str("\n");
                    content.push_str(&block.replace);
                }
            }

            if let Some(parent) = full_path.parent() {
                std::fs::create_dir_all(parent).ok();
            }
            std::fs::write(&full_path, content)
                .map_err(|e| format!("Failed to write modified file {}: {e}", file_patch.file_path))?;

            modified_paths.push(file_patch.file_path.clone());
        }

        Ok(modified_paths)
    }

    pub fn run_verification(&self, cmd_str: &str) -> Result<(bool, String), String> {
        info!("Running workspace verification command: '{cmd_str}'");
        let parts: Vec<&str> = cmd_str.split_whitespace().collect();
        if parts.is_empty() {
            return Err("Verification command is empty.".to_string());
        }

        let output = Command::new(parts[0])
            .args(&parts[1..])
            .current_dir(&self.workspace_dir)
            .output()
            .map_err(|e| format!("Failed to execute verification command: {e}"))?;

        let stdout = String::from_utf8_lossy(&output.stdout).to_string();
        let stderr = String::from_utf8_lossy(&output.stderr).to_string();
        let combined_log = format!("{stdout}\n{stderr}");

        Ok((output.status.success(), combined_log))
    }

    pub fn commit_and_push(&self, branch_name: &str, message: &str) -> Result<(), String> {
        info!("Git: Staging, committing, and pushing branch '{branch_name}'");
        
        let _ = Command::new("git")
            .args(&["add", "-A"])
            .current_dir(&self.workspace_dir)
            .output();

        let commit_res = Command::new("git")
            .args(&["commit", "-m", message])
            .current_dir(&self.workspace_dir)
            .output()
            .map_err(|e| format!("Failed to commit git changes: {e}"))?;

        if !commit_res.status.success() {
            warn!("Git commit output: {}", String::from_utf8_lossy(&commit_res.stderr));
        }

        let push_res = Command::new("git")
            .args(&["push", "-u", "origin", branch_name])
            .current_dir(&self.workspace_dir)
            .output()
            .map_err(|e| format!("Failed to push branch: {e}"))?;

        if !push_res.status.success() {
            warn!("Git push output: {}", String::from_utf8_lossy(&push_res.stderr));
        }

        Ok(())
    }

    pub fn reset_working_tree(&self) -> Result<(), String> {
        info!("Git: Resetting working tree to HEAD");
        let _ = Command::new("git")
            .args(&["reset", "--hard", "HEAD"])
            .current_dir(&self.workspace_dir)
            .output();
        Ok(())
    }
}

impl Drop for GitService {
    fn drop(&mut self) {
        if self.is_ephemeral {
            let _ = self.clean_ephemeral_workspace();
        }
    }
}
