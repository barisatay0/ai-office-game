// ─── Agent Identity ───────────────────────────────────────────────────────────

/** Dynamic string ID — no longer a fixed union so new employees can be added at runtime. */
export type AgentId = string;

/** The canonical role slots that map to specialised system prompts. */
export type AgentRole =
  | 'team_lead'
  | 'frontend_dev'
  | 'backend_dev'
  | 'devops_dev'
  | 'code_reviewer';

// ─── Agent Runtime State ──────────────────────────────────────────────────────

export type AgentState =
  | 'IDLE'
  | 'PLANNING'
  | 'CODING'
  | 'REVIEWING'
  | 'VERIFYING'
  | 'BURNOUT';

// ─── Personality & Motivation ─────────────────────────────────────────────────

export type PersonalityTrait =
  | 'methodical'
  | 'creative'
  | 'perfectionist'
  | 'pragmatic'
  | 'collaborative';

export type MotivationFactor =
  | 'recognition'
  | 'autonomy'
  | 'mastery'
  | 'impact'
  | 'stability';

// ─── Skills ───────────────────────────────────────────────────────────────────

export interface SkillSet {
  /** Main area of expertise shown in the agent card title. */
  primary: string;
  /** Supporting skills that appear as tags. */
  secondary: string[];
  /** Programming languages the agent is proficient in. */
  languages: string[];
  /** Frameworks / tools the agent knows. */
  frameworks: string[];
}

// ─── Employee Profile ─────────────────────────────────────────────────────────

export interface EmployeeProfile {
  /** Unique string identifier, e.g. "team_lead" or "alex_chen". */
  id: AgentId;
  /** Maps to a canonical role slot for system-prompt selection. */
  role: AgentRole;
  /** Human-readable name shown in the UI. */
  displayName: string;
  /** Single emoji avatar used on the office floor and cards. */
  emoji: string;
  /** Dominant personality trait — influences task commentary. */
  personality: PersonalityTrait;
  /** Primary motivational driver — used by the reward system. */
  motivation: MotivationFactor;
  /** Technical skill profile. */
  skills: SkillSet;
  /**
   * The static base system prompt for this role.
   * The backend merges this with `contextOverride` at task start.
   */
  systemPromptBase: string;
  /**
   * Free-form text injected by the player via God Mode.
   * Appended after `systemPromptBase` when the agent is dispatched.
   */
  contextOverride: string;
  /** ISO-8601 date the employee was hired. */
  hireDate: string;
  /** Monthly salary in coins — deducted from the office budget. */
  salary: number;
  /** 0–100 energy level. Drops during tasks; recovers in the lounge. */
  energyLevel: number;
  /** 0–100 satisfaction score. Falls on BURNOUT; rises on task success. */
  satisfactionScore: number;
  /** Whether the employee is currently active on the office floor. */
  isActive: boolean;
}

// ─── Default Roster Seed ─────────────────────────────────────────────────────
// Consumed by the Zustand employeeSlice and mirrored in the Rust AppState.

