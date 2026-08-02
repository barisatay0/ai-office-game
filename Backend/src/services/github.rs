use serde::{Deserialize, Serialize};
use tracing::info;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IssueDetails {
    pub number: u64,
    pub title: String,
    pub body: String,
    pub state: String,
    pub html_url: String,
}

pub struct GithubService {
    token: Option<String>,
}

impl GithubService {
    pub fn new(token: Option<String>) -> Self {
        Self { token }
    }

    fn get_octocrab(&self) -> Result<octocrab::Octocrab, String> {
        let builder = octocrab::Octocrab::builder();
        let builder = if let Some(token) = &self.token {
            builder.personal_token(token.clone())
        } else {
            builder
        };
        builder
            .build()
            .map_err(|e| format!("Failed to build Octocrab instance: {e}"))
    }

    pub async fn fetch_issue(&self, owner: &str, repo: &str, issue_number: u64) -> Result<IssueDetails, String> {
        let instance = self.get_octocrab()?;

        let issue = instance
            .issues(owner, repo)
            .get(issue_number)
            .await
            .map_err(|e| format!("Failed to fetch GitHub issue #{issue_number}: {e}"))?;

        Ok(IssueDetails {
            number: issue.number,
            title: issue.title,
            body: issue.body.unwrap_or_default(),
            state: format!("{:?}", issue.state),
            html_url: issue.html_url.to_string(),
        })
    }

    pub async fn create_pull_request(
        &self,
        owner: &str,
        repo: &str,
        title: &str,
        head_branch: &str,
        base_branch: &str,
        body: &str,
    ) -> Result<String, String> {
        let instance = self.get_octocrab()?;

        info!("Creating GitHub PR: '{title}' from {head_branch} into {base_branch}");

        let pr = instance
            .pulls(owner, repo)
            .create(title, head_branch, base_branch)
            .body(body)
            .send()
            .await
            .map_err(|e| format!("Failed to create GitHub PR: {e}"))?;

        Ok(pr.html_url.map(|u| u.to_string()).unwrap_or_default())
    }

    pub async fn post_comment(&self, owner: &str, repo: &str, issue_number: u64, body: &str) -> Result<(), String> {
        if self.token.is_some() {
            let instance = self.get_octocrab()?;
            instance
                .issues(owner, repo)
                .create_comment(issue_number, body)
                .await
                .map_err(|e| format!("Failed to post comment on issue #{issue_number}: {e}"))?;
        }
        Ok(())
    }
}
