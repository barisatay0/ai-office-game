import { create } from 'zustand';
import axios from 'axios';
import type {
  AgentId,
  AgentState,
  OfficeTier,
  TelemetryEvent,
  Issue,
  Repository,
  StoreItem,
} from '../types/telemetry';
import { wsClient } from '../network/wsClient';

const API_BASE = 'http://127.0.0.1:8080/api';

const MOCK_REPOS: Repository[] = [
  { id: 'repo-1', name: 'ai-office-engine/backend', branch: 'main', openIssueCount: 3 },
  { id: 'repo-2', name: 'ai-office-engine/frontend', branch: 'feature/god-mode', openIssueCount: 2 },
];

const MOCK_ISSUES: Issue[] = [
  {
    id: 101,
    title: 'Implement WebSocket Telemetry Event Stream',
    description: 'Add real-time pub/sub broadasting in Rust backend for agent state telemetry.',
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
    description: 'Deploy Tauri release binaries and backend containers via GitHub Actions.',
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
    description: 'Verify token expiration boundaries and secure secret key rotators.',
    status: 'REVIEW',
    assignedAgent: 'code_reviewer',
    priority: 'HIGH',
    repo: 'ai-office-engine/backend',
    attemptCount: 1,
    maxAttempts: 3,
  },
];

const MOCK_STORE_ITEMS: StoreItem[] = [
  { id: 'desk-cyber', name: 'Cyberpunk Neon Desk', category: 'DESK', priceCoins: 150, perkDescription: '+10% Coding Speed', isPurchased: false, isEquipped: false },
  { id: 'desk-mahogany', name: 'Executive Mahogany Desk', category: 'DESK', priceCoins: 300, perkDescription: '+15% Energy Regen', isPurchased: false, isEquipped: false },
  { id: 'skin-hacker', name: 'Hacker Hoodie Agent Skin', category: 'SKIN', priceCoins: 100, perkDescription: '-5% Error Rate', isPurchased: true, isEquipped: true },
  { id: 'gadget-coffee', name: 'Espresso Machine 3000', category: 'GADGET', priceCoins: 200, perkDescription: 'Prevents Agent Burnout', isPurchased: false, isEquipped: false },
  { id: 'pet-cat', name: 'Pixel Office Cat', category: 'PET', priceCoins: 250, perkDescription: '+5% Team Morale', isPurchased: false, isEquipped: false },
  { id: 'decor-arcade', name: 'Retro Arcade Cabinet', category: 'DECOR', priceCoins: 180, perkDescription: '-10% Token Cost', isPurchased: false, isEquipped: false },
];

interface AppStoreState {
  connectionStatus: 'CONNECTED' | 'DISCONNECTED' | 'CONNECTING';
  coinBalance: number;
  tokensUsed: number;
  officeTier: OfficeTier;
  agentStates: Record<AgentId, AgentState>;
  agentMetadata: Record<AgentId, { targetFile?: string; thoughtProcess?: string }>;
  recentEvents: TelemetryEvent[];

  // Modal Visibility
  isWhiteboardOpen: boolean;
  isStoreOpen: boolean;
  inspectedAgentId: AgentId | null;

  // Domain Data
  repos: Repository[];
  issues: Issue[];
  storeItemRegistry: StoreItem[];

  // Modal Actions
  openWhiteboardModal: () => void;
  closeWhiteboardModal: () => void;
  openStoreModal: () => void;
  closeStoreModal: () => void;
  inspectAgent: (agentId: AgentId | null) => void;
  closeAgentModal: () => void;

  // Domain & API Actions
  setConnectionStatus: (status: 'CONNECTED' | 'DISCONNECTED' | 'CONNECTING') => void;
  updateFromMetrics: (coins: number, tokens: number, tier: OfficeTier) => void;
  handleTelemetryEvent: (event: TelemetryEvent) => void;
  fetchWorkspaceData: () => Promise<void>;
  assignIssue: (issueId: number, agentId: AgentId) => Promise<void>;
  fetchStoreItems: () => Promise<void>;
  purchaseStoreItem: (itemId: string) => Promise<void>;
  equipStoreItem: (itemId: string) => Promise<void>;
  upgradeOfficeTier: () => Promise<void>;
  restAgent: (agentId: AgentId) => Promise<void>;
  interveneAgent: (agentId: AgentId, prompt: string) => Promise<void>;
  pauseAgent: (agentId: AgentId) => void;
  resumeAgent: (agentId: AgentId) => void;
}