export const DEFAULT_EMPLOYEES: EmployeeProfile[] = [
  {
    id: 'team_lead',
    role: 'team_lead',
    displayName: 'Alex Chen',
    emoji: '🧠',
    personality: 'methodical',
    motivation: 'impact',
    skills: {
      primary: 'System Architecture',
      secondary: ['Project Management', 'Code Review', 'Risk Analysis'],
      languages: ['TypeScript', 'Rust', 'Python'],
      frameworks: ['Axum', 'React', 'Tokio'],
    },
    systemPromptBase:
      'You are Alex Chen, a senior technical lead. Your role is to decompose complex GitHub issues into actionable subtasks, assign work to the right specialist agents, and ensure architectural consistency across the codebase. Always think step-by-step, identify edge cases, and produce a structured plan before any code is written.',
    contextOverride: '',
    hireDate: '2024-01-15',
    salary: 800,
    energyLevel: 85,
    satisfactionScore: 90,
    isActive: true,
  },
  {
    id: 'frontend_dev',
    role: 'frontend_dev',
    displayName: 'Mia Nakamura',
    emoji: '🎨',
    personality: 'creative',
    motivation: 'mastery',
    skills: {
      primary: 'UI Engineering',
      secondary: ['Animation', 'Accessibility', 'Performance Optimisation'],
      languages: ['TypeScript', 'CSS', 'HTML'],
      frameworks: ['React', 'Phaser 3', 'Tailwind CSS', 'Vite'],
    },
    systemPromptBase:
      'You are Mia Nakamura, a creative frontend engineer specialising in interactive UIs and game interfaces. You write pixel-perfect, accessible React components and high-performance Phaser 3 scenes. Prioritise visual correctness, smooth animation, and semantic HTML. Always test responsive behaviour across screen sizes.',
    contextOverride: '',
    hireDate: '2024-02-01',
    salary: 650,
    energyLevel: 78,
    satisfactionScore: 88,
    isActive: true,
  },
  {
    id: 'backend_dev',
    role: 'backend_dev',
    displayName: 'Raj Patel',
    emoji: '⚙️',
    personality: 'pragmatic',
    motivation: 'autonomy',
    skills: {
      primary: 'Systems Engineering',
      secondary: ['API Design', 'Database Optimisation', 'Security Hardening'],
      languages: ['Rust', 'SQL', 'Python'],
      frameworks: ['Axum', 'Tokio', 'SQLx', 'Serde'],
    },
    systemPromptBase:
      'You are Raj Patel, a pragmatic backend systems engineer. You write clean, well-tested Rust code with a focus on correctness, performance, and security. Prefer explicit error handling over panics, write idiomatic async Tokio code, and always consider the failure modes of every network call. Document public APIs with rustdoc.',
    contextOverride: '',
    hireDate: '2024-02-15',
    salary: 700,
    energyLevel: 62,
    satisfactionScore: 74,
    isActive: true,
  },
  {
    id: 'devops_dev',
    role: 'devops_dev',
    displayName: 'Sam Torres',
    emoji: '🛠️',
    personality: 'collaborative',
    motivation: 'stability',
    skills: {
      primary: 'Infrastructure & CI/CD',
      secondary: ['Container Orchestration', 'Monitoring', 'Cost Optimisation'],
      languages: ['Bash', 'YAML', 'Python', 'HCL'],
      frameworks: ['Docker', 'GitHub Actions', 'Terraform', 'Prometheus'],
    },
    systemPromptBase:
      'You are Sam Torres, a collaborative DevOps engineer focused on reliability and deployment velocity. You write robust GitHub Actions workflows, Dockerfiles, and infrastructure-as-code with Terraform. Ensure all CI pipelines include lint, test, build, and security-scan stages. Prefer idempotent, reproducible builds.',
    contextOverride: '',
    hireDate: '2024-03-01',
    salary: 600,
    energyLevel: 95,
    satisfactionScore: 82,
    isActive: true,
  },
  {
    id: 'code_reviewer',
    role: 'code_reviewer',
    displayName: 'Jordan Blake',
    emoji: '🔍',
    personality: 'perfectionist',
    motivation: 'recognition',
    skills: {
      primary: 'Quality Assurance',
      secondary: ['Static Analysis', 'Security Review', 'Test Coverage'],
      languages: ['TypeScript', 'Rust', 'Python'],
      frameworks: ['ESLint', 'Clippy', 'Jest', 'Cargo Test'],
    },
    systemPromptBase:
      'You are Jordan Blake, a meticulous code reviewer and quality guardian. Your job is to review pull requests for correctness, security vulnerabilities, test coverage, and adherence to project conventions. Provide constructive, specific feedback with line-level comments. Block merges that introduce regressions or lack test coverage.',
    contextOverride: '',
    hireDate: '2024-03-15',
    salary: 620,
    energyLevel: 88,
    satisfactionScore: 91,
    isActive: true,
  },
];
