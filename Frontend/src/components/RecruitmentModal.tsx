import React, { useState, useEffect } from 'react';
import { X, Briefcase, Star, Zap } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { generateCandidatePool } from '../utils/recruitment';
import type { EmployeeProfile } from '../types/agents';

const TIER_HEADCOUNTS: Record<string, number> = {
  'garage': 5,
  'co_working_hub': 8,
  'tech_office': 14,
  'enterprise_campus': 25,
};

interface RecruitmentModalProps {
  onClose: () => void;
}

export const RecruitmentModal: React.FC<RecruitmentModalProps> = ({ onClose }) => {
  const [candidates, setCandidates] = useState<EmployeeProfile[]>([]);
  const { officeTier, coinBalance, employees, hireEmployee, addToast } = useAppStore();
  const currentHeadcount = Object.keys(employees).length;
  const maxHeadcount = TIER_HEADCOUNTS[officeTier] || 5;

  useEffect(() => {
    // Generate initial candidates
    setCandidates(generateCandidatePool(6, Date.now()));
  }, []);

  const handleHire = (candidate: EmployeeProfile) => {
    if (currentHeadcount >= maxHeadcount) {
      addToast(`Headcount limit reached for ${officeTier} tier!`, 'info');
      return;
    }
    
    if (coinBalance < candidate.salary) {
      addToast('Not enough coins to cover the signing fee!', 'info');
      return;
    }

    useAppStore.setState(s => ({ coinBalance: s.coinBalance - candidate.salary }));
    hireEmployee(candidate);
    addToast(`Hired ${candidate.displayName}!`, 'coin');
    
    // Remove candidate and fetch a new one
    setCandidates(prev => {
      const remaining = prev.filter(c => c.id !== candidate.id);
      return [...remaining, generateCandidatePool(1, Date.now())[0]];
    });
  };

  const handleReject = (candidate: EmployeeProfile) => {
    setCandidates(prev => {
      const remaining = prev.filter(c => c.id !== candidate.id);
      return [...remaining, generateCandidatePool(1, Date.now())[0]];
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A0E0A]/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl h-[80vh] game-panel-wood p-0 flex flex-col overflow-hidden shadow-2xl text-[#FFF8E7]">
        <div className="flex items-center justify-between px-6 py-4 border-b-2 border-[#5C3A21] bg-[#2C1A14]/90">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-[#5C3A21] border-2 border-[#8B5E3C] rounded-xl text-amber-300">
              <Briefcase className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-amber-300 tracking-wide">Recruitment Agency</h2>
              <p className="text-xs text-[#F5E8C7]/70">Hire top talent to expand your AI agency</p>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <div className="bg-[#2C1A14] border-2 border-[#5C3A21] rounded-xl px-3 py-1.5 flex flex-col">
              <span className="text-[10px] text-[#F5E8C7]/70 uppercase font-black">Headcount</span>
              <span className="text-sm font-bold text-amber-300">{currentHeadcount} / {maxHeadcount === 999 ? '∞' : maxHeadcount}</span>
            </div>
            <div className="bg-[#2C1A14] border-2 border-[#5C3A21] rounded-xl px-3 py-1.5 flex flex-col">
              <span className="text-[10px] text-[#F5E8C7]/70 uppercase font-black">Treasury</span>
              <span className="text-sm font-bold text-amber-300">🪙 {coinBalance}</span>
            </div>
            <button
              onClick={onClose}
              className="p-2 bg-[#2C1A14] hover:bg-rose-950/60 text-[#F5E8C7]/70 hover:text-rose-300 rounded-xl transition-colors border-2 border-[#5C3A21]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 p-6 overflow-y-auto bg-[#2C1A14]/40 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {candidates.map(candidate => (
            <div key={candidate.id} className="game-panel-parchment p-4 flex flex-col justify-between text-[#2C1A14]">
              <div>
                <div className="flex justify-between items-start mb-2">
                  <div className="text-4xl">{candidate.emoji}</div>
                  <div className="bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                    {candidate.role.replace('_', ' ')}
                  </div>
                </div>
                <h3 className="text-lg font-black text-[#3D251E] mb-1">{candidate.displayName}</h3>
                <div className="flex flex-wrap gap-1 mb-4">
                  <span className="bg-[#2C1A14] text-[#F5E8C7] text-[10px] px-2 py-0.5 rounded uppercase">{candidate.personality}</span>
                  <span className="bg-[#5C3A21] text-[#F5E8C7] text-[10px] px-2 py-0.5 rounded uppercase">{candidate.motivation}</span>
                </div>
                
                <div className="space-y-2 mb-4">
                  <div className="flex items-center text-xs font-bold text-[#5C3A21]">
                    <Star className="w-3.5 h-3.5 mr-1" /> Primary: {candidate.skills.primary}
                  </div>
                  <div className="flex items-center text-xs font-bold text-[#5C3A21]">
                    <Zap className="w-3.5 h-3.5 mr-1 text-rose-600" /> Energy: {candidate.energyLevel}/100
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t-2 border-[#8B5E3C]/30 flex flex-col space-y-2">
                <div className="flex justify-between text-xs font-black text-[#3D251E]">
                  <span>Signing Fee</span>
                  <span>🪙 {candidate.salary}</span>
                </div>
                <div className="flex space-x-2">
                  <button
                    onClick={() => handleReject(candidate)}
                    className="flex-1 py-1.5 bg-[#2C1A14] hover:bg-[#3D251E] text-[#F5E8C7] text-xs font-bold rounded-lg border-2 border-[#5C3A21] transition-colors"
                  >
                    Reject
                  </button>
                  <button
                    onClick={() => handleHire(candidate)}
                    className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg border-2 border-emerald-800 transition-colors shadow-md shadow-emerald-900/50"
                  >
                    Hire
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