export const useAppStore = create<AppStoreState>((set, get) => ({
  connectionStatus: 'CONNECTING',
  coinBalance: 500,
  tokensUsed: 12450,
  officeTier: 'garage',
  agentStates: {
    team_lead: 'PLANNING',
    frontend_dev: 'CODING',
    backend_dev: 'BURNOUT',
    devops_dev: 'IDLE',
    code_reviewer: 'REVIEWING',
  },
  agentMetadata: {
    team_lead: { targetFile: 'architecture.md', thoughtProcess: 'Analyzing system dependencies and breaking down issue #101' },
    frontend_dev: { targetFile: 'src/game/OfficeScene.ts', thoughtProcess: 'Constructing 2:1 isometric grid projection matrix' },
    backend_dev: { targetFile: 'src/main.rs', thoughtProcess: 'CPU temperature spike. High energy consumption detected.' },
    devops_dev: { targetFile: 'Dockerfile', thoughtProcess: 'Standing by for container build tasks' },
    code_reviewer: { targetFile: 'src/models/events.rs', thoughtProcess: 'Inspecting data structure serialization safety' },
  },
  recentEvents: [],

  isWhiteboardOpen: false,
  isStoreOpen: false,
  inspectedAgentId: null,

  repos: MOCK_REPOS,
  issues: MOCK_ISSUES,
  storeItemRegistry: MOCK_STORE_ITEMS,

  openWhiteboardModal: () => {
    set({ isWhiteboardOpen: true });
    get().fetchWorkspaceData();
  },
  closeWhiteboardModal: () => set({ isWhiteboardOpen: false }),

  openStoreModal: () => {
    set({ isStoreOpen: true });
    get().fetchStoreItems();
  },
  closeStoreModal: () => set({ isStoreOpen: false }),

  inspectAgent: (agentId) => set({ inspectedAgentId: agentId }),
  closeAgentModal: () => set({ inspectedAgentId: null }),

  setConnectionStatus: (status) => set({ connectionStatus: status }),
  updateFromMetrics: (coins, tokens, tier) => set({ coinBalance: coins, tokensUsed: tokens, officeTier: tier }),

  handleTelemetryEvent: (event) => set((state) => ({
    agentStates: {
      ...state.agentStates,
      [event.agent_id]: event.current_state,
    },
    agentMetadata: {
      ...state.agentMetadata,
      [event.agent_id]: {
        targetFile: event.metadata.target_file || state.agentMetadata[event.agent_id]?.targetFile,
        thoughtProcess: event.metadata.thought_process || state.agentMetadata[event.agent_id]?.thoughtProcess,
      },
    },
    recentEvents: [event, ...state.recentEvents.slice(0, 49)],
  })),

  fetchWorkspaceData: async () => {
    try {
      const [reposRes, issuesRes] = await Promise.all([
        axios.get(`${API_BASE}/workspace/repos`),
        axios.get(`${API_BASE}/workspace/issues`),
      ]);
      set({ repos: reposRes.data, issues: issuesRes.data });
    } catch {
      // Offline fallback: keep current state or mock data
    }
  },

  assignIssue: async (issueId, agentId) => {
    try {
      await axios.post(`${API_BASE}/workspace/issues/assign`, { issue_id: issueId, agent_id: agentId });
    } catch {
      // Local state update fallback
    }
    set((state) => ({
      issues: state.issues.map((i) =>
        i.id === issueId ? { ...i, assignedAgent: agentId, status: 'IN_PROGRESS' } : i
      ),
    }));
  },

  fetchStoreItems: async () => {
    try {
      const res = await axios.get(`${API_BASE}/store/items`);
      const items = Array.isArray(res.data) ? res.data : (res.data.items || []);
      set({ storeItemRegistry: items });
    } catch {
      // Offline fallback
    }
  },

  purchaseStoreItem: async (itemId) => {
    const item = get().storeItemRegistry.find((i) => i.id === itemId);
    if (!item || get().coinBalance < item.priceCoins) return;

    try {
      await axios.post(`${API_BASE}/store/purchase`, { item_id: itemId });
    } catch {
      // Local fallback
    }

    set((state) => ({
      coinBalance: state.coinBalance - item.priceCoins,
      storeItemRegistry: state.storeItemRegistry.map((i) =>
        i.id === itemId ? { ...i, isPurchased: true } : i
      ),
    }));
  },

  equipStoreItem: async (itemId) => {
    try {
      await axios.post(`${API_BASE}/store/equip`, { item_id: itemId });
    } catch {
      // Local fallback
    }

    set((state) => {
      const targetItem = state.storeItemRegistry.find((i) => i.id === itemId);
      if (!targetItem) return state;

      return {
        storeItemRegistry: state.storeItemRegistry.map((i) => {
          if (i.category === targetItem.category) {
            return { ...i, isEquipped: i.id === itemId };
          }
          return i;
        }),
      };
    });
  },

  upgradeOfficeTier: async () => {
    const current = get().officeTier;
    const tiers: OfficeTier[] = ['garage', 'co_working_hub', 'tech_office', 'enterprise_campus'];
    const nextIdx = tiers.indexOf(current) + 1;
    if (nextIdx >= tiers.length) return;

    const nextTier = tiers[nextIdx];
    try {
      await axios.post(`${API_BASE}/office/upgrade-tier`, { tier: nextTier });
    } catch {
      // Local fallback
    }

    set({ officeTier: nextTier });
  },

  restAgent: async (agentId) => {
    try {
      await axios.post(`${API_BASE}/lounge/rest-agent`, { agent_id: agentId, lounge_item: 'coffee_gold' });
    } catch {
      // Local fallback
    }

    set((state) => ({
      agentStates: {
        ...state.agentStates,
        [agentId]: 'IDLE',
      },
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
    // Send WebSocket command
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
  },

  pauseAgent: (agentId) => {
    wsClient.sendCommand({
      command: 'COMMAND_PAUSE_AGENT',
      agent_id: agentId,
    });
    set((state) => ({
      agentStates: { ...state.agentStates, [agentId]: 'IDLE' },
    }));
  },

  resumeAgent: (agentId) => {
    wsClient.sendCommand({
      command: 'COMMAND_RESUME_AGENT',
      agent_id: agentId,
    });
    set((state) => ({
      agentStates: { ...state.agentStates, [agentId]: 'CODING' },
    }));
  },
}));
