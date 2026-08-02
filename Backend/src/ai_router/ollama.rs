use reqwest::Client;
use serde_json::{json, Value};
use tracing::info;
use crate::ai_router::types::{ChatMessage, LlmCompletionResponse, NormalizedToolCall, ToolDefinition};
use crate::models::normalizer::OutputNormalizer;

pub struct OllamaProvider {
    client: Client,
    base_url: String,
    model: String,
}

impl OllamaProvider {
    pub fn new(base_url: String, model: String) -> Self {
        Self {
            client: Client::new(),
            base_url,
            model,
        }
    }

    pub async fn generate(
        &self,
        messages: &[ChatMessage],
        _tools: &[ToolDefinition],
    ) -> Result<LlmCompletionResponse, String> {
        let endpoint = format!("{}/api/chat", self.base_url.trim_end_matches('/'));
        
        let ollama_messages: Vec<Value> = messages
            .iter()
            .map(|msg| {
                json!({
                    "role": msg.role,
                    "content": msg.content,
                })
            })
            .collect();

        let payload = json!({
            "model": self.model,
            "messages": ollama_messages,
            "stream": false,
        });

        let res = self
            .client
            .post(&endpoint)
            .json(&payload)
            .send()
            .await
            .map_err(|e| format!("Ollama HTTP request failed: {e}"))?;

        if !res.status().is_success() {
            let status = res.status();
            let body = res.text().await.unwrap_or_default();
            return Err(format!("Ollama returned error {status}: {body}"));
        }

        let body_json: Value = res
            .json()
            .await
            .map_err(|e| format!("Failed to parse Ollama response JSON: {e}"))?;

        let raw_content = body_json["message"]["content"]
            .as_str()
            .unwrap_or_default()
            .to_string();

        let input_tokens = body_json["prompt_eval_count"].as_u64().unwrap_or(0) as usize;
        let output_tokens = body_json["eval_count"].as_u64().unwrap_or(0) as usize;

        // Fallback structured tool call extraction from JSON response or tool call field
        let mut tool_calls = Vec::new();
        if let Some(calls) = body_json["message"]["tool_calls"].as_array() {
            for (idx, call) in calls.iter().enumerate() {
                if let Some(func) = call.get("function") {
                    let name = func["name"].as_str().unwrap_or("unknown").to_string();
                    let args = func["arguments"].clone();
                    tool_calls.push(NormalizedToolCall {
                        id: format!("ollama_tool_{idx}"),
                        name,
                        arguments: args,
                    });
                }
            }
        }

        // If no explicit tool call array found, try output normalizer JSON extraction
        if tool_calls.is_empty() {
            if let Ok(parsed_json) = OutputNormalizer::sanitize_and_parse_json(&raw_content) {
                if let Some(action) = parsed_json.get("active_action").or_else(|| parsed_json.get("tool")) {
                    info!("Extracted structured tool call via OutputNormalizer from raw Ollama text.");
                    tool_calls.push(NormalizedToolCall {
                        id: "ollama_extracted_0".into(),
                        name: action.as_str().unwrap_or("apply_patch").into(),
                        arguments: parsed_json,
                    });
                }
            }
        }

        Ok(LlmCompletionResponse {
            text_content: raw_content,
            tool_calls,
            input_tokens,
            output_tokens,
            cache_read_tokens: 0,
            cache_write_tokens: 0,
        })
    }
}
