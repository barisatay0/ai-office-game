import React, { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { X, GitBranch, AlertCircle, UserCheck, Kanban, RefreshCw } from 'lucide-react';
import type { AgentId, IssuePriority, IssueStatus } from '../types/telemetry';

const AGENT_LIST: { id: AgentId; name: string }[] = [
  { id: 'team_lead', name: 'Team Lead' },
  { id: 'frontend_dev', name: 'Frontend Dev' },
  { id: 'backend_dev', name: 'Backend Dev' },
  { id: 'devops_dev', name: 'DevOps Dev' },
  { id: 'code_reviewer', name: 'Code Reviewer' },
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
        return <span className="bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[10px] px-2 py-0.5 rounded font-bold">URGENT</span>;
      case 'HIGH':
        return <span className="bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] px-2 py-0.5 rounded font-bold">HIGH</span>;
      case 'MEDIUM':
        return <span className="bg-sky-500/20 text-sky-400 border border-sky-500/30 text-[10px] px-2 py-0.5 rounded font-semibold">MEDIUM</span>;
      case 'LOW':
        return <span className="bg-slate-500/20 text-slate-400 border border-slate-500/30 text-[10px] px-2 py-0.5 rounded font-medium">LOW</span>;
    }
  };

  const columns: { status: IssueStatus; title: string; color: string }[] = [
    { status: 'TODO', title: 'To-Do', color: 'border-slate-700 text-slate-300' },
    { status: 'IN_PROGRESS', title: 'In Progress', color: 'border-sky-500/40 text-sky-400' },
    { status: 'REVIEW', title: 'Review', color: 'border-amber-500/40 text-amber-400' },
    { status: 'DONE', title: 'Done', color: 'border-emerald-500/40 text-emerald-400' },
  ];

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-6xl h-[85vh] bg-slate-900/90 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/50">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-indigo-500/10 border border-indigo-500/30 rounded-xl text-indigo-400">
              <Kanban className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-100 tracking-tight">Interactive Whiteboard & Kanban</h2>
              <p className="text-xs text-slate-400">Manage issue backlog and assign tasks to AI Office Agents</p>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            {/* Repo Filter Selector */}
            <div className="flex items-center space-x-2 bg-slate-800/80 border border-slate-700/60 rounded-xl px-3 py-1.5">
              <GitBranch className="w-4 h-4 text-indigo-400" />
              <select
                value={selectedRepo}
                onChange={(e) => setSelectedRepo(e.target.value)}
                className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-slate-900 text-slate-200">All Repositories ({repos.length})</option>
                {repos.map((r) => (
                  <option key={r.id} value={r.name} className="bg-slate-900 text-slate-200">
                    {r.name} ({r.branch})
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={handleRefresh}
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors"
              title="Refresh issues"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>

            <button
              onClick={closeModal}
              className="p-2 bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 rounded-xl transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Kanban Board Grid */}
        <div className="flex-1 p-6 grid grid-cols-1 md:grid-cols-4 gap-4 overflow-y-auto bg-slate-950/40">
          {columns.map((col) => {
            const colIssues = filteredIssues.filter((i) => i.status === col.status);

            return (
              <div
                key={col.status}
                className="flex flex-col bg-slate-900/60 border border-slate-800/80 rounded-xl p-3 h-full"
              >
                {/* Column Header */}
                <div className={`flex items-center justify-between pb-3 border-b border-slate-800 mb-3 ${col.color}`}>
                  <span className="font-bold text-xs uppercase tracking-wider">{col.title}</span>
                  <span className="bg-slate-800 text-slate-300 text-xs px-2 py-0.5 rounded-full font-mono font-semibold">
                    {colIssues.length}
                  </span>
                </div>

                {/* Cards List */}
                <div className="flex-1 space-y-3 overflow-y-auto pr-1">
                  {colIssues.length === 0 ? (
                    <div className="h-32 flex items-center justify-center text-xs text-slate-600 border border-dashed border-slate-800 rounded-lg">
                      No issues
                    </div>
                  ) : (
                    colIssues.map((issue) => (
                      <div
                        key={issue.id}
                        className="p-3.5 bg-slate-800/70 hover:bg-slate-800 border border-slate-700/60 hover:border-indigo-500/40 rounded-xl shadow-lg transition-all space-y-2.5"
                      >
                        <div className="flex items-start justify-between">
                          <span className="text-[11px] font-mono text-indigo-400 font-semibold">#{issue.id}</span>
                          {getPriorityBadge(issue.priority)}
                        </div>

                        <h4 className="text-xs font-bold text-slate-100 leading-snug">{issue.title}</h4>
                        <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">{issue.description}</p>

                        <div className="text-[10px] text-slate-500 font-mono truncate">
                          repo: {issue.repo}
                        </div>

                        {/* Attempt Tracker & Agent Assignment Selector */}
                        <div className="pt-2 border-t border-slate-700/50 flex items-center justify-between">
                          {issue.attemptCount !== undefined && (
                            <div className="flex items-center space-x-1 text-[10px] text-slate-400">
                              <AlertCircle className="w-3 h-3 text-amber-400" />
                              <span>Attempts: {issue.attemptCount}/{issue.maxAttempts || 3}</span>
                            </div>
                          )}

                          <div className="flex items-center space-x-1">
                            <UserCheck className="w-3 h-3 text-slate-400" />
                            <select
                              value={issue.assignedAgent || ''}
                              onChange={(e) => assignIssue(issue.id, e.target.value as AgentId)}
                              className="bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                            >
                              <option value="" disabled>Unassigned</option>
                              {AGENT_LIST.map((agent) => (
                                <option key={agent.id} value={agent.id}>
                                  {agent.name}
                                </option>
                              ))}
                            </select>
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
