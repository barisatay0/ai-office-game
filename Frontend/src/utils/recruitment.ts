import type { EmployeeProfile, AgentRole, PersonalityTrait, MotivationFactor } from '../types/agents';

// Simple Linear Congruential Generator for seeded random
export class LCG {
  private seed: number;

  constructor(seed: number) {
    this.seed = seed;
  }

  next(): number {
    this.seed = (this.seed * 1664525 + 1013904223) % 4294967296;
    return this.seed / 4294967296;
  }

  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  nextElement<T>(array: T[]): T {
    return array[this.nextInt(0, array.length - 1)];
  }
}

const FIRST_NAMES = ['Alex', 'Jordan', 'Taylor', 'Casey', 'Sam', 'Mia', 'Raj', 'Leo', 'Zoe', 'Elena', 'Hiro'];
const LAST_NAMES = ['Chen', 'Smith', 'Patel', 'Gomez', 'Lee', 'Kim', 'Nakamura', 'Torres', 'Wright', 'Silva'];

const ROLES: AgentRole[] = ['team_lead', 'frontend_dev', 'backend_dev', 'devops_dev', 'code_reviewer'];
const PERSONALITIES: PersonalityTrait[] = ['pragmatic', 'creative', 'methodical', 'collaborative', 'perfectionist'];
const MOTIVATIONS: MotivationFactor[] = ['autonomy', 'mastery', 'impact', 'recognition', 'stability'];
const EMOJIS = ['🚀', '🎨', '⚙️', '🛠️', '🔍', '💻', '🧠', '⚡'];

export function generateCandidatePool(count: number, seed: number): EmployeeProfile[] {
  const lcg = new LCG(seed);
  const pool: EmployeeProfile[] = [];

  for (let i = 0; i < count; i++) {
    const id = `cand_${Date.now()}_${lcg.nextInt(1000, 9999)}`;
    const firstName = lcg.nextElement(FIRST_NAMES);
    const lastName = lcg.nextElement(LAST_NAMES);
    const role = lcg.nextElement(ROLES);
    const personality = lcg.nextElement(PERSONALITIES);
    const motivation = lcg.nextElement(MOTIVATIONS);
    const emoji = lcg.nextElement(EMOJIS);
    const salary = lcg.nextInt(400, 1200);
    const energyLevel = lcg.nextInt(60, 100);

    const profile: EmployeeProfile = {
      id,
      role,
      displayName: `${firstName} ${lastName}`,
      emoji,
      personality,
      motivation,
      skills: {
        primary: 'Generalist',
        secondary: ['Debugging', 'Testing'],
        languages: ['TypeScript', 'Rust'],
        frameworks: ['React']
      },
      systemPromptBase: 'You are a skilled candidate ready to join the team.',
      contextOverride: '',
      hireDate: new Date().toISOString().split('T')[0],
      salary,
      energyLevel,
      satisfactionScore: 100,
      isActive: false
    };

    pool.push(profile);
  }

  return pool;
}
