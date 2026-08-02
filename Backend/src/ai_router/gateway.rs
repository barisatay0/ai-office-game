use tracing::info;
use crate::core::config::{AppConfig, LlmProviderMode};
use crate::ai_router::types::{ChatMessage, LlmCompletionResponse, ToolDefinition};
use crate::ai_router::ollama::OllamaProvider;
use crate::ai_router::byok::{ByokProvider, ByokVendor};
use crate::ai_router::managed::ManagedCloudProvider;

pub struct LlmRouter {
    config: AppConfig,
}

impl LlmRouter {
    pub fn new(config: AppConfig) -> Self {
        Self { config }
    }

    pub async fn completion(
        &self,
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
                info!("Routing LLM completion request to BYOK Mode");
                if let Some(key) = &self.config.anthropic_api_key {
                    let provider = ByokProvider::new(ByokVendor::Anthropic, key.clone(), "claude-3-5-sonnet-20241022".into());
                    provider.generate(messages, tools).await
                } else if let Some(key) = &self.config.openai_api_key {
                    let provider = ByokProvider::new(ByokVendor::OpenAI, key.clone(), "gpt-4o".into());
                    provider.generate(messages, tools).await
                } else if let Some(key) = &self.config.gemini_api_key {
                    let provider = ByokProvider::new(ByokVendor::Gemini, key.clone(), "gemini-1.5-pro".into());
                    provider.generate(messages, tools).await
                } else {
                    Err("BYOK Mode selected but no API key (ANTHROPIC_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY) found in config.".into())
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
