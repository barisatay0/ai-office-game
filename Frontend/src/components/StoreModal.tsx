import React, { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import {
  X, ShoppingBag, Coins, Sparkles, Building2,
  CheckCircle2, ArrowRight, Lock, Info, Zap, TrendingUp,
} from 'lucide-react';
import type { ItemCategory, OfficeTier, StoreItem } from '../types';
import { RecruitmentModal } from './RecruitmentModal';

// ─── Static Config ─────────────────────────────────────────────────────────────

export type StoreCategoryTab = ItemCategory | 'TEAM';

const CATEGORIES: { id: StoreCategoryTab; label: string; emoji: string }[] = [
  { id: 'DESK',   label: 'Desks',    emoji: '🪵' },
  { id: 'SKIN',   label: 'Skins',    emoji: '👤' },
  { id: 'GADGET', label: 'Gadgets',  emoji: '⚙️' },
  { id: 'PET',    label: 'Pets',     emoji: '🐾' },
  { id: 'DECOR',  label: 'Decor',    emoji: '🎨' },
  { id: 'TEAM',   label: 'Team',     emoji: '👥' },
];

const TIER_DATA: Record<OfficeTier, { label: string; costCoins: number; slots: number; perk: string }> = {
  garage:            { label: 'Garage Startup',    costCoins: 0,     slots: 5,  perk: 'Base workspace, 5 starter seats'                     },
  co_working_hub:    { label: 'Co-Working Hub',    costCoins: 1500,  slots: 8,  perk: '+15% Speed, Lounge Coffee Access · 8 Desk Slots'     },
  tech_office:       { label: 'Tech Office',       costCoins: 5000,  slots: 14, perk: '+25% Speed, -10% Token Cost · 14 Desk Slots'        },
  enterprise_campus: { label: 'Enterprise Campus', costCoins: 15000, slots: 25, perk: '-25% Token Cost, Auto-Healing CI/CD · 25 Desk Slots' },
};

const TIERS: OfficeTier[] = ['garage', 'co_working_hub', 'tech_office', 'enterprise_campus'];

// ─── Effect Badge ─────────────────────────────────────────────────────────────

function EffectBadge({ item }: { item: StoreItem }) {
  if (!item.effectLabel) return null;
  return (
    <div className="flex items-center space-x-1.5 text-xs font-bold text-cyan-300 bg-cyan-950/50 border border-cyan-600/40 px-2.5 py-1.5 rounded-lg">
      <Zap className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
      <span>{item.effectLabel}</span>
    </div>
  );
}

// ─── Detail Panel ──────────────────────────────────────────────────────────────

function ItemDetailPanel({
  item,
  coinBalance,
  currentTierIdx,
  onPurchase,
  onEquip,
  onClose,
}: {
  item: StoreItem;
  coinBalance: number;
  currentTierIdx: number;
  onPurchase: (id: string) => void;
  onEquip: (id: string) => void;
  onClose: () => void;
}) {
  const requiredTierIdx = TIERS.indexOf(item.minTier || 'garage');
  const isLocked  = requiredTierIdx > currentTierIdx;
  const canAfford = coinBalance >= item.priceCoins;

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <span className="text-[10px] text-[#F5E8C7]/60 uppercase font-bold tracking-widest">Item Details</span>
        <button aria-label="Close" onClick={onClose} className="p-1 text-[#F5E8C7]/50 hover:text-[#FFF8E7] transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Icon + Name */}
      <div className="flex items-center space-x-4 mb-5">
        <div className="w-16 h-16 rounded-2xl bg-[#3D251E] border-2 border-[#5C3A21] flex items-center justify-center text-4xl shrink-0 shadow-inner">
          {item.icon || '📦'}
        </div>
        <div>
          <h3 className="text-base font-black text-[#FFF8E7] leading-tight">{item.name}</h3>
          <div className="flex items-center space-x-2 mt-1 flex-wrap gap-1">
            <span className="text-[10px] uppercase font-bold text-amber-300/70 bg-[#3D251E] px-2 py-0.5 rounded-md">
              {item.category}
            </span>
            {item.minTier && item.minTier !== 'garage' && (
              <span className="text-[10px] uppercase font-bold text-cyan-300/70 bg-[#1A0E0A] px-2 py-0.5 rounded-md">
                {TIER_DATA[item.minTier].label}+
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Description */}
      <p className="text-xs text-[#F5E8C7]/80 leading-relaxed bg-[#1A0E0A] border border-[#5C3A21] rounded-xl p-3 mb-4">
        {item.description || item.perkDescription}
      </p>

      {/* Perk */}
      <div className="flex items-start space-x-2 bg-emerald-950/50 border border-emerald-600/40 rounded-xl p-3 mb-3">
        <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        <div>
          <div className="text-[10px] uppercase font-bold text-emerald-400/70 mb-0.5">Passive Perk</div>
          <span className="text-xs font-bold text-emerald-300">{item.perkDescription}</span>
        </div>
      </div>

      {/* Visual Effect */}
      {item.effectLabel && (
        <div className="flex items-start space-x-2 bg-cyan-950/40 border border-cyan-600/30 rounded-xl p-3 mb-4">
          <Zap className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <div className="text-[10px] uppercase font-bold text-cyan-400/70 mb-1">Visual Effect</div>
            <span className="text-xs font-bold text-cyan-300">{item.effectLabel}</span>
            {item.effectKey === 'desk_color' && item.effectValue && (
              <div className="mt-2 w-full h-5 rounded-lg border border-[#5C3A21]"
                style={{ backgroundColor: item.effectValue }} />
            )}
            {item.effectKey === 'agent_aura' && item.effectValue && (
              <div className="mt-2 flex items-center space-x-2">
                <div className="w-7 h-7 rounded-full border-2 border-white/20"
                  style={{ backgroundColor: item.effectValue, boxShadow: `0 0 12px ${item.effectValue}` }} />
                <span className="text-[10px] text-[#F5E8C7]/60">Agent glow colour</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Action area */}
      <div className="mt-auto space-y-3">
        {isLocked ? (
          <div className="p-3 rounded-xl bg-[#1A0E0A] border border-amber-600/40 flex items-center space-x-3">
            <Lock className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <div className="text-xs font-black text-amber-300">Tier Locked</div>
              <div className="text-[11px] text-[#F5E8C7]/60">Requires {TIER_DATA[item.minTier!].label}</div>
            </div>
          </div>
        ) : item.isPurchased ? (
          item.isEquipped ? (
            <div className="flex items-center justify-center space-x-2 p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/50">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              <span className="text-sm font-black text-emerald-300">Currently Equipped</span>
            </div>
          ) : (
            <button
              onClick={() => onEquip(item.id)}
              className="w-full btn-game py-3 text-sm font-black flex items-center justify-center space-x-2"
            >
              <TrendingUp className="w-4 h-4" />
              <span>Equip Item</span>
            </button>
          )
        ) : (
          <>
            <div className="flex items-center justify-between px-1">
              <span className="text-xs text-[#F5E8C7]/60">Your balance</span>
              <span className="text-xs font-bold text-amber-300">{coinBalance.toLocaleString()} Gold</span>
            </div>
            {!canAfford && (
              <p className="text-[11px] text-rose-400 font-bold text-center">
                Need {(item.priceCoins - coinBalance).toLocaleString()} more Gold
              </p>
            )}
            <button
              onClick={() => { if (canAfford) onPurchase(item.id); }}
              disabled={!canAfford}
              className={`w-full py-3 text-sm font-black flex items-center justify-center space-x-2 rounded-xl transition-all ${
                canAfford
                  ? 'btn-game-amber'
                  : 'bg-[#2C1A14] text-[#F5E8C7]/30 border-2 border-[#5C3A21] cursor-not-allowed'
              }`}
            >
              <Coins className="w-4 h-4" />
              <span>Buy for {item.priceCoins === 0 ? 'FREE' : `${item.priceCoins.toLocaleString()} Gold`}</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Item Card ─────────────────────────────────────────────────────────────────

function ItemCard({
  item,
  coinBalance,
  currentTierIdx,
  isSelected,
  onSelect,
}: {
  item: StoreItem;
  coinBalance: number;
  currentTierIdx: number;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const requiredTierIdx = TIERS.indexOf(item.minTier || 'garage');
  const isLocked  = requiredTierIdx > currentTierIdx;
  const canAfford = coinBalance >= item.priceCoins;

  return (
    <button
      onClick={onSelect}
      className={`relative w-full text-left bg-[#2C1A14] border-2 rounded-2xl p-4 flex flex-col gap-2.5 transition-all shadow-lg overflow-hidden group ${
        isSelected ? 'border-amber-400 shadow-amber-400/20 shadow-lg' : 'border-[#5C3A21] hover:border-amber-500/60'
      } ${isLocked ? 'opacity-60' : ''}`}
    >
      {/* Equipped badge */}
      {item.isEquipped && (
        <div className="absolute top-2 right-2 flex items-center space-x-1 bg-emerald-700/90 text-emerald-200 text-[10px] font-black px-1.5 py-0.5 rounded-full">
          <CheckCircle2 className="w-2.5 h-2.5" /><span>ON</span>
        </div>
      )}
      {isLocked && !item.isEquipped && (
        <div className="absolute top-2 right-2 bg-[#1A0E0A]/90 text-amber-400 p-1 rounded-lg">
          <Lock className="w-3.5 h-3.5" />
        </div>
      )}

      {/* Row: icon + name + price */}
      <div className="flex items-center space-x-3">
        <span className="text-2xl leading-none">{item.icon || '📦'}</span>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-black text-[#FFF8E7] truncate">{item.name}</div>
          <div className={`text-xs font-bold flex items-center space-x-1 mt-0.5 ${
            item.isPurchased ? 'text-emerald-400' : canAfford ? 'text-amber-300' : 'text-rose-400'
          }`}>
            {item.isPurchased ? (
              <span>✓ Owned</span>
            ) : item.priceCoins === 0 ? (
              <span>FREE</span>
            ) : (
              <><Coins className="w-3 h-3" /><span>{item.priceCoins.toLocaleString()}</span></>
            )}
          </div>
        </div>
        <Info className="w-4 h-4 text-[#F5E8C7]/20 group-hover:text-amber-300 transition-colors shrink-0" />
      </div>

      {/* Perk chip */}
      <div className="flex items-center space-x-1.5 text-[11px] text-emerald-300 font-bold bg-emerald-950/40 border border-emerald-700/30 rounded-lg px-2 py-1.5">
        <Sparkles className="w-3 h-3 text-emerald-400 shrink-0" />
        <span className="truncate">{item.perkDescription}</span>
      </div>

      {/* Effect chip */}
      {item.effectLabel && <EffectBadge item={item} />}

      {isLocked && (
        <div className="text-[10px] text-amber-400 font-bold">
          🔒 Requires {TIER_DATA[item.minTier!].label}
        </div>
      )}
    </button>
  );
}

// ─── Main Modal ────────────────────────────────────────────────────────────────

export const StoreModal: React.FC = () => {
  const isOpen            = useAppStore((s) => s.isStoreOpen);
  const closeModal        = useAppStore((s) => s.closeStoreModal);
  const storeItems        = useAppStore((s) => s.storeItemRegistry);
  const employees         = useAppStore((s) => s.employees);
  const fireEmployee      = useAppStore((s) => s.fireEmployee);
  const coinBalance       = useAppStore((s) => s.coinBalance);
  const currentTier       = useAppStore((s) => s.officeTier);
  const purchaseItem      = useAppStore((s) => s.purchaseStoreItem);
  const equipItem         = useAppStore((s) => s.equipStoreItem);
  const upgradeOfficeTier = useAppStore((s) => s.upgradeOfficeTier);
  const addToast          = useAppStore((s) => s.addToast);

  const [activeCategory, setActiveCategory] = useState<StoreCategoryTab>('DESK');
  const [selectedId, setSelectedId]         = useState<string | null>(null);
  const [showRecruitment, setShowRecruitment] = useState(false);

  if (!isOpen) return null;

  const currentTierIdx = TIERS.indexOf(currentTier);
  const nextTierKey    = currentTierIdx < TIERS.length - 1 ? TIERS[currentTierIdx + 1] : null;
  const nextTierInfo   = nextTierKey ? TIER_DATA[nextTierKey] : null;
  const filteredItems  = storeItems.filter((i) => i.category === activeCategory);
  const ownedInCat     = storeItems.filter((i) => i.category === activeCategory && i.isPurchased).length;
  const selectedItem   = storeItems.find((i) => i.id === selectedId) ?? null;

  const handlePurchase = async (id: string) => {
    const item = storeItems.find((i) => i.id === id);
    await purchaseItem(id);
    if (item) addToast(`🛒 Bought "${item.name}"! Equip it to activate the effect.`, 'coin');
  };

  const handleEquip = async (id: string) => {
    const item = storeItems.find((i) => i.id === id);
    await equipItem(id);
    if (item) addToast(`✅ "${item.name}" equipped — effect is now active!`, 'info');
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A0E0A]/85 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-6xl h-[90vh] game-panel-wood p-0 flex flex-col overflow-hidden shadow-2xl text-[#FFF8E7]">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b-2 border-[#5C3A21] bg-[#2C1A14]/90 shrink-0">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-[#5C3A21] border-2 border-[#8B5E3C] rounded-xl text-amber-300">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-amber-300 tracking-wide">Office Store</h2>
              <p className="text-xs text-[#F5E8C7]/60">Buy &amp; equip items — effects apply instantly to the office</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2 bg-[#2C1A14] border-2 border-amber-500/40 px-3 py-2 rounded-xl">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="text-xs text-amber-300/70 font-bold">Gold</span>
              <span className="text-base font-black text-amber-200 font-mono">{coinBalance.toLocaleString()}</span>
            </div>
            <button aria-label="Close" onClick={closeModal}
              className="p-2 bg-[#2C1A14] hover:bg-rose-950/60 text-[#F5E8C7]/70 hover:text-rose-300 rounded-xl transition-colors border-2 border-[#5C3A21]">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 flex overflow-hidden min-h-0">

          {/* Left: Categories + Items */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

            {/* Category tabs */}
            <div className="flex items-center space-x-1.5 px-5 pt-4 pb-3 border-b border-[#5C3A21]/50 shrink-0 overflow-x-auto">
              {CATEGORIES.map((cat) => {
                const owned = storeItems.filter((i) => i.category === cat.id && i.isPurchased).length;
                return (
                  <button key={cat.id}
                    onClick={() => { setActiveCategory(cat.id); setSelectedId(null); }}
                    className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                      activeCategory === cat.id
                        ? 'btn-game-amber'
                        : 'bg-[#2C1A14] hover:bg-[#5C3A21] text-[#F5E8C7]/70 border-2 border-[#5C3A21]'
                    }`}
                  >
                    <span>{cat.emoji}</span>
                    <span>{cat.label}</span>
                    {owned > 0 && (
                      <span className="bg-emerald-700 text-emerald-200 text-[9px] font-black px-1.5 py-0.5 rounded-full">{owned}</span>
                    )}
                  </button>
                );
              })}
              <span className="ml-auto text-[11px] text-[#F5E8C7]/40 font-bold shrink-0">
                {ownedInCat}/{filteredItems.length} owned
              </span>
            </div>


            {/* Item grid / Team view */}
            <div className="flex-1 overflow-y-auto p-5">
              {activeCategory === 'TEAM' ? (
                <div className="space-y-4">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-sm font-black text-amber-300">Active Roster ({Object.keys(employees).length})</h3>
                    <button onClick={() => setShowRecruitment(true)} className="px-4 py-2 btn-game-amber text-xs font-black rounded-lg">
                      Recruit New Talent
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {Object.values(employees).map(emp => (
                      <div key={emp.id} className="bg-[#2C1A14] border-2 border-[#5C3A21] rounded-2xl p-4 flex flex-col justify-between">
                        <div>
                          <div className="flex justify-between items-start mb-2">
                            <span className="text-3xl">{emp.emoji}</span>
                            <span className="text-[10px] bg-[#3D251E] text-amber-300 px-2 py-0.5 rounded font-bold uppercase">{emp.role.replace('_', ' ')}</span>
                          </div>
                          <div className="font-black text-[#FFF8E7] text-sm">{emp.displayName}</div>
                          <div className="text-[10px] text-[#F5E8C7]/60 mt-1 uppercase">{emp.personality} • {emp.motivation}</div>
                          <div className="text-xs text-emerald-400 mt-2 font-bold">Salary: 🪙 {emp.salary}</div>
                        </div>
                        <button onClick={() => { if (window.confirm(`Are you sure you want to let go of ${emp.displayName}?`)) fireEmployee(emp.id); }} className="mt-4 px-3 py-1.5 bg-rose-950/40 hover:bg-rose-900 border border-rose-900 rounded text-rose-300 text-xs font-bold transition-colors">
                          Let Go
                        </button>
                      </div>
                    ))}
                  </div>
                  {showRecruitment && <RecruitmentModal onClose={() => setShowRecruitment(false)} />}
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 text-[#F5E8C7]/40 space-y-2">
                  <span className="text-4xl">📭</span>
                  <p className="text-sm font-bold">No items in this category</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredItems.map((item) => (
                    <ItemCard
                      key={item.id}
                      item={item}
                      coinBalance={coinBalance}
                      currentTierIdx={currentTierIdx}
                      isSelected={selectedId === item.id}
                      onSelect={() => setSelectedId(item.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Detail panel or Tier panel */}
          <div className="w-80 shrink-0 bg-[#2C1A14]/90 border-l-2 border-[#5C3A21] flex flex-col overflow-y-auto">
            <div className="flex-1 p-5">
              {selectedItem ? (
                <ItemDetailPanel
                  item={selectedItem}
                  coinBalance={coinBalance}
                  currentTierIdx={currentTierIdx}
                  onPurchase={handlePurchase}
                  onEquip={handleEquip}
                  onClose={() => setSelectedId(null)}
                />
              ) : (
                /* Tier upgrade default panel */
                <div className="flex flex-col h-full justify-between">
                  <div className="space-y-4">
                    <div className="flex items-center space-x-2 text-amber-400">
                      <Building2 className="w-5 h-5" />
                      <h3 className="font-extrabold text-sm text-[#FFF8E7]">Office Tier</h3>
                    </div>

                    {/* Tier track */}
                    <div className="space-y-2">
                      {TIERS.map((tier, idx) => {
                        const info      = TIER_DATA[tier];
                        const isCurrent = tier === currentTier;
                        const isPast    = idx < currentTierIdx;
                        const isFuture  = idx > currentTierIdx;
                        return (
                          <div key={tier} className={`p-3 rounded-xl border-2 transition-all ${
                            isCurrent ? 'bg-[#5C3A21] border-amber-400'
                            : isPast  ? 'bg-[#2C1A14]/60 border-emerald-700/50 text-[#F5E8C7]/60'
                            :           'bg-[#1A0E0A] border-[#3D251E] text-[#F5E8C7]/35'
                          }`}>
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-black">{info.label}</span>
                              {isPast && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                              {isCurrent && <span className="text-[10px] font-black text-amber-300 bg-amber-900/50 px-1.5 py-0.5 rounded">NOW</span>}
                              {isFuture && (
                                <span className="text-[10px] font-mono text-[#F5E8C7]/40 flex items-center space-x-0.5">
                                  <Coins className="w-3 h-3" /><span>{info.costCoins.toLocaleString()}</span>
                                </span>
                              )}
                            </div>
                            {isCurrent && <p className="text-[11px] text-[#F5E8C7]/70 mt-1">{info.perk}</p>}
                          </div>
                        );
                      })}
                    </div>

                    {nextTierInfo && nextTierKey && (
                      <div className="p-4 bg-[#3D251E] border-2 border-amber-500/40 rounded-2xl space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-amber-300">Next Upgrade</span>
                          <span className={`text-sm font-black flex items-center space-x-1 ${coinBalance >= nextTierInfo.costCoins ? 'text-amber-300' : 'text-rose-400'}`}>
                            <Coins className="w-4 h-4" />
                            <span>{nextTierInfo.costCoins.toLocaleString()}</span>
                          </span>
                        </div>
                        <h4 className="text-sm font-black text-[#FFF8E7]">{nextTierInfo.label}</h4>
                        <p className="text-xs text-[#F5E8C7]/80 leading-relaxed">{nextTierInfo.perk}</p>
                        <button
                          onClick={upgradeOfficeTier}
                          disabled={coinBalance < nextTierInfo.costCoins}
                          className={`w-full py-2.5 text-xs flex items-center justify-center space-x-2 font-black rounded-xl transition-all ${
                            coinBalance >= nextTierInfo.costCoins
                              ? 'btn-game-amber'
                              : 'bg-[#2C1A14] text-[#F5E8C7]/40 border-2 border-[#5C3A21] cursor-not-allowed'
                          }`}
                        >
                          <span>Upgrade Office</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                        {coinBalance < nextTierInfo.costCoins && (
                          <p className="text-[10px] text-rose-400 text-center font-bold">
                            Need {(nextTierInfo.costCoins - coinBalance).toLocaleString()} more Gold
                          </p>
                        )}
                      </div>
                    )}

                    {!nextTierKey && (
                      <div className="p-4 bg-emerald-950/80 border-2 border-emerald-500/60 rounded-2xl text-center text-xs font-black text-emerald-300">
                        🏆 MAX TIER REACHED
                      </div>
                    )}
                  </div>

                  <p className="text-[11px] text-[#F5E8C7]/35 text-center leading-relaxed mt-6">
                    Click any item card to see its full description, perks, and visual effect preview.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
