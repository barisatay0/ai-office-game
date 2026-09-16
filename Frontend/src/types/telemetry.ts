import type { AgentId, AgentState } from './agents';

// ─── Event Types ──────────────────────────────────────────────────────────────

export type EventType =
  | 'AGENT_STATE_CHANGE'
  | 'FILE_ACCESSED'
  | 'PATCH_APPLIED'
  | 'VERIFICATION_STATUS'
  | 'PR_DELIVERED'
  | 'ERROR_OCCURRED';

// ─── Event Payload ────────────────────────────────────────────────────────────

export interface EventMetadata {
  target_file?: string;
  active_action?: string;
  thought_process?: string;
  attempt_number?: number;
  max_attempts?: number;
  pr_url?: string;
  error_message?: string;
  sfx_trigger?: string;
  vfx_trigger?: string;
}

export interface TelemetryEvent {
  event_id: string;
  timestamp_utc: number;
  issue_number: number;
  event_type: EventType;
  agent_id: AgentId;
  current_state: AgentState;
  metadata: EventMetadata;
}

// ─── WebSocket Command (Inbound) ──────────────────────────────────────────────

export interface InboundWsMessage {
  command:
    | 'COMMAND_PAUSE_AGENT'
    | 'COMMAND_RESUME_AGENT'
    | 'COMMAND_CANCEL_TASK'
    | 'COMMAND_INJECT_PROMPT'
    | 'COMMAND_EMERGENCY_STOP';
  issue_number?: number;
  injected_prompt?: string;
  agent_id?: AgentId;
}
