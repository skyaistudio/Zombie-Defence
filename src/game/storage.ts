import { PlayerProgress } from './types';

const STORAGE_KEY = 'iron_bastion_td_progress_v1';

export const DEFAULT_PROGRESS: PlayerProgress = {
  commanderLevel: 5,
  commanderXp: 420,
  gold: 480,
  chips: 85,
  stageStars: { 1: 0, 2: 0, 3: 0 },
  armoryLevels: {
    GATLING: 1,
    MORTAR: 1,
    CRYO: 0,
    RAILGUN: 0,
  },
  fortressArmorLevel: 1,
  bonusStartingFunds: 0,
  claimedMissions: [],
  stats: {
    totalKills: 0,
    towersBuilt: 0,
    stagesCleared: 0,
    skillsUsed: 0,
    bossKills: 0,
  },
  settings: {
    sfxEnabled: true,
    sfxVolume: 0.65,
    screenShake: true,
    damageNumbers: true,
    aspectMode: 'FULL',
  },
};

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_PROGRESS);
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      stageStars: { ...DEFAULT_PROGRESS.stageStars, ...(parsed.stageStars ?? {}) },
      armoryLevels: { ...DEFAULT_PROGRESS.armoryLevels, ...(parsed.armoryLevels ?? {}) },
      stats: { ...DEFAULT_PROGRESS.stats, ...(parsed.stats ?? {}) },
      settings: { ...DEFAULT_PROGRESS.settings, ...(parsed.settings ?? {}) },
    };
  } catch {
    return structuredClone(DEFAULT_PROGRESS);
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore quota errors
  }
}
