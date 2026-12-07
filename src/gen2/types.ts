export type Gen2Screen = 'LOBBY' | 'BATTLE' | 'HERO' | 'SKILLS' | 'BASE';

export type SkillFamily = 'RIFLE' | 'CRYO' | 'THERMO' | 'ELECTRO' | 'JEEP' | 'LASER';

export type WallModuleId = 'SHOCK_FENCE' | 'SENTRY_TURRET' | 'WALL_FLAME' | 'REPAIR_DRONE';

export type SynergyId = 'SHATTER_NOVA' | 'SUPERCONDUCT_CHAIN' | 'INFERNO_JEEP';

export type ZombieArchetype = 'RUNNER' | 'FAT_BILE' | 'RIOT_SHIELD' | 'BOMBER' | 'SIEGE_BOSS';

export type HazardKind = 'OIL_BARREL' | 'EMP_CELL';

export type TimePhase = 'DUSK' | 'MIDNIGHT' | 'RED_ALERT' | 'DAWN';

export type WeatherType = 'DUST' | 'ACID_RAIN' | 'SANDSTORM' | 'BLIZZARD';

export type EquipSlotId = 'HELMET' | 'ARMOR' | 'BRACER' | 'PANTS' | 'BOOTS' | 'GLOVES';

export type RarityTier = 'RARE' | 'EPIC' | 'LEGENDARY';

export type GemEffectKey =
  | 'START_CRYO'
  | 'CRIT_BOOST'
  | 'ELECTRO_SHIELD_BREAK'
  | 'WALL_DAMAGE_REDUCE'
  | 'START_THERMO'
  | 'ULT_CHARGE_SPEED';

export interface TacticalGem {
  id: string;
  name: string;
  rarity: RarityTier;
  effectKey: GemEffectKey;
  shortTag: string;
  desc: string;
  color: string;
}

export interface EquipSlotDef {
  id: EquipSlotId;
  name: string;
  image: string;
  statType: 'ATK' | 'WALL_HP' | 'CRIT';
  baseValue: number;
  perLevel: number;
  desc: string;
}

export interface SkillMilestone {
  level: number;
  label: string;
}

export interface SynergyDef {
  id: SynergyId;
  name: string;
  requires: [SkillFamily, SkillFamily];
  color: string;
  shortDesc: string;
  effectDesc: string;
}

export interface WallModuleDef {
  id: WallModuleId;
  name: string;
  shortName: string;
  color: string;
  maxLevel: number;
  desc: string;
}

export interface SkillMeta {
  id: SkillFamily;
  name: string;
  element: 'PHYSICAL' | 'ICE' | 'FIRE' | 'ELECTRIC' | 'LASER';
  color: string;
  desc: string;
  milestones: SkillMilestone[];
}

export interface DraftCard {
  id: string;
  kind: 'SKILL_UNLOCK' | 'SKILL_UPGRADE' | 'WALL_MODULE';
  skillFamily?: SkillFamily;
  wallModule?: WallModuleId;
  title: string;
  subtitle: string;
  tag?: 'NEW' | 'SYNERGY' | 'WALL' | 'EVOLVE';
  synergyHint?: string;
  accentColor: string;
  effectKey:
    | 'UNLOCK_CRYO'
    | 'UNLOCK_THERMO'
    | 'UNLOCK_ELECTRO'
    | 'UNLOCK_JEEP'
    | 'UNLOCK_LASER'
    | 'RIFLE_MULTISHOT'
    | 'RIFLE_DAMAGE'
    | 'RIFLE_FLAME'
    | 'CRYO_DAMAGE'
    | 'CRYO_FREEZE'
    | 'THERMO_BLAST'
    | 'THERMO_DOUBLE'
    | 'ELECTRO_SPLIT'
    | 'ELECTRO_DAMAGE'
    | 'JEEP_HEAVY'
    | 'JEEP_COOLDOWN'
    | 'LASER_DAMAGE'
    | 'LASER_DURATION'
    | 'WALL_SHOCK'
    | 'WALL_SENTRY'
    | 'WALL_FLAME'
    | 'WALL_REPAIR';
}

export interface StageWaveConfig {
  wave: number;
  title: string;
  spawnInterval: number;
  totalCount: number;
  weights: Partial<Record<ZombieArchetype, number>>;
  spawnBoss?: boolean;
  bossName?: string;
  hazardKind?: HazardKind;
}

