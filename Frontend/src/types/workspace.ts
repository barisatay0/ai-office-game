import type { AgentId } from './agents';

// ─── Issue Tracking ───────────────────────────────────────────────────────────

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

export interface CreateIssuePayload {
  title: string;
  description: string;
  priority: IssuePriority;
  repo: string;
  assignedAgent?: AgentId;
}

// ─── Repository ───────────────────────────────────────────────────────────────

export interface Repository {
  id: string;
  name: string;
  branch: string;
  openIssueCount: number;
}
