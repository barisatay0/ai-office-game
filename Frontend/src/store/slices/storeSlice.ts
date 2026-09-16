import type { StateCreator } from 'zustand';
import axios from 'axios';
import type { StoreItem } from '../../types';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8080/api';

// ─── Mock Catalog ─────────────────────────────────────────────────────────────

const MOCK_STORE_ITEMS: StoreItem[] = [
  // ── DESKS ──────────────────────────────────────────────────────────────────
  {
    id: 'desk_wood_01',
    name: 'Classic Wooden Desk',
    category: 'DESK',
    priceCoins: 0,
    isPurchased: true,
    isEquipped: true,
    minTier: 'garage',
    icon: '🪵',
    perkDescription: 'Standard issue desk. Solid, reliable, gets the job done.',
    description:
      'The trusty oak desk every great startup begins with. No perks, no complaints.',
    effectLabel: 'Desk Color: Warm Wood',
    effectKey: 'desk_color',
    effectValue: '#7a4e2a',
  },
  {
    id: 'desk_cyberpunk_01',
    name: 'Cyberpunk Neon Desk',
    category: 'DESK',
    priceCoins: 350,
    isPurchased: false,
    isEquipped: false,
    minTier: 'garage',
    icon: '💜',
    perkDescription: '+10% Coding Speed for all agents',
    description:
      'RGB-lit acrylic surface with holographic cable management. Agents feel 10% more elite just sitting at it.',
    effectLabel: 'Desk Color: Neon Purple',
    effectKey: 'desk_color',
    effectValue: '#7c3aed',
  },
  {
    id: 'desk_mahogany_01',
    name: 'Executive Mahogany Desk',
    category: 'DESK',
    priceCoins: 450,
    isPurchased: false,
    isEquipped: false,
    minTier: 'co_working_hub',
    icon: '🍂',
    perkDescription: '+15% Energy Regen — agents recover fatigue faster',
    description:
      'Hand-carved mahogany with brass fittings. The smell of success. Burnout recovers 15% faster.',
    effectLabel: 'Desk Color: Dark Mahogany',
    effectKey: 'desk_color',
    effectValue: '#6b2f1a',
  },
  {
    id: 'desk_glass_01',
    name: 'Tempered Glass Workstation',
    category: 'DESK',
    priceCoins: 700,
    isPurchased: false,
    isEquipped: false,
    minTier: 'tech_office',
    icon: '🔷',
    perkDescription: '-8% Token Cost per LLM call',
    description:
      'Minimalist transparent glass desk with integrated cable routing. Inspires precision — agents use 8% fewer tokens.',
    effectLabel: 'Desk Color: Ice Blue',
    effectKey: 'desk_color',
    effectValue: '#0ea5e9',
  },
  // ── SKINS ──────────────────────────────────────────────────────────────────
  {
    id: 'skin_default',
    name: 'Default Developer',
    category: 'SKIN',
    priceCoins: 0,
    isPurchased: true,
    isEquipped: true,
    minTier: 'garage',
    icon: '👤',
    perkDescription: 'Standard agent appearance. No bonuses.',
    description: 'The classic dev look. Hoodie, coffee stains optional.',
    effectLabel: 'Agent Colour: Default',
    effectKey: 'agent_color_boost',
    effectValue: '0',
  },
  {
    id: 'skin_hacker_lead',
    name: 'Cyber Hacker',
    category: 'SKIN',
    priceCoins: 500,
    isPurchased: true,
    isEquipped: true,
    minTier: 'co_working_hub',
    icon: '🕶️',
    perkDescription: '-10% Token Cost — agents write tighter prompts',
    description:
      'Matrix-green hoodie, fingerless gloves, terminal-green glasses. Agents in this skin compress prompts naturally.',
    effectLabel: 'Aura Glow: Green',
    effectKey: 'agent_aura',
    effectValue: '#22c55e',
  },
  {
    id: 'skin_wizard_hat',
    name: 'Code Wizard',
    category: 'SKIN',
    priceCoins: 600,
    isPurchased: false,
    isEquipped: false,
    minTier: 'tech_office',
    icon: '🧙',
    perkDescription: '+18% Coding Speed — magical keystrokes',
    description:
      'Pointed hat and glowing staff. Agents channel ancient code spirits to type 18% faster.',
    effectLabel: 'Aura Glow: Gold',
    effectKey: 'agent_aura',
    effectValue: '#f59e0b',
  },
  {
    id: 'skin_astronaut',
    name: 'Space Engineer',
    category: 'SKIN',
    priceCoins: 900,
    isPurchased: false,
    isEquipped: false,
    minTier: 'enterprise_campus',
    icon: '🚀',
    perkDescription: '+25% Speed & -5% Error Rate — zero-gravity focus',
    description:
      'Full NASA-grade suit. Agents operate at zero-gravity mental clarity, shipping code at orbital velocity.',
    effectLabel: 'Aura Glow: Blue',
    effectKey: 'agent_aura',
    effectValue: '#38bdf8',
  },
  // ── GADGETS ────────────────────────────────────────────────────────────────
  {
    id: 'gadget_coffee_basic',
    name: 'Office Coffee Machine',
    category: 'GADGET',
    priceCoins: 250,
    isPurchased: false,
    isEquipped: false,
    minTier: 'garage',
    icon: '☕',
    perkDescription: 'Prevents BURNOUT for 10 minutes after each task',
    description:
      'Standard drip machine. Not gourmet, but it keeps the team going. Burnout cooldown extended by 10 min.',
    effectLabel: 'Burnout Shield: 10 min',
    effectKey: 'burnout_shield',
    effectValue: '10',
  },
  {
    id: 'gadget_gold_coffee',
    name: 'Golden Espresso Machine',
    category: 'GADGET',
    priceCoins: 800,
    isPurchased: false,
    isEquipped: false,
    minTier: 'tech_office',
    icon: '✨',
    perkDescription: '+20% Speed & burnout immunity for 20 min',
    description:
      '24-karat gold-plated Italian espresso machine. One shot = fully restored agent energy + turbo mode.',
    effectLabel: 'Burnout Shield: 20 min + Speed',
    effectKey: 'burnout_shield',
    effectValue: '20',
  },
  {
    id: 'gadget_mechanical_keyboard',
    name: 'Cherry MX Gold Keyboard',
    category: 'GADGET',
    priceCoins: 450,
    isPurchased: false,
    isEquipped: false,
    minTier: 'co_working_hub',
    icon: '⌨️',
    perkDescription: '+12% Coding Speed — satisfying clicks, faster output',
    description:
      'Hand-lubed Cherry MX Gold switches with artisan keycaps. The sound alone makes agents type faster.',
    effectLabel: 'Speed Boost: +12%',
    effectKey: 'coding_speed',
    effectValue: '12',
  },
  {
    id: 'gadget_dual_monitor',
    name: 'Ultra-Wide Dual Monitor',
    category: 'GADGET',
    priceCoins: 650,
    isPurchased: false,
    isEquipped: false,
    minTier: 'tech_office',
    icon: '🖥️',
    perkDescription: '-15% Token Cost — agents see more context at once',
    description:
      '49-inch curved ultrawide with a 4K secondary. Agents hold more context in memory, cutting token use by 15%.',
    effectLabel: 'Token Discount: -15%',
    effectKey: 'token_cost',
    effectValue: '-15',
  },
  // ── PETS ───────────────────────────────────────────────────────────────────
  {
    id: 'pet_rubber_duck',
    name: 'Rubber Duck Debugger',
    category: 'PET',
    priceCoins: 120,
    isPurchased: false,
    isEquipped: false,
    minTier: 'garage',
    icon: '🦆',
    perkDescription: '-5% Error Rate — agents explain bugs to the duck',
    description:
      'A classic yellow rubber duck placed on every desk. Agents explain code to it and magically find bugs 5% faster.',
    effectLabel: 'Error Rate: -5%',
    effectKey: 'error_rate',
    effectValue: '-5',
  },
  {
    id: 'pet_office_plant',
    name: 'Monstera Office Plant',
    category: 'PET',
    priceCoins: 200,
    isPurchased: false,
    isEquipped: false,
    minTier: 'garage',
    icon: '🌿',
    perkDescription: '+8% Team Morale — green vibes reduce stress',
    description:
      'A large Monstera deliciosa. Studies confirm: plants make agents 8% less likely to burn out.',
    effectLabel: 'Morale Boost: +8%',
    effectKey: 'morale',
    effectValue: '8',
  },
  {
    id: 'pet_quantum_cat',
    name: 'Quantum Code Cat',
    category: 'PET',
    priceCoins: 1200,
    isPurchased: false,
    isEquipped: false,
    minTier: 'enterprise_campus',
    icon: '🐱',
    perkDescription: '+25% Speed & -15% Token Cost — both states simultaneously',
    description:
      "Schrödinger's cat, but it's definitely shipping your code. Exists in all states — coding, reviewing, and napping.",
    effectLabel: 'All Stats Boosted',
    effectKey: 'all_boost',
    effectValue: '25',
  },
  // ── DECOR ──────────────────────────────────────────────────────────────────
  {
    id: 'decor_arcade_01',
    name: 'Retro Arcade Cabinet',
    category: 'DECOR',
    priceCoins: 400,
    isPurchased: false,
    isEquipped: false,
    minTier: 'garage',
    icon: '🕹️',
    perkDescription: '-10% Token Cost — agents game-ify their workflow',
    description:
      'A glowing 80s arcade cabinet in the corner. Agents subconsciously optimize for high scores, spending 10% fewer tokens.',
    effectLabel: 'Token Discount: -10%',
    effectKey: 'token_cost',
    effectValue: '-10',
  },
  {
    id: 'decor_wall_graph',
    name: 'Productivity Wall Graph',
    category: 'DECOR',
    priceCoins: 180,
    isPurchased: false,
    isEquipped: false,
    minTier: 'garage',
    icon: '📈',
    perkDescription: '+5% Speed — visible metrics motivate the team',
    description:
      'A large wall-mounted graph showing PRs merged and issues closed. Seeing the numbers go up makes agents work 5% harder.',
    effectLabel: 'Speed Boost: +5%',
    effectKey: 'coding_speed',
    effectValue: '5',
  },
  {
    id: 'decor_bookshelf',
    name: 'Engineering Bookshelf',
    category: 'DECOR',
    priceCoins: 300,
    isPurchased: false,
    isEquipped: false,
    minTier: 'co_working_hub',
    icon: '📚',
    perkDescription: '-8% Error Rate — agents consult the classics',
    description:
      'SICP, DDIA, Clean Code, and 47 others. Agents browse during IDLE state, reducing bug rate by 8%.',
    effectLabel: 'Error Rate: -8%',
    effectKey: 'error_rate',
    effectValue: '-8',
  },
  {
    id: 'decor_neon_sign',
    name: 'Custom Neon Sign',
    category: 'DECOR',
    priceCoins: 550,
    isPurchased: false,
    isEquipped: false,
    minTier: 'tech_office',
    icon: '🌟',
    perkDescription: '+12% Morale — the office looks seriously cool',
    description:
      '"Ship It" in glowing magenta neon. Morale is directly correlated to how cool the office looks. +12%.',
    effectLabel: 'Morale Boost: +12%',
    effectKey: 'morale',
    effectValue: '12',
  },
];

