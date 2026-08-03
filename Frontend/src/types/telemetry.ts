export type AgentId = 'team_lead' | 'frontend_dev' | 'backend_dev' | 'devops_dev' | 'code_reviewer';

export type AgentState = 'IDLE' | 'PLANNING' | 'CODING' | 'REVIEWING' | 'VERIFYING' | 'BURNOUT';

export type EventType = 
  | 'AGENT_STATE_CHANGE' 
  | 'FILE_ACCESSED' 
  | 'PATCH_APPLIED' 
  | 'VERIFICATION_STATUS' 
  | 'PR_DELIVERED' 
  | 'ERROR_OCCURRED';

export type OfficeTier = 'garage' | 'co_working_hub' | 'tech_office' | 'enterprise_campus';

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

export interface InboundWsMessage {
  command: 'COMMAND_PAUSE_AGENT' | 'COMMAND_RESUME_AGENT' | 'COMMAND_CANCEL_TASK' | 'COMMAND_INJECT_PROMPT' | 'COMMAND_EMERGENCY_STOP';
  issue_number?: number;
  injected_prompt?: string;
  agent_id?: AgentId;
}

export type IssueStatus = 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE';
export type IssuePriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface Issue {
  id: number;
  title: string;
  description: string;
  status: IssueStatus;
  assignedAgent?: AgentId;
  priority: IssuePriority;
  repo: string;
  attemptCount?: number;
  maxAttempts?: number;
}

export interface Repository {
  id: string;
  name: string;
  branch: string;
  openIssueCount: number;
}

export type ItemCategory = 'DESK' | 'SKIN' | 'GADGET' | 'PET' | 'DECOR';

export interface StoreItem {
  id: string;
  name: string;
  category: ItemCategory;
  priceCoins: number;
  perkDescription: string;
  description?: string;
  icon?: string;
  isPurchased?: boolean;
  isEquipped?: boolean;
  minTier?: OfficeTier;
  effectLabel?: string;
  effectKey?: string;
  effectValue?: string;
}

export interface TierUpgradeInfo {
  tier: OfficeTier;
  label: string;
  costCoins: number;
  deskSlots: number;
  perk: string;
}

export interface UserProfile {
  name: string;
  email?: string;
  avatarUrl?: string;
  githubRepo?: string;
  githubPat?: string;
  openaiKey?: string;
  anthropicKey?: string;
  ollamaEndpoint?: string;
  isGuest?: boolean;
}

export interface WorkspaceAuthConfig {
  githubRepo?: string;
  githubPat?: string;
  openaiKey?: string;
  anthropicKey?: string;
  ollamaEndpoint?: string;
  googleAiEnabled?: boolean;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'coin' | 'xp' | 'burnout' | 'info';
  timestamp: number;
}


