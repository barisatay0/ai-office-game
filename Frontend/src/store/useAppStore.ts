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
  UserProfile,
  WorkspaceAuthConfig,
  ToastMessage,
} from '../types/telemetry';
import { wsClient } from '../network/wsClient';

const API_BASE = 'http://127.0.0.1:8080/api';

let lastRewardTimestamp = 0;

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
  // ── DESKS ─────────────────────────────────────────────────────────────────
  {
    id: 'desk_wood_01', name: 'Classic Wooden Desk', category: 'DESK',
    priceCoins: 0, isPurchased: true, isEquipped: true, minTier: 'garage',
    icon: '🪵',
    perkDescription: 'Standard issue desk. Solid, reliable, gets the job done.',
    description: 'The trusty oak desk every great startup begins with. No perks, no complaints.',
    effectLabel: 'Desk Color: Warm Wood',
    effectKey: 'desk_color', effectValue: '#7a4e2a',
  },
  {
    id: 'desk_cyberpunk_01', name: 'Cyberpunk Neon Desk', category: 'DESK',
    priceCoins: 350, isPurchased: false, isEquipped: false, minTier: 'garage',
    icon: '💜',
    perkDescription: '+10% Coding Speed for all agents',
    description: 'RGB-lit acrylic surface with holographic cable management. Agents feel 10% more elite just sitting at it.',
    effectLabel: 'Desk Color: Neon Purple',
    effectKey: 'desk_color', effectValue: '#7c3aed',
  },
  {
    id: 'desk_mahogany_01', name: 'Executive Mahogany Desk', category: 'DESK',
    priceCoins: 450, isPurchased: false, isEquipped: false, minTier: 'co_working_hub',
    icon: '🍂',
    perkDescription: '+15% Energy Regen — agents recover fatigue faster',
    description: 'Hand-carved mahogany with brass fittings. The smell of success. Burnout recovers 15% faster.',
    effectLabel: 'Desk Color: Dark Mahogany',
    effectKey: 'desk_color', effectValue: '#6b2f1a',
  },
  {
    id: 'desk_glass_01', name: 'Tempered Glass Workstation', category: 'DESK',
    priceCoins: 700, isPurchased: false, isEquipped: false, minTier: 'tech_office',
    icon: '🔷',
    perkDescription: '-8% Token Cost per LLM call',
    description: 'Minimalist transparent glass desk with integrated cable routing. Inspires precision — agents use 8% fewer tokens.',
    effectLabel: 'Desk Color: Ice Blue',
    effectKey: 'desk_color', effectValue: '#0ea5e9',
  },
  // ── SKINS ─────────────────────────────────────────────────────────────────
  {
    id: 'skin_default', name: 'Default Developer', category: 'SKIN',
    priceCoins: 0, isPurchased: true, isEquipped: true, minTier: 'garage',
    icon: '👤',
    perkDescription: 'Standard agent appearance. No bonuses.',
    description: 'The classic dev look. Hoodie, coffee stains optional.',
    effectLabel: 'Agent Colour: Default',
    effectKey: 'agent_color_boost', effectValue: '0',
  },
  {
    id: 'skin_hacker_lead', name: 'Cyber Hacker', category: 'SKIN',
    priceCoins: 500, isPurchased: true, isEquipped: true, minTier: 'co_working_hub',
    icon: '🕶️',
    perkDescription: '-10% Token Cost — agents write tighter prompts',
    description: 'Matrix-green hoodie, fingerless gloves, terminal-green glasses. Agents in this skin compress prompts naturally.',
    effectLabel: 'Aura Glow: Green',
    effectKey: 'agent_aura', effectValue: '#22c55e',
  },
  {
    id: 'skin_wizard_hat', name: 'Code Wizard', category: 'SKIN',
    priceCoins: 600, isPurchased: false, isEquipped: false, minTier: 'tech_office',
    icon: '🧙',
    perkDescription: '+18% Coding Speed — magical keystrokes',
    description: 'Pointed hat and glowing staff. Agents channel ancient code spirits to type 18% faster.',
    effectLabel: 'Aura Glow: Gold',
    effectKey: 'agent_aura', effectValue: '#f59e0b',
  },
  {
    id: 'skin_astronaut', name: 'Space Engineer', category: 'SKIN',
    priceCoins: 900, isPurchased: false, isEquipped: false, minTier: 'enterprise_campus',
    icon: '🚀',
    perkDescription: '+25% Speed & -5% Error Rate — zero-gravity focus',
    description: 'Full NASA-grade suit. Agents operate at zero-gravity mental clarity, shipping code at orbital velocity.',
    effectLabel: 'Aura Glow: Blue',
    effectKey: 'agent_aura', effectValue: '#38bdf8',
  },
  // ── GADGETS ───────────────────────────────────────────────────────────────
  {
    id: 'gadget_coffee_basic', name: 'Office Coffee Machine', category: 'GADGET',
    priceCoins: 250, isPurchased: false, isEquipped: false, minTier: 'garage',
    icon: '☕',
    perkDescription: 'Prevents BURNOUT for 10 minutes after each task',
    description: 'Standard drip machine. Not gourmet, but it keeps the team going. Burnout cooldown extended by 10 min.',
    effectLabel: 'Burnout Shield: 10 min',
    effectKey: 'burnout_shield', effectValue: '10',
  },
  {
    id: 'gadget_gold_coffee', name: 'Golden Espresso Machine', category: 'GADGET',
    priceCoins: 800, isPurchased: false, isEquipped: false, minTier: 'tech_office',
    icon: '✨',
    perkDescription: '+20% Speed & burnout immunity for 20 min',
    description: '24-karat gold-plated Italian espresso machine. One shot = fully restored agent energy + turbo mode.',
    effectLabel: 'Burnout Shield: 20 min + Speed',
    effectKey: 'burnout_shield', effectValue: '20',
  },
  {
    id: 'gadget_mechanical_keyboard', name: 'Cherry MX Gold Keyboard', category: 'GADGET',
    priceCoins: 450, isPurchased: false, isEquipped: false, minTier: 'co_working_hub',
    icon: '⌨️',
    perkDescription: '+12% Coding Speed — satisfying clicks, faster output',
    description: 'Hand-lubed Cherry MX Gold switches with artisan keycaps. The sound alone makes agents type faster.',
    effectLabel: 'Speed Boost: +12%',
    effectKey: 'coding_speed', effectValue: '12',
  },
  {
    id: 'gadget_dual_monitor', name: 'Ultra-Wide Dual Monitor', category: 'GADGET',
    priceCoins: 650, isPurchased: false, isEquipped: false, minTier: 'tech_office',
    icon: '🖥️',
    perkDescription: '-15% Token Cost — agents see more context at once',
    description: '49-inch curved ultrawide with a 4K secondary. Agents hold more context in memory, cutting token use by 15%.',
    effectLabel: 'Token Discount: -15%',
    effectKey: 'token_cost', effectValue: '-15',
  },
  // ── PETS ──────────────────────────────────────────────────────────────────
  {
    id: 'pet_rubber_duck', name: 'Rubber Duck Debugger', category: 'PET',
    priceCoins: 120, isPurchased: false, isEquipped: false, minTier: 'garage',
    icon: '🦆',
    perkDescription: '-5% Error Rate — agents explain bugs to the duck',
    description: 'A classic yellow rubber duck placed on every desk. Agents explain code to it and magically find bugs 5% faster.',
    effectLabel: 'Error Rate: -5%',
    effectKey: 'error_rate', effectValue: '-5',
  },
  {
    id: 'pet_office_plant', name: 'Monstera Office Plant', category: 'PET',
    priceCoins: 200, isPurchased: false, isEquipped: false, minTier: 'garage',
    icon: '🌿',
    perkDescription: '+8% Team Morale — green vibes reduce stress',
    description: 'A large Monstera deliciosa. Studies confirm: plants make agents 8% less likely to burn out.',
    effectLabel: 'Morale Boost: +8%',
    effectKey: 'morale', effectValue: '8',
  },
  {
    id: 'pet_quantum_cat', name: 'Quantum Code Cat', category: 'PET',
    priceCoins: 1200, isPurchased: false, isEquipped: false, minTier: 'enterprise_campus',
    icon: '🐱',
    perkDescription: '+25% Speed & -15% Token Cost — both states simultaneously',
    description: 'Schrödinger\'s cat, but it\'s definitely shipping your code. Exists in all states — coding, reviewing, and napping.',
    effectLabel: 'All Stats Boosted',
    effectKey: 'all_boost', effectValue: '25',
  },
  // ── DECOR ─────────────────────────────────────────────────────────────────
  {
    id: 'decor_arcade_01', name: 'Retro Arcade Cabinet', category: 'DECOR',
    priceCoins: 400, isPurchased: false, isEquipped: false, minTier: 'garage',
    icon: '🕹️',
    perkDescription: '-10% Token Cost — agents game-ify their workflow',
    description: 'A glowing 80s arcade cabinet in the corner. Agents subconsciously optimize for high scores, spending 10% fewer tokens.',
    effectLabel: 'Token Discount: -10%',
    effectKey: 'token_cost', effectValue: '-10',
  },
  {
    id: 'decor_wall_graph', name: 'Productivity Wall Graph', category: 'DECOR',
    priceCoins: 180, isPurchased: false, isEquipped: false, minTier: 'garage',
    icon: '📈',
    perkDescription: '+5% Speed — visible metrics motivate the team',
    description: 'A large wall-mounted graph showing PRs merged and issues closed. Seeing the numbers go up makes agents work 5% harder.',
    effectLabel: 'Speed Boost: +5%',
    effectKey: 'coding_speed', effectValue: '5',
  },
  {
    id: 'decor_bookshelf', name: 'Engineering Bookshelf', category: 'DECOR',
    priceCoins: 300, isPurchased: false, isEquipped: false, minTier: 'co_working_hub',
    icon: '📚',
    perkDescription: '-8% Error Rate — agents consult the classics',
    description: 'SICP, DDIA, Clean Code, and 47 others. Agents browse during IDLE state, reducing bug rate by 8%.',
    effectLabel: 'Error Rate: -8%',
    effectKey: 'error_rate', effectValue: '-8',
  },
  {
    id: 'decor_neon_sign', name: 'Custom Neon Sign', category: 'DECOR',
    priceCoins: 550, isPurchased: false, isEquipped: false, minTier: 'tech_office',
    icon: '🌟',
    perkDescription: '+12% Morale — the office looks seriously cool',
    description: '"Ship It" in glowing magenta neon. Morale is directly correlated to how cool the office looks. +12%.',
    effectLabel: 'Morale Boost: +12%',
    effectKey: 'morale', effectValue: '12',
  },
];

