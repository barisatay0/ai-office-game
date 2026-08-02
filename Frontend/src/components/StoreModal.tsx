import React, { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { X, ShoppingBag, Coins, Sparkles, Building2, CheckCircle2, ArrowRight } from 'lucide-react';
import type { ItemCategory, OfficeTier } from '../types/telemetry';

const CATEGORIES: { id: ItemCategory; label: string }[] = [
  { id: 'DESK', label: 'Desks' },
  { id: 'SKIN', label: 'Skins' },
  { id: 'GADGET', label: 'Gadgets' },
  { id: 'PET', label: 'Pets' },
  { id: 'DECOR', label: 'Decor' },
];

const TIER_UPGRADE_DATA: Record<OfficeTier, { label: string; costCoins: number; slots: number; perk: string }> = {
  garage: { label: 'Garage Startup', costCoins: 0, slots: 1, perk: 'Basic Workspace' },
  co_working_hub: { label: 'Co-Working Hub', costCoins: 500, slots: 3, perk: '+10% Team Productivity & 3 Desk Slots' },
  tech_office: { label: 'Tech Office', costCoins: 2500, slots: 5, perk: '+25% Coding Speed & 5 Desk Slots' },
  enterprise_campus: { label: 'Enterprise Campus', costCoins: 10000, slots: 8, perk: '-30% Token Consumption & 8 Desk Slots' },
};

export const StoreModal: React.FC = () => {
  const isOpen = useAppStore((state) => state.isStoreOpen);
  const closeModal = useAppStore((state) => state.closeStoreModal);
  const storeItems = useAppStore((state) => state.storeItemRegistry);
  const coinBalance = useAppStore((state) => state.coinBalance);
  const currentTier = useAppStore((state) => state.officeTier);
  const purchaseItem = useAppStore((state) => state.purchaseStoreItem);
  const equipItem = useAppStore((state) => state.equipStoreItem);
  const upgradeOfficeTier = useAppStore((state) => state.upgradeOfficeTier);

  const [activeCategory, setActiveCategory] = useState<ItemCategory>('DESK');

  if (!isOpen) return null;

  const filteredItems = storeItems.filter((i) => i.category === activeCategory);

  const tiers: OfficeTier[] = ['garage', 'co_working_hub', 'tech_office', 'enterprise_campus'];
  const currentTierIdx = tiers.indexOf(currentTier);
  const nextTierKey = currentTierIdx < tiers.length - 1 ? tiers[currentTierIdx + 1] : null;
  const nextTierInfo = nextTierKey ? TIER_UPGRADE_DATA[nextTierKey] : null;

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-5xl h-[85vh] bg-slate-900/90 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/50">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-400">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-100 tracking-tight">Cosmetics & Office Upgrades</h2>
              <p className="text-xs text-slate-400">Purchase perks, skins, gadgets, and expand your office tier</p>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2 bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 rounded-xl">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="text-xs text-amber-300 uppercase font-semibold">Balance:</span>
              <span className="text-sm font-bold text-amber-200 font-mono">{coinBalance} Coins</span>
            </div>

            <button
              onClick={closeModal}
              className="p-2 bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 rounded-xl transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Content */}
        <div className="flex-1 flex overflow-hidden">
          {/* Main Store View */}
          <div className="flex-1 flex flex-col p-6 overflow-y-auto">
            {/* Category Tabs */}
            <div className="flex space-x-2 border-b border-slate-800 pb-3 mb-6">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    activeCategory === cat.id
                      ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20'
                      : 'bg-slate-800/60 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-700/50'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Items Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 flex flex-col justify-between hover:border-amber-500/40 transition-all shadow-lg"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between">
                      <h4 className="text-sm font-bold text-slate-100">{item.name}</h4>
                      <span className="text-xs font-mono font-bold text-amber-400 flex items-center space-x-1">
                        <Coins className="w-3 h-3 inline mr-0.5" />
                        {item.priceCoins}
                      </span>
                    </div>

                    <div className="flex items-center space-x-1.5 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 p-2 rounded-lg">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>{item.perkDescription}</span>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-700/50 flex items-center justify-between">
                    {item.isPurchased ? (
                      item.isEquipped ? (
                        <div className="flex items-center space-x-1 text-xs text-emerald-400 font-bold">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Equipped</span>
                        </div>
                      ) : (
                        <button
                          onClick={() => equipItem(item.id)}
                          className="w-full py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-bold rounded-lg transition-colors"
                        >
                          Equip
                        </button>
                      )
                    ) : (
                      <button
                        onClick={() => purchaseItem(item.id)}
                        disabled={coinBalance < item.priceCoins}
                        className={`w-full py-1.5 text-xs font-bold rounded-lg transition-colors flex items-center justify-center space-x-1 ${
                          coinBalance >= item.priceCoins
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md'
                            : 'bg-slate-800 text-slate-600 cursor-not-allowed border border-slate-700'
                        }`}
                      >
                        <Coins className="w-3.5 h-3.5" />
                        <span>Buy Item</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Sidebar: Office Tier Upgrade */}
          <div className="w-80 bg-slate-900/90 border-l border-slate-800 p-6 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center space-x-2 text-indigo-400">
                <Building2 className="w-5 h-5" />
                <h3 className="font-bold text-sm text-slate-100">Office Tier Expansion</h3>
              </div>

              <div className="p-3 bg-slate-800/80 border border-slate-700 rounded-xl space-y-1">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Current Tier</span>
                <div className="text-sm font-bold text-indigo-300">
                  {TIER_UPGRADE_DATA[currentTier].label}
                </div>
                <div className="text-xs text-slate-400">
                  Desks: {TIER_UPGRADE_DATA[currentTier].slots} | {TIER_UPGRADE_DATA[currentTier].perk}
                </div>
              </div>

              {nextTierInfo ? (
                <div className="p-4 bg-indigo-500/10 border border-indigo-500/30 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-300">Next Upgrade</span>
                    <span className="text-xs font-bold text-amber-400 flex items-center">
                      <Coins className="w-3 h-3 mr-1" />
                      {nextTierInfo.costCoins}
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-slate-100">{nextTierInfo.label}</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">{nextTierInfo.perk}</p>

                  <button
                    onClick={upgradeOfficeTier}
                    disabled={coinBalance < nextTierInfo.costCoins}
                    className={`w-full py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center space-x-2 ${
                      coinBalance >= nextTierInfo.costCoins
                        ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30'
                        : 'bg-slate-800 text-slate-600 cursor-not-allowed border border-slate-700'
                    }`}
                  >
                    <span>Upgrade Office</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-center text-xs font-bold text-emerald-400">
                  MAX TIER REACHED (Enterprise Campus)
                </div>
              )}
            </div>

            <div className="text-[11px] text-slate-500 text-center leading-normal">
              Upgrading tiers expands your isometric desk capacity and unlocks high-performance productivity multipliers.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
