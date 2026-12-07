export type ScreenId = 'LOBBY' | 'CAMPAIGN' | 'BATTLE' | 'ARMORY' | 'MISSIONS' | 'SHOP';

export type ViewportAspectMode = 'FULL' | '16:9' | '19.5:9' | '20:9';

export type TowerType = 'GATLING' | 'MORTAR' | 'CRYO' | 'RAILGUN';

export type TargetPriority = 'FIRST' | 'STRONG' | 'CLOSE';

export type ZombieType = 'WALKER' | 'RUNNER' | 'BRUTE' | 'SPITTER' | 'BOMBER' | 'BOSS';

export type SkillId = 'AIRSTRIKE' | 'CRYO_NOVA' | 'OVERDRIVE';

export interface Vec2 {
  x: number; // Normalized 0..1 on 16:9 logical stage
  y: number;
}

export interface TowerBlueprint {
  type: TowerType;
  name: string;
  shortName: string;
  role: string;
  cost: number;
  upgradeCosts: [number, number]; // Lv1->Lv2, Lv2->Lv3
  damage: [number, number, number];
  fireRate: [number, number, number]; // shots per second
  range: [number, number, number]; // normalized width fraction
  splashRadius?: [number, number, number];
  slowFactor?: [number, number, number];
  slowDuration?: number;
  accentColor: string;
  description: string;
}

export interface ZombieBlueprint {
  type: ZombieType;
  name: string;
  title: string;
  hp: number;
  speed: number; // normalized units per second
  reward: number;
  baseDamage: number;
  radius: number;
  armor: number; // 0..0.5 damage reduction
  accentColor: string;
  description: string;
}

export interface WaveGroup {
  type: ZombieType;
  count: number;
  interval: number; // seconds between spawns
  delay?: number; // initial delay in wave
}

export interface StageConfig {
  id: number;
  code: string;
  name: string;
  subtitle: string;
  environmentTag: string;
  mapImage: string;
  mapPin: Vec2; // Position on campaign world map
  startingFunds: number;
  baseHp: number;
  rewardGold: number;
  rewardChips: number;
  recommendedPower: number;
  waypoints: Vec2[];
  buildPads: Vec2[];
  bunkerPos: Vec2;
  spawnPos: Vec2;
  waves: WaveGroup[][];
  ambientTint: string;
  enemyPreview: ZombieType[];
}

export interface TowerInstance {
  id: string;
  padIndex: number;
  x: number;
  y: number;
  type: TowerType;
  level: 1 | 2 | 3;
  angle: number;
  cooldown: number;
  recoil: number;
  muzzleFlash: number;
  totalDamage: number;
  kills: number;
  priority: TargetPriority;
  buildAnim: number; // 0..1 pop-in
}

export interface ZombieInstance {
  id: string;
  type: ZombieType;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  waypointIndex: number;
  progress: number; // total distance traveled for targeting
  facing: number; // angle
  walkPhase: number;
  hitFlash: number;
  slowTimer: number;
  slowAmount: number;
  freezeTimer: number;
  burnTimer: number;
  dead: boolean;
  reachedBase: boolean;
}

export interface ProjectileInstance {
  id: string;
  towerType: TowerType;
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetId: string;
  targetX: number;
  targetY: number;
  progress: number;
  duration: number;
  damage: number;
  splashRadius: number;
  slowFactor: number;
  slowDuration: number;
  isCrit: boolean;
}

export interface VisualEffect {
  id: string;
  kind:
    | 'EXPLOSION'
    | 'CRYO_RING'
    | 'RAIL_BEAM'
    | 'HIT_SPARK'
    | 'BLOOD_POOF'
    | 'SHELL_CASING'
    | 'AIRSTRIKE_JET'
    | 'SHOCKWAVE'
    | 'BUILD_DUST';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  vx?: number;
  vy?: number;
  radius: number;
  age: number;
  duration: number;
  color: string;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  age: number;
  duration: number;
}

export interface SkillRuntime {
  id: SkillId;
  name: string;
  shortName: string;
  cooldownMax: number;
  cooldownLeft: number;
  accent: string;
  needsTarget: boolean;
  description: string;
}

export interface MissionDef {
  id: string;
  title: string;
  desc: string;
  target: number;
  statKey: 'totalKills' | 'towersBuilt' | 'stagesCleared' | 'skillsUsed' | 'bossKills';
  rewardGold: number;
  rewardChips: number;
}

export interface ShopItem {
  id: string;
  name: string;
  desc: string;
  currency: 'GOLD' | 'CHIPS';
  price: number;
  grantType: 'CHIPS' | 'GOLD' | 'START_FUNDS' | 'BASE_ARMOR';
  amount: number;
  tag: string;
}

export interface PlayerProgress {
  commanderLevel: number;
  commanderXp: number;
  gold: number;
  chips: number;
  stageStars: Record<number, number>; // stageId -> 0..3
  armoryLevels: Record<TowerType, number>; // 0..5 permanent upgrades
  fortressArmorLevel: number; // 0..5
  bonusStartingFunds: number; // from shop supplies
  claimedMissions: string[];
  stats: {
    totalKills: number;
    towersBuilt: number;
    stagesCleared: number;
    skillsUsed: number;
    bossKills: number;
  };
  settings: {
    sfxEnabled: boolean;
    sfxVolume: number; // 0..1
    screenShake: boolean;
    damageNumbers: boolean;
    aspectMode: ViewportAspectMode;
  };
}
