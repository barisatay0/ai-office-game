import type { StateCreator } from 'zustand';
import axios from 'axios';
import type { AgentId, AgentState, OfficeTier, TelemetryEvent } from '../../types';
import { wsClient } from '../../network/wsClient';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8080/api';

let lastRewardTimestamp = 0;

// ─── Office Slice State ───────────────────────────────────────────────────────

export interface OfficeSliceState {
  coinBalance: number;
  xp: number;
  tokensUsed: number;
  officeTier: OfficeTier;
  recentEvents: TelemetryEvent[];
}

// ─── Office Slice Actions ─────────────────────────────────────────────────────

export interface OfficeSliceActions {
  updateFromMetrics: (coins: number, tokens: number, tier: OfficeTier) => void;
  handleTelemetryEvent: (event: TelemetryEvent) => void;
  upgradeOfficeTier: () => Promise<void>;
  restAgent: (agentId: AgentId) => Promise<void>;
  interveneAgent: (agentId: AgentId, prompt: string) => Promise<void>;
  pauseAgent: (agentId: AgentId) => void;
  resumeAgent: (agentId: AgentId) => void;
}

export type OfficeSlice = OfficeSliceState & OfficeSliceActions;

// ─── Cross-slice dependencies injected by the composed store ──────────────────

type WithToasts = {
  addToast: (message: string, type?: 'coin' | 'xp' | 'burnout' | 'info') => void;
};

type WithEmployeeState = {
  agentStates: Record<AgentId, AgentState>;
  previousAgentStates: Record<AgentId, AgentState>;
  agentMetadata: Record<AgentId, { targetFile?: string; thoughtProcess?: string }>;
};

// ─── Slice Creator ────────────────────────────────────────────────────────────

export const createOfficeSlice: StateCreator<
  OfficeSlice & WithToasts & WithEmployeeState,
  [],
  [],
  OfficeSlice
> = (set, get) => ({
  // State
  coinBalance: 500,
  xp: 150,
  tokensUsed: 12450,
  officeTier: 'garage',
  recentEvents: [],

  // Actions
  updateFromMetrics: (coins, tokens, tier) =>
    set({ coinBalance: coins, tokensUsed: tokens, officeTier: tier }),

  handleTelemetryEvent: (event) => {
    const { addToast } = get();
    const now = Date.now();

    if (
      event.event_type === 'PATCH_APPLIED' ||
      event.event_type === 'PR_DELIVERED' ||
      event.event_type === 'VERIFICATION_STATUS'
    ) {
      if (now - lastRewardTimestamp >= 1000) {
        lastRewardTimestamp = now;
        addToast('🪙 +100 Gold Coins Earned!', 'coin');
        addToast('⭐ +50 XP Gained!', 'xp');
        set((s) => ({ coinBalance: s.coinBalance + 100, xp: s.xp + 50 }));
      }
    } else if (event.current_state === 'BURNOUT') {
      addToast(
        `🔥 Agent ${event.agent_id.replace('_', ' ').toUpperCase()} Overheated!`,
        'burnout'
      );
    }

    // Update the legacy agentStates & agentMetadata that existing UI reads.
    set((s) => ({
      previousAgentStates:
        event.current_state !== 'IDLE'
          ? {
              ...s.previousAgentStates,
              [event.agent_id]: event.current_state,
            }
          : s.previousAgentStates,
      agentStates: {
        ...s.agentStates,
        [event.agent_id]: event.current_state,
      },
      agentMetadata: {
        ...s.agentMetadata,
        [event.agent_id]: {
          targetFile:
            event.metadata.target_file ??
            s.agentMetadata[event.agent_id]?.targetFile,
          thoughtProcess:
            event.metadata.thought_process ??
            s.agentMetadata[event.agent_id]?.thoughtProcess,
        },
      },
      recentEvents: [event, ...s.recentEvents.slice(0, 49)],
    }));
  },

  upgradeOfficeTier: async () => {
    const current = get().officeTier;
    const tiers: OfficeTier[] = [
      'garage',
      'co_working_hub',
      'tech_office',
      'enterprise_campus',
    ];
    const nextIdx = tiers.indexOf(current) + 1;
    if (nextIdx >= tiers.length) return;

    const nextTier = tiers[nextIdx];
    try {
      await axios.post(`${API_BASE}/office/upgrade-tier`, { tier: nextTier });
    } catch {
      // Offline fallback: apply local tier advancement.
    }
    set({ officeTier: nextTier });
  },

  restAgent: async (agentId) => {
    try {
      await axios.post(`${API_BASE}/lounge/rest-agent`, {
        agent_id: agentId,
        lounge_item: 'coffee_gold',
      });
    } catch {
      // Offline fallback: restore locally.
    }
    set((state) => ({
      agentStates: { ...state.agentStates, [agentId]: 'IDLE' },
      agentMetadata: {
        ...state.agentMetadata,
        [agentId]: {
          ...state.agentMetadata[agentId],
          thoughtProcess: 'Rested in Lounge. Energy fully restored.',
        },
      },
    }));
  },

  interveneAgent: async (agentId, prompt) => {
    wsClient.sendCommand({
      command: 'COMMAND_INJECT_PROMPT',
      agent_id: agentId,
      injected_prompt: prompt,
    });
    set((state) => ({
      agentMetadata: {
        ...state.agentMetadata,
        [agentId]: {
          ...state.agentMetadata[agentId],
          thoughtProcess: `[GOD MODE INTERVENTION]: ${prompt}`,
        },
      },
    }));
    // Satisfy eslint — interveneAgent is async for future await usage.
    await Promise.resolve();
  },

  pauseAgent: (agentId) => {
    wsClient.sendCommand({ command: 'COMMAND_PAUSE_AGENT', agent_id: agentId });
    set((state) => ({
      previousAgentStates: {
        ...state.previousAgentStates,
        [agentId]:
          state.agentStates[agentId] !== 'IDLE'
            ? state.agentStates[agentId]
            : (state.previousAgentStates[agentId] ?? 'CODING'),
      },
      agentStates: { ...state.agentStates, [agentId]: 'IDLE' },
    }));
  },

  resumeAgent: (agentId) => {
    wsClient.sendCommand({
      command: 'COMMAND_RESUME_AGENT',
      agent_id: agentId,
    });
    set((state) => ({
      agentStates: {
        ...state.agentStates,
        [agentId]: state.previousAgentStates[agentId] ?? 'CODING',
      },
    }));
  },
});