interface AppStoreState {
  // Auth State
  isAuthenticated: boolean;
  isAuthModalOpen: boolean;
  googleAiEnabled: boolean;
  userProfile: UserProfile | null;

  connectionStatus: 'CONNECTED' | 'DISCONNECTED' | 'CONNECTING';
  coinBalance: number;
  tokensUsed: number;
  officeTier: OfficeTier;
  agentStates: Record<AgentId, AgentState>;
  previousAgentStates: Record<AgentId, AgentState>;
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

  // Auth Actions
  openAuthModal: () => void;
  closeAuthModal: () => void;
  setGoogleAiEnabled: (enabled: boolean) => void;
  loginAsGuest: () => void;
  loginWithGoogle: () => Promise<void>;
  handleGoogleCallback: (code: string, state: string) => Promise<void>;
  loginWithWorkspace: (config: WorkspaceAuthConfig) => Promise<void>;
  logout: () => void;

  // Modal Actions
  openWhiteboardModal: () => void;
  closeWhiteboardModal: () => void;
  openStoreModal: () => void;
  closeStoreModal: () => void;
  inspectAgent: (agentId: AgentId | null) => void;
  closeAgentModal: () => void;

  // Toast Notification Slice
  toasts: ToastMessage[];
  addToast: (message: string, type?: 'coin' | 'xp' | 'burnout' | 'info') => void;
  removeToast: (id: string) => void;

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
  // Auth Initial State
  isAuthenticated: false,
  isAuthModalOpen: true,
  googleAiEnabled: false,
  userProfile: null,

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
  previousAgentStates: {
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

  // Auth Actions
  openAuthModal: () => set({ isAuthModalOpen: true }),
  closeAuthModal: () => set({ isAuthModalOpen: false }),
  setGoogleAiEnabled: (enabled) => set({ googleAiEnabled: enabled }),

  loginAsGuest: () => {
    set({
      isAuthenticated: true,
      isAuthModalOpen: false,
      userProfile: {
        name: 'Guest Developer',
        isGuest: true,
        githubRepo: 'ai-office-engine/backend',
      },
    });
  },

  loginWithGoogle: async () => {
    try {
      const res = await axios.get(`${API_BASE}/auth/google/url`);
      const { url, code_verifier, state } = res.data || {};

      if (code_verifier) {
        sessionStorage.setItem('pkce_verifier', code_verifier);
      }
      if (state) {
        sessionStorage.setItem('oauth_state', state);
      }
      if (url) {
        window.location.href = url;
      }
    } catch (err) {
      console.error('[Google OAuth URL Request Error]:', err);
    }
  },

  handleGoogleCallback: async (code: string, state: string) => {
    const code_verifier = sessionStorage.getItem('pkce_verifier');
    try {
      const res = await axios.post(`${API_BASE}/auth/google/callback`, {
        code,
        state,
        code_verifier,
      });

      if (res.status === 200 && (res.data?.token || res.data?.sessionToken || res.data?.user)) {
        const user = res.data.user || {};
        set({
          googleAiEnabled: true,
          isAuthenticated: true,
          isAuthModalOpen: false,
          userProfile: {
            name: user.name || 'Google AI Developer',
            email: user.email || 'dev@google.com',
            avatarUrl: user.picture || user.avatarUrl,
            githubRepo: 'ai-office-engine/backend',
            isGuest: false,
          },
        });
        sessionStorage.removeItem('pkce_verifier');
        sessionStorage.removeItem('oauth_state');
      }
    } catch (err) {
      console.error('[Google OAuth Callback Error]:', err);
    }
  },

  loginWithWorkspace: async (config) => {
    set((state) => ({
      isAuthenticated: true,
      isAuthModalOpen: false,
      googleAiEnabled: config.googleAiEnabled ?? state.googleAiEnabled,
      userProfile: {
        name: config.githubRepo ? config.githubRepo.split('/')[0] || 'Workspace Dev' : 'Workspace Dev',
        githubRepo: config.githubRepo || 'ai-office-engine/backend',
        githubPat: config.githubPat,
        openaiKey: config.openaiKey,
        anthropicKey: config.anthropicKey,
        ollamaEndpoint: config.ollamaEndpoint || 'http://localhost:11434',
        isGuest: false,
      },
    }));
  },

  logout: () => {
    set({
      isAuthenticated: false,
      isAuthModalOpen: true,
      googleAiEnabled: false,
      userProfile: null,
    });
  },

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

  // Toast Implementation
  toasts: [],
  addToast: (message, type = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const newToast: ToastMessage = { id, message, type, timestamp: Date.now() };
    set((state) => ({ toasts: [...state.toasts, newToast] }));
  },
  removeToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
  },