export interface Gen2Stage {
  id: number;
  code: string;
  name: string;
  regionTag: string;
  subtitle: string;
  traitTitle: string;
  traitDesc: string;
  recommendedPower: number;
  weather: WeatherType;
  bgTint: string;
  mapPreview: string;
  wallHp: number;
  enemyScale: number;
  // Elemental modifiers (1.0 = neutral, >1 = weakness, <1 = resistance)
  elementModifiers: {
    FIRE: number;
    ICE: number;
    ELECTRIC: number;
    PHYSICAL: number;
  };
  rewardGold: number;
  rewardBlueprints: number;
  rewardManuals: number;
  rewardGems: number;
  waves: StageWaveConfig[];
}

export interface BattleZombie {
  id: string;
  type: ZombieArchetype;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  speed: number;
  radius: number;
  walkPhase: number;
  hitFlash: number;
  chillTimer: number;
  freezeTimer: number;
  burnTimer: number;
  shockTimer: number;
  knockbackVy: number;
  knockbackVx: number;
  attackCooldown: number;
  dead: boolean;
}

export interface BattleHazard {
  id: string;
  kind: HazardKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  spawnAnim: number;
  hitFlash: number;
  exploded: boolean;
}

export interface BattleProjectile {
  id: string;
  source: SkillFamily | 'SENTRY';
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  radius: number;
  pierce: number;
  hitIds: Set<string>;
  isFlame?: boolean;
  isCryo?: boolean;
  isThermo?: boolean;
  life: number;
  distTraveled?: number;
  maxRange?: number;
}

export interface ArmoredJeepEntity {
  id: string;
  x: number;
  y: number;
  vy: number;
  width: number;
  damage: number;
  heavy: boolean;
  inferno: boolean;
  hitCooldowns: Map<string, number>;
  trailTimer: number;
}

export interface LaserBeamEntity {
  id: string;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  targetId: string | null;
  damagePerTick: number;
  tickTimer: number;
  life: number;
  maxLife: number;
}

export interface BattleVfx {
  id: string;
  kind:
    | 'EXPLOSION'
    | 'ICE_NOVA'
    | 'LIGHTNING_BOLT'
    | 'CHAIN_ARC'
    | 'FIRE_PATCH'
    | 'WALL_FLAME_JET'
    | 'SHOCK_ZAP'
    | 'ORBITAL_STRIKE'
    | 'REPAIR_BEAM'
    | 'ACID_POOL'
    | 'SPARK';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  radius: number;
  age: number;
  duration: number;
  color: string;
}

export interface FloatingDamage {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  tier: 'NORMAL' | 'CRIT' | 'SYNERGY';
  age: number;
  duration: number;
}

export interface DpsEntry {
  key: string;
  name: string;
  color: string;
  totalDamage: number;
}

export interface BattleResult {
  victory: boolean;
  perfect: boolean;
  stars: number;
  wavesCleared: number;
  totalWaves: number;
  durationSec: number;
  kills: number;
  remainingWallHp: number;
  maxWallHp: number;
  buildTitle: string;
  synergiesTriggered: SynergyId[];
  dpsBreakdown: DpsEntry[];
  earnedGold: number;
  earnedBlueprints: number;
  earnedManuals: number;
  earnedGems: number;
  droppedGemId?: string;
}

export interface Gen2Progress {
  heroLevel: number;
  heroRank: number; // 1..5 Commander Rank Awakening
  xp: number;
  gold: number;
  gems: number; // Core crystals
  blueprints: number; // Equipment upgrade blueprints
  manuals: number; // Skill enhancement manuals
  stamina: number;
  stageStars: Record<number, number>;
  equipmentLevels: Record<EquipSlotId, number>; // 1..15
  skillLevels: Record<SkillFamily, number>; // 1..10
  wallMetaLevels: Record<WallModuleId, number>; // 0..5 permanent base wall mastery
  ownedGemIds: string[];
  equippedGemIds: string[]; // up to 3 active tactical gems
  stats: {
    totalKills: number;
    synergiesActivated: number;
    barrelsDetonated: number;
    wallModulesBuilt: number;
    stagesCleared: number;
    gearUpgrades: number;
    skillUpgrades: number;
  };
  claimedMissions: string[];
  sfxEnabled: boolean;
}

export interface DerivedHeroStats {
  totalAtk: number;
  critChance: number; // 0..0.6
  bonusWallHp: number;
  wallDamageReduction: number; // 0..0.35
  combatPower: number;
}
