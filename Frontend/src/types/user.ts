// ─── Office Progression ───────────────────────────────────────────────────────

export type OfficeTier =
  | 'garage'
  | 'co_working_hub'
  | 'tech_office'
  | 'enterprise_campus';

// ─── User / Auth ──────────────────────────────────────────────────────────────

export interface UserProfile {
  name: string;
  email?: string;
  avatarUrl?: string;
  githubRepo?: string;
  githubPat?: string;
  openaiKey?: string;
  anthropicKey?: string;
  ollamaEndpoint?: string;
  isGuest?: boolean;
}

export interface WorkspaceAuthConfig {
  githubRepo?: string;
  githubPat?: string;
  openaiKey?: string;
  anthropicKey?: string;
  ollamaEndpoint?: string;
  googleAiEnabled?: boolean;
}

// ─── Toast Notifications ──────────────────────────────────────────────────────

export interface ToastMessage {
  id: string;
  message: string;
  type: 'coin' | 'xp' | 'burnout' | 'info';
  timestamp: number;
}
