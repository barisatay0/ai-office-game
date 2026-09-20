import type { StateCreator } from 'zustand';
import type {
  AgentId,
  AgentState,
  EmployeeProfile,
} from '../../types';
import { DEFAULT_EMPLOYEES } from '../../types';

// ─── Employee Slice State ─────────────────────────────────────────────────────

export interface EmployeeSliceState {
  /** Full rich profiles, keyed by AgentId string. */
  employees: Record<AgentId, EmployeeProfile>;

  /**
   * Legacy runtime state map — kept for backward-compat with AgentModal,
   * HUD, OfficeScene, and handleTelemetryEvent.
   */
  agentStates: Record<AgentId, AgentState>;
  previousAgentStates: Record<AgentId, AgentState>;
  agentMetadata: Record<AgentId, { targetFile?: string; thoughtProcess?: string }>;

  /** Currently inspected agent in the God Mode modal. */
  inspectedAgentId: AgentId | null;
}

// ─── Employee Slice Actions ───────────────────────────────────────────────────

export interface EmployeeSliceActions {
  /** Overwrite the free-text context injected before each task. */
  updateContextOverride: (agentId: AgentId, override: string) => void;
  /** Add a new employee to the roster (hiring flow). */
  hireEmployee: (profile: EmployeeProfile) => void;
  /** Remove an employee from the roster (firing flow). */
  fireEmployee: (agentId: AgentId) => void;
  /** Open the God Mode inspection modal for an agent. */
  inspectAgent: (agentId: AgentId | null) => void;
  /** Close the God Mode inspection modal. */
  closeAgentModal: () => void;
}

export type EmployeeSlice = EmployeeSliceState & EmployeeSliceActions;

// ─── Default Roster ───────────────────────────────────────────────────────────

function buildDefaultEmployeeRecord(): Record<AgentId, EmployeeProfile> {
  const record: Record<AgentId, EmployeeProfile> = {};
  for (const emp of DEFAULT_EMPLOYEES) {
    record[emp.id] = emp;
  }
  return record;
}

function buildDefaultAgentStates(): Record<AgentId, AgentState> {
  return {
    team_lead: 'PLANNING',
    frontend_dev: 'CODING',
    backend_dev: 'BURNOUT',
    devops_dev: 'IDLE',
    code_reviewer: 'REVIEWING',
  };
}

function buildDefaultAgentMetadata(): Record<
  AgentId,
  { targetFile?: string; thoughtProcess?: string }
> {
  return {
    team_lead: {
      targetFile: 'architecture.md',
      thoughtProcess:
        'Analyzing system dependencies and breaking down issue #101',
    },
    frontend_dev: {
      targetFile: 'src/game/OfficeScene.ts',
      thoughtProcess: 'Constructing 2:1 isometric grid projection matrix',
    },
    backend_dev: {
      targetFile: 'src/main.rs',
      thoughtProcess: 'CPU temperature spike. High energy consumption detected.',
    },
    devops_dev: {
      targetFile: 'Dockerfile',
      thoughtProcess: 'Standing by for container build tasks',
    },
    code_reviewer: {
      targetFile: 'src/models/events.rs',
      thoughtProcess: 'Inspecting data structure serialization safety',
    },
  };
}

// ─── Slice Creator ────────────────────────────────────────────────────────────

export const createEmployeeSlice: StateCreator<
  EmployeeSlice,
  [],
  [],
  EmployeeSlice
> = (set) => ({
  // State
  employees: buildDefaultEmployeeRecord(),
  agentStates: buildDefaultAgentStates(),
  previousAgentStates: buildDefaultAgentStates(),
  agentMetadata: buildDefaultAgentMetadata(),
  inspectedAgentId: null,

  // Actions
  updateContextOverride: (agentId, override) => {
    set((state) => {
      const existing = state.employees[agentId];
      if (!existing) return state;
      return {
        employees: {
          ...state.employees,
          [agentId]: { ...existing, contextOverride: override },
        },
      };
    });
  },

  hireEmployee: (profile) => {
    const activatedProfile = { ...profile, isActive: true };
    set((state) => ({
      employees: { ...state.employees, [profile.id]: activatedProfile },
      agentStates: { ...state.agentStates, [profile.id]: 'IDLE' },
      previousAgentStates: {
        ...state.previousAgentStates,
        [profile.id]: 'IDLE',
      },
      agentMetadata: {
        ...state.agentMetadata,
        [profile.id]: {
          targetFile: undefined,
          thoughtProcess: 'Joined the team. Ready for sprint assignment.',
        },
      },
    }));
  },

  fireEmployee: (agentId) => {
    set((state) => {
      const employees = { ...state.employees };
      const agentStates = { ...state.agentStates };
      const previousAgentStates = { ...state.previousAgentStates };
      const agentMetadata = { ...state.agentMetadata };

      delete employees[agentId];
      delete agentStates[agentId];
      delete previousAgentStates[agentId];
      delete agentMetadata[agentId];

      return { employees, agentStates, previousAgentStates, agentMetadata };
    });
  },

  inspectAgent: (agentId) => set({ inspectedAgentId: agentId }),
  closeAgentModal: () => set({ inspectedAgentId: null }),
});
