use reqwest::Client;
use serde_json::{json, Value};
use crate::ai_router::types::{ChatMessage, LlmCompletionResponse, NormalizedToolCall, ToolDefinition};

pub struct ManagedCloudProvider {
    client: Client,
    endpoint: String,
    auth_token: String,
}

impl ManagedCloudProvider {
    pub fn new(endpoint: String, auth_token: String) -> Self {
        Self {
            client: Client::new(),
            endpoint,
            auth_token,
        }
    }

    pub async fn generate(
        &self,
        messages: &[ChatMessage],
        tools: &[ToolDefinition],
    ) -> Result<LlmCompletionResponse, String> {
        let payload = json!({
            "messages": messages,
            "tools": tools,
        });

        let res = self
            .client
            .post(&self.endpoint)
            .bearer_auth(&self.auth_token)
            .json(&payload)
            .send()
            .await
            .map_err(|e| format!("Managed Cloud Proxy request error: {e}"))?;

        if !res.status().is_success() {
            let status = res.status();
            let body = res.text().await.unwrap_or_default();
            return Err(format!("Managed Cloud Subscription Proxy Error [{status}]: {body}"));
        }

        let body_json: Value = res
            .json()
            .await
            .map_err(|e| format!("Failed to parse Managed Cloud response JSON: {e}"))?;

        let text_content = body_json["text_content"].as_str().unwrap_or_default().to_string();
        let tool_calls: Vec<NormalizedToolCall> = serde_json::from_value(body_json["tool_calls"].clone())
            .unwrap_or_default();

        let input_tokens = body_json["input_tokens"].as_u64().unwrap_or(0) as usize;
        let output_tokens = body_json["output_tokens"].as_u64().unwrap_or(0) as usize;

        Ok(LlmCompletionResponse {
            text_content,
            tool_calls,
            input_tokens,
            output_tokens,
            cache_read_tokens: 0,
            cache_write_tokens: 0,
        })
    }
}
