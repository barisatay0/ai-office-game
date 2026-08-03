use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "snake_case")]
pub enum LlmProviderMode {
    #[default]
    Local,
    Byok,
    Managed,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct AppConfig {
    pub server_host: String,
    pub server_port: u16,
    pub provider_mode: LlmProviderMode,
    pub ollama_url: String,
    pub ollama_model: String,
    pub openai_api_key: Option<String>,
    pub anthropic_api_key: Option<String>,
    pub gemini_api_key: Option<String>,
    pub managed_endpoint: Option<String>,
    pub managed_api_key: Option<String>,
    pub github_token: Option<String>,
    pub max_token_budget_per_cycle: usize,
    pub database_url: Option<String>,
    pub supabase_key: Option<String>,
}

impl AppConfig {
    pub fn load_from_env() -> Self {
        dotenvy::dotenv().ok();

        let server_host = std::env::var("SERVER_HOST").unwrap_or_else(|_| "127.0.0.1".into());
        let server_port = std::env::var("SERVER_PORT")
            .ok()
            .and_then(|p| p.parse().ok())
            .unwrap_or(8080);

        let provider_mode = match std::env::var("LLM_PROVIDER_MODE")
            .unwrap_or_default()
            .to_lowercase()
            .as_str()
        {
            "byok" => LlmProviderMode::Byok,
            "managed" => LlmProviderMode::Managed,
            _ => LlmProviderMode::Local,
        };

        let ollama_url = std::env::var("OLLAMA_URL").unwrap_or_else(|_| "http://localhost:11434".into());
        let ollama_model = std::env::var("OLLAMA_MODEL").unwrap_or_else(|_| "llama3".into());

        let openai_api_key = std::env::var("OPENAI_API_KEY").ok();
        let anthropic_api_key = std::env::var("ANTHROPIC_API_KEY").ok();
        let gemini_api_key = std::env::var("GEMINI_API_KEY").ok();
        let managed_endpoint = std::env::var("MANAGED_ENDPOINT").ok();
        let managed_api_key = std::env::var("MANAGED_API_KEY").ok();
        let github_token = std::env::var("GITHUB_TOKEN").ok();
        let database_url = std::env::var("DATABASE_URL").ok();
        let supabase_key = std::env::var("SUPABASE_KEY").ok();

        let max_token_budget_per_cycle = std::env::var("MAX_TOKEN_BUDGET")
            .ok()
            .and_then(|b| b.parse().ok())
            .unwrap_or(128_000);

        Self {
            server_host,
            server_port,
            provider_mode,
            ollama_url,
            ollama_model,
            openai_api_key,
            anthropic_api_key,
            gemini_api_key,
            managed_endpoint,
            managed_api_key,
            github_token,
            max_token_budget_per_cycle,
            database_url,
            supabase_key,
        }
    }
}