// ─── Store Slice State ────────────────────────────────────────────────────────

export interface StoreSliceState {
  storeItemRegistry: StoreItem[];
}

// ─── Store Slice Actions ──────────────────────────────────────────────────────

export interface StoreSliceActions {
  fetchStoreItems: () => Promise<void>;
  purchaseStoreItem: (itemId: string) => Promise<void>;
  equipStoreItem: (itemId: string) => Promise<void>;
}

export type StoreSlice = StoreSliceState & StoreSliceActions;

// ─── Cross-slice dependency ───────────────────────────────────────────────────

type WithCoinBalance = { coinBalance: number };

// ─── Slice Creator ────────────────────────────────────────────────────────────

export const createStoreSlice: StateCreator<
  StoreSlice & WithCoinBalance,
  [],
  [],
  StoreSlice
> = (set, get) => ({
  // State
  storeItemRegistry: MOCK_STORE_ITEMS,

  // Actions
  fetchStoreItems: async () => {
    try {
      const res = await axios.get(`${API_BASE}/store/items`);
      const serverItems: StoreItem[] = Array.isArray(res.data)
        ? (res.data as StoreItem[])
        : ((res.data as { items?: StoreItem[] })?.items ?? []);

      if (serverItems.length > 0) {
        set((state) => ({
          storeItemRegistry: state.storeItemRegistry.map((local) => {
            const serverMatch = serverItems.find((s) => s.id === local.id);
            if (!serverMatch) return local;
            return {
              ...local,
              isPurchased: serverMatch.isPurchased ?? local.isPurchased,
              isEquipped: serverMatch.isEquipped ?? local.isEquipped,
              priceCoins: serverMatch.priceCoins ?? local.priceCoins,
            };
          }),
        }));
      }
      // Server returned nothing — keep local mock data as-is.
    } catch {
      // Network error — keep local mock data untouched.
    }
  },

  purchaseStoreItem: async (itemId) => {
    const { storeItemRegistry, coinBalance } = get();
    const item = storeItemRegistry.find((i) => i.id === itemId);
    if (!item || coinBalance < item.priceCoins) return;

    try {
      await axios.post(`${API_BASE}/store/purchase`, { item_id: itemId });
    } catch {
      // Offline fallback: apply local purchase below.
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
      // Offline fallback: apply local equip below.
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
});
