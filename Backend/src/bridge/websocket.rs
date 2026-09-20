use axum::{
    extract::{ws::{Message, WebSocket, WebSocketUpgrade}, State},
    response::Response,
};
use serde::{Deserialize, Serialize};
use tracing::{info, warn};
use crate::core::state::AppState;
use crate::models::events::AgentId;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
#[allow(clippy::enum_variant_names)]
pub enum InboundCommandType {
    CommandPauseAgent,
    CommandResumeAgent,
    CommandCancelTask,
    CommandInjectPrompt,
    CommandEmergencyStop,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct InboundWsMessage {
    pub command: InboundCommandType,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub issue_number: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub injected_prompt: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub agent_id: Option<AgentId>,
}

pub async fn ws_handler(
    ws: WebSocketUpgrade,
    State(state): State<AppState>,
) -> Response {
    ws.on_upgrade(|socket| handle_socket(socket, state))
}

async fn handle_socket(mut socket: WebSocket, state: AppState) {
    info!("New WebSocket client connected to game telemetry & command bridge.");
    let mut rx = state.event_bus.subscribe();

    loop {
        tokio::select! {
            result = rx.recv() => {
                match result {
                    Ok(event) => {
                        if let Ok(json_str) = serde_json::to_string(&event) {
                            if socket.send(Message::Text(json_str.into())).await.is_err() {
                                info!("WebSocket client disconnected.");
                                break;
                            }
                        }
                    }
                    Err(tokio::sync::broadcast::error::RecvError::Lagged(skipped)) => {
                        warn!("WebSocket client lagged by {skipped} telemetry events.");
                    }
                    Err(tokio::sync::broadcast::error::RecvError::Closed) => {
                        break;
                    }
                }
            }
            msg = socket.recv() => {
                match msg {
                    Some(Ok(Message::Text(txt))) => {
                        if let Ok(cmd_msg) = serde_json::from_str::<InboundWsMessage>(&txt) {
                            handle_inbound_command(cmd_msg, &state).await;
                        }
                    }
                    Some(Ok(Message::Close(_))) | None => {
                        info!("WebSocket connection closed.");
                        break;
                    }
                    _ => {}
                }
            }
        }
    }
}

async fn handle_inbound_command(cmd_msg: InboundWsMessage, state: &AppState) {
    info!("Received Bidirectional WS Command: {:?}", cmd_msg.command);
    match cmd_msg.command {
        InboundCommandType::CommandPauseAgent => {
            let mut active = state.is_active_task.write().await;
            *active = false;
            info!("Agent execution PAUSED by WS command.");
        }
        InboundCommandType::CommandResumeAgent => {
            let mut active = state.is_active_task.write().await;
            *active = true;
            info!("Agent execution RESUMED by WS command.");
        }
        InboundCommandType::CommandCancelTask => {
            let mut active = state.is_active_task.write().await;
            *active = false;
            info!("Active task CANCELLED by WS command.");
        }
        InboundCommandType::CommandInjectPrompt => {
            if let Some(prompt) = cmd_msg.injected_prompt {
                let target = cmd_msg.agent_id.map(|id| format!("{:?}", id)).unwrap_or_else(|| "All Agents".into());
                info!("Real-Time God Mode Prompt Injected for {target}: '{prompt}'");
            }
        }
        InboundCommandType::CommandEmergencyStop => {
            let mut active = state.is_active_task.write().await;
            *active = false;
            info!("EMERGENCY STOP executed. Halting orchestrator execution.");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_inbound_command_serialization() {
        let json_cmd = r#"{"command": "COMMAND_PAUSE_AGENT", "issue_number": 104}"#;
        let parsed: InboundWsMessage = serde_json::from_str(json_cmd).unwrap();
        assert_eq!(parsed.command, InboundCommandType::CommandPauseAgent);
        assert_eq!(parsed.issue_number, Some(104));
    }
}
