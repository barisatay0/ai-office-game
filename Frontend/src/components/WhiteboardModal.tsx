import React, { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { X, GitBranch, AlertCircle, Kanban, RefreshCw } from 'lucide-react';
import type { AgentId, IssuePriority, IssueStatus } from '../types/telemetry';

const AGENT_LIST: { id: AgentId; name: string; initials: string }[] = [
  { id: 'team_lead', name: 'Team Lead', initials: 'TL' },
  { id: 'frontend_dev', name: 'Frontend Dev', initials: 'FE' },
  { id: 'backend_dev', name: 'Backend Dev', initials: 'BE' },
  { id: 'devops_dev', name: 'DevOps Dev', initials: 'DO' },
  { id: 'code_reviewer', name: 'Code Reviewer', initials: 'CR' },
];

export const WhiteboardModal: React.FC = () => {
  const isOpen = useAppStore((state) => state.isWhiteboardOpen);
  const closeModal = useAppStore((state) => state.closeWhiteboardModal);
  const repos = useAppStore((state) => state.repos);
  const issues = useAppStore((state) => state.issues);
  const assignIssue = useAppStore((state) => state.assignIssue);
  const fetchWorkspaceData = useAppStore((state) => state.fetchWorkspaceData);

  const [selectedRepo, setSelectedRepo] = useState<string>('ALL');
  const [isRefreshing, setIsRefreshing] = useState(false);

  if (!isOpen) return null;

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchWorkspaceData();
    setIsRefreshing(false);
  };

  const filteredIssues = selectedRepo === 'ALL' 
    ? issues 
    : issues.filter((i) => i.repo === selectedRepo);

  const getPriorityBadge = (priority: IssuePriority) => {
    switch (priority) {
      case 'URGENT':
        return <span className="bg-rose-600 text-white border border-rose-800 text-[10px] px-2 py-0.5 rounded font-black">URGENT</span>;
      case 'HIGH':
        return <span className="bg-amber-500 text-slate-950 border border-amber-700 text-[10px] px-2 py-0.5 rounded font-black">HIGH</span>;
      case 'MEDIUM':
        return <span className="bg-sky-600 text-white border border-sky-800 text-[10px] px-2 py-0.5 rounded font-bold">MEDIUM</span>;
      case 'LOW':
        return <span className="bg-[#5C3A21] text-[#F5E8C7] border border-[#2A1810] text-[10px] px-2 py-0.5 rounded font-medium">LOW</span>;
    }
  };

  const columns: { status: IssueStatus; title: string; color: string }[] = [
    { status: 'TODO', title: 'To-Do', color: 'border-[#5C3A21] text-amber-200' },
    { status: 'IN_PROGRESS', title: 'In Progress', color: 'border-sky-500/60 text-sky-300' },
    { status: 'REVIEW', title: 'Review', color: 'border-amber-500/60 text-amber-300' },
    { status: 'DONE', title: 'Done', color: 'border-emerald-500/60 text-emerald-300' },
  ];

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A0E0A]/85 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-6xl h-[85vh] game-panel-wood p-0 flex flex-col overflow-hidden shadow-2xl text-[#FFF8E7]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b-2 border-[#5C3A21] bg-[#2C1A14]/90">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-[#5C3A21] border-2 border-[#8B5E3C] rounded-xl text-amber-300">
              <Kanban className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-amber-300 tracking-wide">Interactive Whiteboard & Kanban</h2>
              <p className="text-xs text-[#F5E8C7]/70">Assign tasks to AI agents using tactile avatar chips</p>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            {/* Repo Filter Selector */}
            <div className="flex items-center space-x-2 bg-[#2C1A14] border-2 border-[#5C3A21] rounded-xl px-3 py-1.5">
              <GitBranch className="w-4 h-4 text-amber-400" />
              <select
                value={selectedRepo}
                onChange={(e) => setSelectedRepo(e.target.value)}
                className="bg-transparent text-xs font-bold text-[#FFF8E7] focus:outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-[#2C1A14] text-[#FFF8E7]">All Repositories ({repos.length})</option>
                {repos.map((r) => (
                  <option key={r.id} value={r.name} className="bg-[#2C1A14] text-[#FFF8E7]">
                    {r.name} ({r.branch})
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={handleRefresh}
              className="p-2 bg-[#2C1A14] hover:bg-[#5C3A21] text-amber-300 rounded-xl transition-colors border-2 border-[#5C3A21]"
              title="Refresh issues"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>

            <button
              onClick={closeModal}
              className="p-2 bg-[#2C1A14] hover:bg-rose-950/60 text-[#F5E8C7]/70 hover:text-rose-300 rounded-xl transition-colors border-2 border-[#5C3A21]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Kanban Board Grid */}
        <div className="flex-1 p-5 grid grid-cols-1 md:grid-cols-4 gap-4 overflow-y-auto bg-[#2C1A14]/40">
          {columns.map((col) => {
            const colIssues = filteredIssues.filter((i) => i.status === col.status);

            return (
              <div
                key={col.status}
                className="flex flex-col bg-[#2C1A14]/90 border-2 border-[#5C3A21] rounded-2xl p-3 h-full"
              >
                {/* Column Header */}
                <div className={`flex items-center justify-between pb-3 border-b-2 border-[#5C3A21] mb-3 ${col.color}`}>
                  <span className="font-extrabold text-xs uppercase tracking-wider">{col.title}</span>
                  <span className="bg-[#5C3A21] text-amber-200 text-xs px-2.5 py-0.5 rounded-full font-mono font-black border border-[#8B5E3C]">
                    {colIssues.length}
                  </span>
                </div>

                {/* Cards List */}
                <div className="flex-1 space-y-3 overflow-y-auto pr-1">
                  {colIssues.length === 0 ? (
                    <div className="h-32 flex items-center justify-center text-xs text-[#F5E8C7]/40 border-2 border-dashed border-[#5C3A21]/60 rounded-xl">
                      No issues
                    </div>
                  ) : (
                    colIssues.map((issue) => (
                      <div
                        key={issue.id}
                        className="game-panel-parchment p-3.5 space-y-2.5 text-[#2C1A14] transition-all hover:scale-[1.01]"
                      >
                        <div className="flex items-start justify-between">
                          <span className="text-[11px] font-mono text-[#5C3A21] font-black">#{issue.id}</span>
                          {getPriorityBadge(issue.priority)}
                        </div>

                        <h4 className="text-xs font-black text-[#2C1A14] leading-snug">{issue.title}</h4>
                        <p className="text-[11px] text-[#5C3A21] line-clamp-2 leading-relaxed font-medium">{issue.description}</p>

                        <div className="text-[10px] text-[#8B5E3C] font-mono truncate">
                          repo: {issue.repo}
                        </div>

                        {/* Attempt Tracker & Tactile Avatar Chips */}
                        <div className="pt-2 border-t border-[#8B5E3C]/30 space-y-1.5">
                          {issue.attemptCount !== undefined && (
                            <div className="flex items-center space-x-1 text-[10px] text-[#5C3A21] font-bold">
                              <AlertCircle className="w-3 h-3 text-amber-700" />
                              <span>Attempts: {issue.attemptCount}/{issue.maxAttempts || 3}</span>
                            </div>
                          )}

                          <div className="space-y-1">
                            <span className="text-[10px] font-extrabold text-[#3D251E] uppercase block">
                              Assign Agent:
                            </span>
                            <div className="flex items-center space-x-1">
                              {AGENT_LIST.map((agent) => {
                                const isAssigned = issue.assignedAgent === agent.id;
                                return (
                                  <button
                                    key={agent.id}
                                    type="button"
                                    onClick={() => assignIssue(issue.id, agent.id)}
                                    title={`Assign to ${agent.name}`}
                                    className={`px-2 py-1 rounded-lg text-[10px] font-black border transition-all ${
                                      isAssigned
                                        ? 'bg-amber-500 text-[#1A0E0A] border-amber-700 shadow-md scale-105 ring-2 ring-amber-400'
                                        : 'bg-[#2C1A14] text-[#F5E8C7] border-[#5C3A21] hover:border-amber-500 hover:text-amber-300'
                                    }`}
                                  >
                                    {agent.initials}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
