import type { OfficeTier } from './user';

// ─── Store Item ───────────────────────────────────────────────────────────────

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

// ─── Tier Upgrade ─────────────────────────────────────────────────────────────

export interface TierUpgradeInfo {
  tier: OfficeTier;
  label: string;
  costCoins: number;
  deskSlots: number;
  perk: string;
}
