import type { StateCreator } from 'zustand';
import axios from 'axios';
import type { AgentId, CreateIssuePayload, Issue, IssueStatus, Repository } from '../../types';
import { useAppStore } from '../useAppStore';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8080/api';

// ─── Mock Data ────────────────────────────────────────────────────────────────

const MOCK_REPOS: Repository[] = [
  {
    id: 'repo-1',
    name: 'ai-office-engine/backend',
    branch: 'main',
    openIssueCount: 3,
  },
  {
    id: 'repo-2',
    name: 'ai-office-engine/frontend',
    branch: 'feature/god-mode',
    openIssueCount: 2,
  },
];

const MOCK_ISSUES: Issue[] = [
  {
    id: 101,
    title: 'Implement WebSocket Telemetry Event Stream',
    description:
      'Add real-time pub/sub broadcasting in Rust backend for agent state telemetry.',
    status: 'IN_PROGRESS',
    assignedAgent: 'backend_dev',
    priority: 'HIGH',
    repo: 'ai-office-engine/backend',
    attemptCount: 2,
    maxAttempts: 5,
  },
  {
    id: 102,
    title: 'Build Isometric Phaser 3 Canvas & HUD',
    description: 'Scaffold 2:1 isometric tile map with dynamic desk allocation.',
    status: 'DONE',
    assignedAgent: 'frontend_dev',
    priority: 'URGENT',
    repo: 'ai-office-engine/frontend',
    attemptCount: 1,
    maxAttempts: 3,
  },
  {
    id: 103,
    title: 'Setup Automated CI/CD Pipeline & Docker Image',
    description:
      'Deploy Tauri release binaries and backend containers via GitHub Actions.',
    status: 'TODO',
    assignedAgent: 'devops_dev',
    priority: 'MEDIUM',
    repo: 'ai-office-engine/backend',
    attemptCount: 0,
    maxAttempts: 3,
  },
  {
    id: 104,
    title: 'Code Review: Auth JWT Validation Handler',
    description:
      'Verify token expiration boundaries and secure secret key rotators.',
    status: 'REVIEW',
    assignedAgent: 'code_reviewer',
    priority: 'HIGH',
    repo: 'ai-office-engine/backend',
    attemptCount: 1,
    maxAttempts: 3,
  },
];

// ─── Workspace Slice State ────────────────────────────────────────────────────

export interface WorkspaceSliceState {
  connectionStatus: 'CONNECTED' | 'DISCONNECTED' | 'CONNECTING';
  repos: Repository[];
  issues: Issue[];
}

// ─── Workspace Slice Actions ──────────────────────────────────────────────────

export interface WorkspaceSliceActions {
  setConnectionStatus: (
    status: 'CONNECTED' | 'DISCONNECTED' | 'CONNECTING'
  ) => void;
  fetchWorkspaceData: () => Promise<void>;
  assignIssue: (issueId: number, agentId: AgentId) => Promise<void>;
  createIssue: (payload: CreateIssuePayload) => Promise<void>;
  updateIssueStatus: (issueId: number, status: IssueStatus) => Promise<void>;
  triggerTask: (issue: Issue) => Promise<void>;
}

export type WorkspaceSlice = WorkspaceSliceState & WorkspaceSliceActions;

// ─── Slice Creator ────────────────────────────────────────────────────────────

export const createWorkspaceSlice: StateCreator<
  WorkspaceSlice,
  [],
  [],
  WorkspaceSlice
> = (set) => ({
  // State
  connectionStatus: 'CONNECTING',
  repos: MOCK_REPOS,
  issues: MOCK_ISSUES,

  // Actions
  setConnectionStatus: (status) => set({ connectionStatus: status }),

  fetchWorkspaceData: async () => {
    try {
      const [reposRes, issuesRes] = await Promise.all([
        axios.get(`${API_BASE}/workspace/repos`),
        axios.get(`${API_BASE}/workspace/issues`),
      ]);
      set({
        repos: reposRes.data as Repository[],
        issues: issuesRes.data as Issue[],
      });
    } catch {
      // Offline fallback: retain current mock/cached state untouched.
    }
  },

  assignIssue: async (issueId, agentId) => {
    try {
      await axios.post(`${API_BASE}/workspace/issues/assign`, {
        issue_id: issueId,
        agent_id: agentId,
      });
    } catch {
      // Offline fallback: apply local state update below regardless.
    }
    set((state) => ({
      issues: state.issues.map((i) =>
        i.id === issueId
          ? { ...i, assignedAgent: agentId, status: 'IN_PROGRESS' as const }
          : i
      ),
    }));
  },

  createIssue: async (payload: CreateIssuePayload) => {
    try {
      const res = await axios.post(`${API_BASE}/workspace/issues`, payload);
      if (res.data.success) {
        set((state) => ({ issues: [...state.issues, res.data.issue] }));
      }
    } catch {
      // Offline fallback
      set((state) => ({
        issues: [
          ...state.issues,
          {
            id: Date.now(),
            ...payload,
            status: 'TODO',
            attemptCount: 0,
            maxAttempts: 3,
          },
        ],
      }));
    }
  },

  updateIssueStatus: async (issueId: number, status: IssueStatus) => {
    try {
      await axios.patch(`${API_BASE}/workspace/issues/${issueId}/status`, { status });
    } catch {
      // Offline fallback
    }
    set((state) => ({
      issues: state.issues.map((i) =>
        i.id === issueId ? { ...i, status } : i
      ),
    }));
  },

  triggerTask: async (issue: Issue) => {
    try {
      const userProfile = useAppStore.getState().userProfile;
      const repoFullName = userProfile?.githubRepo || issue.repo || 'ai-office-engine/backend';
      const [owner, repo] = repoFullName.split('/');

      await axios.post(`${API_BASE}/v1/task`, {
        owner: owner || 'ai-office-engine',
        repo: repo || 'backend',
        issue_number: issue.id,
        assigned_agent: issue.assignedAgent,
        verification_cmd: 'cargo check',
      });
    } catch {
      // Offline fallback: simulate dispatch locally
      if (issue.assignedAgent) {
        useAppStore.setState((s) => ({
          agentStates: { ...s.agentStates, [issue.assignedAgent!]: 'CODING' },
          agentMetadata: {
            ...s.agentMetadata,
            [issue.assignedAgent!]: {
              targetFile: 'src/main.rs',
              thoughtProcess: `Working on issue #${issue.id}: ${issue.title}`,
            },
          },
        }));
      }
    }
  },
});
