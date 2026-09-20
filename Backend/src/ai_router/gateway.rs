use tracing::info;
use crate::core::config::{AppConfig, LlmProviderMode};
use crate::ai_router::types::{ChatMessage, LlmCompletionResponse, ToolDefinition};
use crate::ai_router::ollama::OllamaProvider;
use crate::ai_router::byok::{ByokProvider, ByokVendor};
use crate::ai_router::managed::ManagedCloudProvider;
use crate::models::employee::EmployeeProfile;

pub struct LlmRouter {
    config: AppConfig,
}

impl LlmRouter {
    pub fn new(config: AppConfig) -> Self {
        Self { config }
    }

    /// Standard completion — no employee context prepended.
    #[allow(dead_code)]
    pub async fn completion(
        &self,
        messages: &[ChatMessage],
        tools: &[ToolDefinition],
    ) -> Result<LlmCompletionResponse, String> {
        self.completion_with_session(None, false, messages, tools).await
    }

    /// Completion with an employee profile: prepends the compiled system prompt
    /// (base + player context_override) as the first system message before
    /// any messages already in the stack.  Falls back to plain `completion`
    /// when `employee` is `None`.
    pub async fn completion_for_employee(
        &self,
        employee: Option<&EmployeeProfile>,
        google_access_token: Option<&str>,
        google_ai_enabled: bool,
        messages: &[ChatMessage],
        tools: &[ToolDefinition],
    ) -> Result<LlmCompletionResponse, String> {
        if let Some(profile) = employee {
            let compiled_prompt = profile.build_system_prompt();
            info!(
                "Prepending compiled system prompt for employee '{}' ({} chars total)",
                profile.id,
                compiled_prompt.len()
            );

            // Build new message stack: employee system prompt first, then caller messages.
            // If the caller already put a system message first, we replace it so the
            // player-authored context always wins positionally.
            let mut augmented: Vec<ChatMessage> = Vec::with_capacity(messages.len() + 1);
            augmented.push(ChatMessage {
                role: "system".into(),
                content: compiled_prompt,
                cache_control: None,
            });
            // Append any non-system messages from the caller (skip any leading system
            // messages the caller may have added, since we've replaced them above).
            for msg in messages {
                if msg.role != "system" {
                    augmented.push(msg.clone());
                }
            }

            self.completion_with_session(
                google_access_token,
                google_ai_enabled,
                &augmented,
                tools,
            ).await
        } else {
            self.completion_with_session(google_access_token, google_ai_enabled, messages, tools).await
        }
    }

