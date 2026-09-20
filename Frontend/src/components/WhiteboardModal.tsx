import React, { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { X, GitBranch, AlertCircle, Kanban, RefreshCw, Plus, Play } from 'lucide-react';
import type { Issue, IssuePriority, IssueStatus } from '../types';

export const WhiteboardModal: React.FC = () => {
  const isOpen = useAppStore((state) => state.isWhiteboardOpen);
  const closeModal = useAppStore((state) => state.closeWhiteboardModal);
  const repos = useAppStore((state) => state.repos);
  const issues = useAppStore((state) => state.issues);
  const assignIssue = useAppStore((state) => state.assignIssue);
  const fetchWorkspaceData = useAppStore((state) => state.fetchWorkspaceData);
  const employees = useAppStore((state) => state.employees);
  const agentStates = useAppStore((state) => state.agentStates);
  const createIssue = useAppStore((state) => state.createIssue);
  const updateIssueStatus = useAppStore((state) => state.updateIssueStatus);
  const triggerTask = useAppStore((state) => state.triggerTask);

  const [showNewIssue, setShowNewIssue] = useState(false);
  const [newIssueForm, setNewIssueForm] = useState({ title: '', description: '', priority: 'MEDIUM' as IssuePriority, repo: 'ai-office-engine/backend' });
  const [dispatchingIssueId, setDispatchingIssueId] = useState<number | null>(null);

  const handleStartTask = async (issue: Issue) => {
    setDispatchingIssueId(issue.id);
    try {
      await triggerTask(issue);
    } finally {
      setDispatchingIssueId(null);
    }
  };

  const handleDragStart = (e: React.DragEvent, issueId: number) => {
    e.dataTransfer.setData('issueId', issueId.toString());
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, status: IssueStatus) => {
    e.preventDefault();
    const issueIdStr = e.dataTransfer.getData('issueId');
    if (issueIdStr) {
      updateIssueStatus(parseInt(issueIdStr, 10), status);
    }
  };

  const submitNewIssue = async () => {
    if (!newIssueForm.title) return;
    await createIssue(newIssueForm);
    setShowNewIssue(false);
    setNewIssueForm({ title: '', description: '', priority: 'MEDIUM', repo: 'ai-office-engine/backend' });
  };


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
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, col.status)}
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
                {col.status === 'TODO' && (
                  <button onClick={() => setShowNewIssue(true)} className="w-full flex items-center justify-center py-2 mb-3 bg-[#3D251E] hover:bg-[#5C3A21] border border-[#5C3A21] rounded-xl text-[#F5E8C7]/70 text-xs font-bold transition-colors">
                    <Plus className="w-4 h-4 mr-1" /> New Issue
                  </button>
                )}
                {col.status === 'TODO' && showNewIssue && (
                  <div className="mb-3 p-3 bg-[#1A0E0A] border-2 border-[#5C3A21] rounded-xl space-y-2">
                    <input type="text" placeholder="Issue Title" value={newIssueForm.title} onChange={e => setNewIssueForm({...newIssueForm, title: e.target.value})} className="w-full bg-[#2C1A14] text-xs p-1.5 rounded text-[#FFF8E7] border border-[#5C3A21]" />
                    <textarea placeholder="Description" value={newIssueForm.description} onChange={e => setNewIssueForm({...newIssueForm, description: e.target.value})} className="w-full bg-[#2C1A14] text-xs p-1.5 rounded text-[#FFF8E7] border border-[#5C3A21] h-12" />
                    <select value={newIssueForm.priority} onChange={e => setNewIssueForm({...newIssueForm, priority: e.target.value as IssuePriority})} className="w-full bg-[#2C1A14] text-xs p-1.5 rounded text-[#FFF8E7] border border-[#5C3A21]">
                      <option value="LOW">LOW</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="HIGH">HIGH</option>
                      <option value="URGENT">URGENT</option>
                    </select>
                    <select value={newIssueForm.repo} onChange={e => setNewIssueForm({...newIssueForm, repo: e.target.value})} className="w-full bg-[#2C1A14] text-xs p-1.5 rounded text-[#FFF8E7] border border-[#5C3A21]">
                      {repos.map(r => <option key={r.id} value={r.name}>{r.name}</option>)}
                    </select>
                    <div className="flex space-x-2 pt-1">
                      <button onClick={() => setShowNewIssue(false)} className="flex-1 py-1 bg-[#3D251E] text-[#F5E8C7]/70 text-xs font-bold rounded">Cancel</button>
                      <button onClick={submitNewIssue} className="flex-1 py-1 btn-game-amber text-xs font-bold rounded">Create</button>
                    </div>
                  </div>
                )}

                  {colIssues.length === 0 ? (
                    <div className="h-32 flex items-center justify-center text-xs text-[#F5E8C7]/40 border-2 border-dashed border-[#5C3A21]/60 rounded-xl">
                      No issues
                    </div>
                  ) : (
                    colIssues.map((issue) => (
                      <div
                        key={issue.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, issue.id)}
                        className="game-panel-parchment p-3.5 space-y-2.5 text-[#2C1A14] transition-all hover:scale-[1.01] cursor-grab active:cursor-grabbing"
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
                            <div className="flex items-center space-x-1 flex-wrap gap-y-1">
                              {Object.values(employees).map((agent) => {
                                const isAssigned = issue.assignedAgent === agent.id;
                                const isCoding = isAssigned && agentStates[agent.id] === 'CODING';
                                return (
                                  <button
                                    key={agent.id}
                                    type="button"
                                    onClick={() => assignIssue(issue.id, agent.id)}
                                    title={`Assign to ${agent.displayName}`}
                                    className={`px-1.5 py-1 rounded-lg text-sm font-black border transition-all relative ${
                                      isAssigned
                                        ? 'bg-amber-500 text-[#1A0E0A] border-amber-700 shadow-md scale-105'
                                        : 'bg-[#2C1A14] text-[#F5E8C7] border-[#5C3A21] hover:border-amber-500 hover:text-amber-300'
                                    }`}
                                  >
                                    {isCoding && (
                                      <span className="absolute -inset-1 rounded-lg border-2 border-purple-500 animate-pulse shadow-[0_0_8px_#a855f7]" />
                                    )}
                                    <span className="relative z-10">{agent.emoji}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {(col.status === 'TODO' || col.status === 'IN_PROGRESS') && (
                            <div className="pt-1.5">
                              <button
                                type="button"
                                onClick={() => handleStartTask(issue)}
                                disabled={dispatchingIssueId === issue.id || !issue.assignedAgent}
                                className="w-full btn-game-amber px-3 py-1.5 text-xs flex items-center justify-center space-x-1.5 rounded-lg shadow font-extrabold disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                              >
                                <Play className="w-3.5 h-3.5 text-amber-950 fill-amber-950" />
                                <span>{dispatchingIssueId === issue.id ? 'Dispatching...' : 'Dispatch Agent'}</span>
                              </button>
                            </div>
                          )}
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
