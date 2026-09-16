// Barrel export — import anything from '@/types' or '../types'
export type {
  AgentId,
  AgentRole,
  AgentState,
  PersonalityTrait,
  MotivationFactor,
  SkillSet,
  EmployeeProfile,
} from './agents';
export { DEFAULT_EMPLOYEES } from './agents';

export type {
  IssueStatus,
  IssuePriority,
  Issue,
  CreateIssuePayload,
  Repository,
} from './workspace';

export type {
  ItemCategory,
  StoreItem,
  TierUpgradeInfo,
} from './store';

export type {
  OfficeTier,
  UserProfile,
  WorkspaceAuthConfig,
  ToastMessage,
} from './user';

export type {
  EventType,
  EventMetadata,
  TelemetryEvent,
  InboundWsMessage,
} from './telemetry';
