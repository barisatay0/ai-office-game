use regex::Regex;
use serde_json::Value;
use std::sync::LazyLock;

static REASONING_RE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?is)<think>.*?</think>").unwrap());
static TRAILING_COMMAS_RE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r",\s*([\}\]])").unwrap());

pub struct OutputNormalizer;

impl OutputNormalizer {
    /// Clean LLM text output by stripping reasoning blocks (<think>...</think>),
    /// extracting JSON code fence contents, and performing deterministic repair.
    pub fn sanitize_and_parse_json(raw_output: &str) -> Result<Value, String> {
        let stripped = Self::strip_reasoning_blocks(raw_output);
        let extracted = Self::extract_json_payload(&stripped);
        
        // Direct attempt
        if let Ok(value) = serde_json::from_str::<Value>(&extracted) {
            return Ok(value);
        }

        // Deterministic JSON repair
        let repaired = Self::repair_json(&extracted);
        serde_json::from_str::<Value>(&repaired)
            .map_err(|e| format!("Failed to parse repaired JSON: {e}. Raw extracted: {extracted}"))
    }

    /// Strip `<think>...</think>` tags emitted by reasoning models like DeepSeek-R1.
    pub fn strip_reasoning_blocks(input: &str) -> String {
        REASONING_RE.replace_all(input, "").trim().to_string()
    }

    /// Extract JSON content if enclosed in markdown code fences (` ```json ... ``` `).
    pub fn extract_json_payload(input: &str) -> String {
        let trimmed = input.trim();
        if let Some(start) = trimmed.find("```json") {
            let rest = &trimmed[start + 7..];
            if let Some(end) = rest.find("```") {
                return rest[..end].trim().to_string();
            }
            return rest.trim().to_string();
        } else if let Some(start) = trimmed.find("```") {
            let rest = &trimmed[start + 3..];
            if let Some(end) = rest.find("```") {
                return rest[..end].trim().to_string();
            }
            return rest.trim().to_string();
        }
        trimmed.to_string()
    }

    /// Deterministic repair for truncated or malformed JSON payloads.
    pub fn repair_json(input: &str) -> String {
        let mut repaired = input.trim().to_string();

        // 1. Remove trailing commas before closing braces/brackets
        repaired = TRAILING_COMMAS_RE.replace_all(&repaired, "$1").to_string();

        // 2. Unescape accidental escaped quotes if needed or fix dangling strings
        let mut in_string = false;
        let mut escaped = false;
        let mut stack = Vec::new();

        for c in repaired.chars() {
            if escaped {
                escaped = false;
                continue;
            }
            match c {
                '\\' => escaped = true,
                '"' => in_string = !in_string,
                '{' if !in_string => stack.push('}'),
                '[' if !in_string => stack.push(']'),
                '}' | ']' if !in_string => {
                    if let Some(expected) = stack.last() {
                        if *expected == c {
                            stack.pop();
                        }
                    }
                }
                _ => {}
            }
        }

        // Close dangling string quote
        if in_string {
            repaired.push('"');
        }

        // Strip trailing comma if string ended with one
        if repaired.ends_with(',') {
            repaired.pop();
        }

        // Append missing closing brackets and braces in LIFO order
        while let Some(closing) = stack.pop() {
            repaired.push(closing);
        }

        repaired
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_strip_think_tags() {
        let input = "<think>\nAnalyzing repository...\n</think>\n```json\n{\"status\": \"ok\"}\n```";
        let cleaned = OutputNormalizer::strip_reasoning_blocks(input);
        assert_eq!(cleaned, "```json\n{\"status\": \"ok\"}\n```");
    }

    #[test]
    fn test_extract_json_fence() {
        let input = "Here is the result:\n```json\n{\"key\": \"value\"}\n```";
        let extracted = OutputNormalizer::extract_json_payload(input);
        assert_eq!(extracted, "{\"key\": \"value\"}");
    }

    #[test]
    fn test_repair_json_truncated() {
        let truncated = r#"{"thought_process": "fixing bug", "files": ["src/main.rs""#;
        let parsed = OutputNormalizer::sanitize_and_parse_json(truncated).unwrap();
        assert_eq!(parsed["thought_process"], "fixing bug");
        assert_eq!(parsed["files"][0], "src/main.rs");
    }
}