  setConnectionStatus: (status) => set({ connectionStatus: status }),
  updateFromMetrics: (coins, tokens, tier) => set({ coinBalance: coins, tokensUsed: tokens, officeTier: tier }),

  handleTelemetryEvent: (event) => {
    const state = get();
    const now = Date.now();

    // Reward triggers for tasks & burnout alerts (rate-limited to 1000ms debounce)
    if (event.event_type === 'PATCH_APPLIED' || event.event_type === 'PR_DELIVERED' || event.event_type === 'VERIFICATION_STATUS') {
      if (now - lastRewardTimestamp >= 1000) {
        lastRewardTimestamp = now;
        state.addToast('🪙 +100 Gold Coins Earned!', 'coin');
        state.addToast('⭐ +50 XP Gained!', 'xp');
        set({ coinBalance: state.coinBalance + 100 });
      }
    } else if (event.current_state === 'BURNOUT') {
      state.addToast(`🔥 Agent ${event.agent_id.replace('_', ' ').toUpperCase()} Overheated!`, 'burnout');
    }

    set((s) => ({
      previousAgentStates: event.current_state !== 'IDLE' ? {
        ...s.previousAgentStates,
        [event.agent_id]: event.current_state,
      } : s.previousAgentStates,
      agentStates: {
        ...s.agentStates,
        [event.agent_id]: event.current_state,
      },
      agentMetadata: {
        ...s.agentMetadata,
        [event.agent_id]: {
          targetFile: event.metadata.target_file || s.agentMetadata[event.agent_id]?.targetFile,
          thoughtProcess: event.metadata.thought_process || s.agentMetadata[event.agent_id]?.thoughtProcess,
        },
      },
      recentEvents: [event, ...s.recentEvents.slice(0, 49)],
    }));
  },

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
      const serverItems: StoreItem[] = Array.isArray(res.data)
        ? res.data
        : (res.data?.items ?? []);

      // Only merge if the server actually returned items.
      // Merge purchase/equip state from server onto the rich local registry
      // so we never lose descriptions, icons, or effectKey data.
      if (serverItems.length > 0) {
        set((state) => ({
          storeItemRegistry: state.storeItemRegistry.map((local) => {
            const serverMatch = serverItems.find((s) => s.id === local.id);
            if (!serverMatch) return local;
            return {
              ...local,
              isPurchased: serverMatch.isPurchased ?? local.isPurchased,
              isEquipped:  serverMatch.isEquipped  ?? local.isEquipped,
              priceCoins:  serverMatch.priceCoins  ?? local.priceCoins,
            };
          }),
        }));
      }
      // If server returns nothing (offline / empty), keep local mock data as-is
    } catch {
      // Network error — keep local mock data untouched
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
      previousAgentStates: {
        ...state.previousAgentStates,
        [agentId]: state.agentStates[agentId] !== 'IDLE' ? state.agentStates[agentId] : (state.previousAgentStates[agentId] || 'CODING'),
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
      agentStates: { ...state.agentStates, [agentId]: state.previousAgentStates[agentId] || 'CODING' },
    }));
  },
}));