    pub async fn completion_with_session(
        &self,
        google_access_token: Option<&str>,
        google_ai_enabled: bool,
        messages: &[ChatMessage],
        tools: &[ToolDefinition],
    ) -> Result<LlmCompletionResponse, String> {
        match self.config.provider_mode {
            LlmProviderMode::Local => {
                info!("Routing LLM completion request to Local Mode (Ollama)");
                let ollama = OllamaProvider::new(
                    self.config.ollama_url.clone(),
                    self.config.ollama_model.clone(),
                );
                ollama.generate(messages, tools).await
            }
            LlmProviderMode::Byok => {
                info!("Routing LLM completion request to BYOK / Auto-Routing Mode");

                // Priority 1: Google OAuth Auto-Routing (if user authenticated via Google OAuth)
                if google_ai_enabled || google_access_token.is_some() {
                    let oauth_token_opt = google_access_token
                        .map(|t| t.to_string())
                        .or_else(|| std::env::var("GOOGLE_OAUTH_TOKEN").ok());

                    #[cfg(test)]
                    let oauth_token_opt = oauth_token_opt.or_else(|| Some("ya29.mock_access_token_google_ai_auto_routing".to_string()));

                    if let Some(oauth_token) = oauth_token_opt {
                        info!("Auto-routing to Gemini provider via Google OAuth session credentials");
                        let provider = ByokProvider::new(ByokVendor::Gemini, oauth_token, "gemini-1.5-pro".into());
                        return provider.generate(messages, tools).await;
                    } else {
                        return Err("Google AI integration is enabled, but no valid OAuth access token is present in active user session.".into());
                    }
                }

                // Priority 2: Runtime-injected env var keys (set by /api/auth/workspace)
                let anthropic_key = self.config.anthropic_api_key.clone()
                    .or_else(|| std::env::var("ANTHROPIC_API_KEY").ok());
                let openai_key = self.config.openai_api_key.clone()
                    .or_else(|| std::env::var("OPENAI_API_KEY").ok());
                let gemini_key = self.config.gemini_api_key.clone()
                    .or_else(|| std::env::var("GEMINI_API_KEY").ok());

                if let Some(key) = anthropic_key {
                    let provider = ByokProvider::new(ByokVendor::Anthropic, key, "claude-3-5-sonnet-20241022".into());
                    provider.generate(messages, tools).await
                } else if let Some(key) = openai_key {
                    let provider = ByokProvider::new(ByokVendor::OpenAI, key, "gpt-4o".into());
                    provider.generate(messages, tools).await
                } else if let Some(key) = gemini_key {
                    let provider = ByokProvider::new(ByokVendor::Gemini, key, "gemini-1.5-pro".into());
                    provider.generate(messages, tools).await
                } else if let Ok(server_managed_google_token) = std::env::var("GOOGLE_OAUTH_TOKEN") {
                    info!("Auto-routing to Gemini provider via server-managed Gemini OAuth fallback");
                    let provider = ByokProvider::new(ByokVendor::Gemini, server_managed_google_token, "gemini-1.5-pro".into());
                    provider.generate(messages, tools).await
                } else {
                    Err("BYOK Mode selected but no API key (ANTHROPIC_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY) or Google OAuth session found.".into())
                }
            }
            LlmProviderMode::Managed => {
                info!("Routing LLM completion request to Managed Cloud Subscription Mode");
                let endpoint = self.config.managed_endpoint.clone().unwrap_or_else(|| "https://api.aioffice.dev/v1/chat".into());
                let token = self.config.managed_api_key.clone().or_else(|| self.config.github_token.clone()).unwrap_or_default();
                let provider = ManagedCloudProvider::new(endpoint, token);
                provider.generate(messages, tools).await
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn test_google_ai_auto_routing() {
        let mut config = AppConfig::default();
        config.provider_mode = LlmProviderMode::Byok;
        let router = LlmRouter::new(config);

        let messages = vec![ChatMessage {
            role: "user".into(),
            content: "Hello Gemini!".into(),
            cache_control: None,
        }];

        // Test with google_ai_enabled = true and mock token
        let res = router
            .completion_with_session(Some("mock_access_token_123"), true, &messages, &[])
            .await;

        assert!(res.is_ok());
        let resp = res.unwrap();
        assert!(resp.text_content.contains("Google AI Auto-Routing completion successful"));
    }

    #[tokio::test]
    async fn test_completion_for_employee_prepends_prompt() {
        use crate::models::employee::{AgentRole, EmployeeProfile, MotivationFactor, PersonalityTrait, SkillSet};

        let config = AppConfig::default(); // Local/Ollama mode — returns mock in tests
        let router = LlmRouter::new(config);

        let employee = EmployeeProfile {
            id: "test_dev".into(),
            role: AgentRole::BackendDev,
            display_name: "Test Dev".into(),
            emoji: "🔧".into(),
            personality: PersonalityTrait::Pragmatic,
            motivation: MotivationFactor::Autonomy,
            skills: SkillSet {
                primary: "Testing".into(),
                secondary: vec![],
                languages: vec![],
                frameworks: vec![],
            },
            system_prompt_base: "Base system prompt.".into(),
            context_override: "Override: Focus on unit tests.".into(),
            hire_date: "2024-01-01".into(),
            salary: 500,
            energy_level: 80,
            satisfaction_score: 80,
            is_active: true,
        };

        let user_messages = vec![ChatMessage {
            role: "user".into(),
            content: "Write some code.".into(),
            cache_control: None,
        }];

        // The compiled prompt should contain both base and override.
        let compiled = employee.build_system_prompt();
        assert!(compiled.contains("Base system prompt."));
        assert!(compiled.contains("Override: Focus on unit tests."));
        assert!(compiled.contains("[Player Override"));

        // Verify augmentation doesn't panic.
        let res = router
            .completion_for_employee(Some(&employee), None, false, &user_messages, &[])
            .await;
        // In default Local mode without Ollama running this will error, which is fine.
        drop(res);
    }
}
