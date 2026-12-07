import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Crosshair,
  FastForward,
  Flame,
  Home,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  computeHeroStats,
  GEN2_ASSETS,
  rollDraftCards,
  SKILL_META,
  SYNERGIES,
  TACTICAL_GEMS,
  WALL_MODULES,
} from './data';
import {
  ArmoredJeepEntity,
  BattleHazard,
  BattleProjectile,
  BattleResult,
  BattleVfx,
  BattleZombie,
  DpsEntry,
  DraftCard,
  FloatingDamage,
  Gen2Progress,
  Gen2Stage,
  LaserBeamEntity,
  SkillFamily,
  SynergyId,
  TimePhase,
  WallModuleId,
  ZombieArchetype,
} from './types';
import { renderGen2Battlefield, roadBoundsAtY, TUNNEL_Y, WALL_Y } from './renderer';
import { Gen2SkillIcon, SynergyBadgeIcon, TacticalGemIcon } from './icons';
import { gameAudio } from '../game/audio';
import { StarMedalIcon } from '../components/GameIcons';

export interface LiveBuildSnapshot {
  level: number;
  wave: number;
  totalWaves: number;
  phase: TimePhase;
  unlockedSkills: SkillFamily[];
  activeSynergies: SynergyId[];
  wallLevels: Record<WallModuleId, number>;
  kills: number;
  barrelsDetonated: number;
}

interface BattleStageProps {
  stage: Gen2Stage;
  progress: Gen2Progress;
  hasNextStage?: boolean;
  onNextStage?: () => void;
  onExit: () => void;
  onToggleSfx: () => void;
  onComplete: (stageId: number, result: BattleResult) => void;
  onDoubleClaim: (gold: number, blueprints: number, manuals: number, gems: number) => void;
  onLiveStat: (patch: Partial<Gen2Progress['stats']>) => void;
  onSnapshot?: (snap: LiveBuildSnapshot) => void;
}

const PHASE_LABELS: Record<TimePhase, { label: string; color: string }> = {
  DUSK: { label: '黄昏', color: 'text-amber-300' },
  MIDNIGHT: { label: '深夜', color: 'text-sky-300' },
  RED_ALERT: { label: '赤警', color: 'text-red-400' },
  DAWN: { label: '破晓', color: 'text-amber-200' },
};

let seq = 1;
const uid = (p: string) => `${p}_${seq++}`;

export const BattleStage: React.FC<BattleStageProps> = ({
  stage,
  progress,
  hasNextStage = false,
  onNextStage,
  onExit,
  onToggleSfx,
  onComplete,
  onDoubleClaim,
  onLiveStat,
  onSnapshot,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const aspectRef = useRef<number>(16 / 9);

  // Keep latest progress/stage in refs so mid-battle stat updates NEVER reset the wave or simulation!
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const stageRef = useRef(stage);
  stageRef.current = stage;

  const heroStats = computeHeroStats(progress);
  const maxWallHp = stage.wallHp + heroStats.bonusWallHp;

  const [paused, setPaused] = useState(false);
  // Deliberate 1x default pace so players clearly read waves, hero ATK, and skills!
  const [speedMult, setSpeedMult] = useState<1 | 1.5 | 2>(1);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [waveNum, setWaveNum] = useState(1);
  const [waveRemaining, setWaveRemaining] = useState(stage.waves[0]?.totalCount ?? 7);
  const [waveBanner, setWaveBanner] = useState<string | null>(`第 1 波 · ${stage.waves[0]?.title ?? '尸潮来袭'}`);
  const [phase, setPhase] = useState<TimePhase>('DUSK');
  const [wallHp, setWallHp] = useState(maxWallHp);
  const [level, setLevel] = useState(1);
  const [xpPct, setXpPct] = useState(0);
  const [kills, setKills] = useState(0);
  const [ultCharge, setUltCharge] = useState(20);
  const [draftCards, setDraftCards] = useState<DraftCard[] | null>(null);
  const [refreshesLeft, setRefreshesLeft] = useState(2);
  const [takeAllLeft, setTakeAllLeft] = useState(1);
  const [synergyBanner, setSynergyBanner] = useState<SynergyId | null>(null);
  const [activeSynergiesUI, setActiveSynergiesUI] = useState<SynergyId[]>([]);
  const [unlockedSkillsUI, setUnlockedSkillsUI] = useState<SkillFamily[]>(['RIFLE']);
  const [wallLevelsUI, setWallLevelsUI] = useState<Record<WallModuleId, number>>({
    SHOCK_FENCE: 0,
    SENTRY_TURRET: 0,
    WALL_FLAME: 0,
    REPAIR_DRONE: 0,
  });
  const [bossHud, setBossHud] = useState<{
    name: string;
    hp: number;
    maxHp: number;
    shield: number;
    maxShield: number;
  } | null>(null);
  const [result, setResult] = useState<BattleResult | null>(null);
  const [doubleClaimed, setDoubleClaimed] = useState(false);
  const [showAimHint, setShowAimHint] = useState(true);

  const createFreshSim = useCallback(() => {
    const curProgress = progressRef.current;
    const curStage = stageRef.current;
    const derived = computeHeroStats(curProgress);
    const startWall = curStage.wallHp + derived.bonusWallHp;
    const equippedGems = curProgress.equippedGemIds
      .map((id) => TACTICAL_GEMS.find((g) => g.id === id))
      .filter((g): g is NonNullable<typeof g> => Boolean(g));

    const hasGem = (key: string) => equippedGems.some((g) => g.effectKey === key);

    const skillLvl = curProgress.skillLevels;
    const atkFactor = derived.totalAtk / 110; // Directly ties Hero Equipment ATK to all combat output!

    const unlocked = new Set<SkillFamily>(['RIFLE']);
    if (hasGem('START_CRYO')) unlocked.add('CRYO');
    if (hasGem('START_THERMO')) unlocked.add('THERMO');

    // Permanent Wall Meta Level >= 3 lets you start battle with Lv.1 of that wall module pre-installed!
    const initWall: Record<WallModuleId, number> = {
      SHOCK_FENCE: curProgress.wallMetaLevels.SHOCK_FENCE >= 3 ? 1 : 0,
      SENTRY_TURRET: curProgress.wallMetaLevels.SENTRY_TURRET >= 3 ? 1 : 0,
      WALL_FLAME: curProgress.wallMetaLevels.WALL_FLAME >= 3 ? 1 : 0,
      REPAIR_DRONE: curProgress.wallMetaLevels.REPAIR_DRONE >= 3 ? 1 : 0,
    };

    const rifleLvl = skillLvl.RIFLE ?? 1;
    const cryoLvl = skillLvl.CRYO ?? 1;
    const thermoLvl = skillLvl.THERMO ?? 1;
    const electroLvl = skillLvl.ELECTRO ?? 1;
    const jeepLvl = skillLvl.JEEP ?? 1;
    const laserLvl = skillLvl.LASER ?? 1;

    return {
      time: 0,
      wallHp: startWall,
      maxWallHp: startWall,
      wallDamageReduction: derived.wallDamageReduction,
      critChance: derived.critChance,
      shieldBreakMult: hasGem('ELECTRO_SHIELD_BREAK') ? 1.6 : 1.0,
      ultChargeMult: hasGem('ULT_CHARGE_SPEED') ? 1.45 : 1.0,
      wallHitFlash: 0,

      // Structured 10-Wave State Machine
      waveIndex: 0, // 0..9
      waveSpawned: 0,
      waveBossSpawned: false,
      waveRestTimer: 1.6, // Brief calm intro before Wave 1 starts
      spawnTimer: 0.8,
      activeBossName: '攻城机械巨兽',

      level: 1,
      xp: 0,
      xpNeeded: 78, // Slower, more deliberate early leveling curve!
      kills: 0,
      barrelsDetonated: 0,
      ultCharge: 20,
      finished: false,

      unlockedSkills: unlocked,
      activeSynergies: new Set<SynergyId>(),
      wallLevels: initWall,

      // Core skills driven by Hero ATK + Permanent Skill Tree Levels + Milestones!
      rifleDamage: Math.round((34 + rifleLvl * 6) * atkFactor),
      rifleProjectiles: rifleLvl >= 6 ? 2 : 1, // Lv.6 Milestone!
      riflePierce: rifleLvl >= 3 ? 2 : 1, // Lv.3 Milestone!
      rifleFlame: false,
      rifleCd: 0,

      cryoDamage: Math.round((42 + cryoLvl * 8) * atkFactor),
      cryoCount: cryoLvl >= 3 ? 4 : 3, // Lv.3 Milestone!
      cryoFreezeBonus: cryoLvl >= 6 ? 0.8 : 0, // Lv.6 Milestone!
      cryoCd: 2.2,

      thermoDamage: Math.round((112 + thermoLvl * 18) * atkFactor),
      thermoRadius: thermoLvl >= 3 ? 0.2 : 0.165, // Lv.3 Milestone!
      thermoCount: 1,
      thermoCdMax: thermoLvl >= 6 ? 4.6 : 5.6, // Lv.6 Milestone!
      thermoCd: 2.8,

      electroDamage: Math.round((118 + electroLvl * 20) * atkFactor),
      electroCount: electroLvl >= 3 ? 3 : 2, // Lv.3 Milestone!
      electroCritBonus: electroLvl >= 6 ? 0.2 : 0, // Lv.6 Milestone!
      electroCd: 3.0,

      jeepDamage: Math.round((88 + jeepLvl * 16) * atkFactor),
      jeepHeavy: false,
      jeepKnockMult: jeepLvl >= 6 ? 1.4 : 1.0, // Lv.6 Milestone!
      jeepCdMax: jeepLvl >= 3 ? 7.2 : 8.4, // Lv.3 Milestone!
      jeepCd: 2.2,

      laserDamage: Math.round((36 + laserLvl * 7) * atkFactor),
      laserDuration: laserLvl >= 3 ? 3.2 : 2.6, // Lv.3 Milestone!
      laserBossMult: laserLvl >= 6 ? 1.3 : 1.0, // Lv.6 Milestone!
      laserCd: 3.0,

      // Modular wall timers (scaled by base wall mastery!)
      sentryCd: 0,
      sentryFlash: 0,
      sentryLeftAngle: -Math.PI / 2,
      sentryRightAngle: -Math.PI / 2,
      wallFlameCd: 3.5,
      repairCd: 4.5,
      shockTick: 0,

      // Visual state
      heroAimAngle: -Math.PI / 2,
      heroMuzzleFlash: 0,
      focusTarget: null as { x: number; y: number } | null,
      shakeTime: 0,
      shakeMag: 0,

      zombies: [] as BattleZombie[],
      hazards: [] as BattleHazard[],
      projectiles: [] as BattleProjectile[],
      jeeps: [] as ArmoredJeepEntity[],
      lasers: [] as LaserBeamEntity[],
      vfx: [] as BattleVfx[],
      floatingDmg: [] as FloatingDamage[],

      dpsMap: {
        RIFLE: 0,
        CRYO: 0,
        THERMO: 0,
        ELECTRO: 0,
        JEEP: 0,
        LASER: 0,
        WALL: 0,
        HAZARD: 0,
      } as Record<string, number>,
    };
  }, []);

  const simRef = useRef(createFreshSim());
  const flagsRef = useRef({ paused, speedMult, draftOpen: false });
  flagsRef.current = { paused, speedMult, draftOpen: draftCards !== null };

  useEffect(() => {
    const img = new Image();
    img.src = GEN2_ASSETS.battlefieldBg;
    bgImgRef.current = img;
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowAimHint(false), 3800);
    return () => window.clearTimeout(timer);
  }, [stage.id]);

  const flashWaveBanner = useCallback((text: string) => {
    setWaveBanner(text);
    window.setTimeout(() => {
      setWaveBanner((cur) => (cur === text ? null : cur));
    }, 2400);
  }, []);

  const restartRun = useCallback(() => {
    const curStage = stageRef.current;
    const fresh = createFreshSim();
    simRef.current = fresh;
    setPaused(false);
    setElapsedSec(0);
    setWaveNum(1);
    setWaveRemaining(curStage.waves[0]?.totalCount ?? 7);
    flashWaveBanner(`第 1 波 · ${curStage.waves[0]?.title ?? '先遣尸群'}`);
    setPhase('DUSK');
    setWallHp(fresh.maxWallHp);
    setLevel(1);
    setXpPct(0);
    setKills(0);
    setUltCharge(20);
    setDraftCards(null);
    setRefreshesLeft(2);
    setTakeAllLeft(1);
    setSynergyBanner(null);
    setActiveSynergiesUI([]);
    setUnlockedSkillsUI(Array.from(fresh.unlockedSkills));
    setWallLevelsUI({ ...fresh.wallLevels });
    setBossHud(null);
    setResult(null);
    setDoubleClaimed(false);
  }, [createFreshSim, flashWaveBanner]);

  useEffect(() => {
    restartRun();
  }, [stage.id, restartRun]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const sync = () => {
      const rect = el.getBoundingClientRect();
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      canvas.height = Math.max(400, Math.floor(rect.height * dpr));
      aspectRef.current = Math.max(1.1, rect.height / Math.max(1, rect.width));
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const checkNewSynergies = useCallback(() => {
    const sim = simRef.current;
    for (const syn of Object.values(SYNERGIES)) {
      const [a, b] = syn.requires;
      if (sim.unlockedSkills.has(a) && sim.unlockedSkills.has(b) && !sim.activeSynergies.has(syn.id)) {
        sim.activeSynergies.add(syn.id);
        setActiveSynergiesUI(Array.from(sim.activeSynergies));
        setSynergyBanner(syn.id);
        onLiveStat({ synergiesActivated: 1 });
        gameAudio.playVictory();
        window.setTimeout(() => {
          setSynergyBanner((cur) => (cur === syn.id ? null : cur));
        }, 2800);
      }
    }
  }, [onLiveStat]);

  const applyDraftCard = useCallback(
    (card: DraftCard, closeModal = true) => {
      const sim = simRef.current;
      gameAudio.playBuild();

      switch (card.effectKey) {
        case 'UNLOCK_CRYO':
          sim.unlockedSkills.add('CRYO');
          sim.cryoCd = 0.2;
          break;
        case 'UNLOCK_THERMO':
          sim.unlockedSkills.add('THERMO');
          sim.thermoCd = 0.2;
          break;
        case 'UNLOCK_ELECTRO':
          sim.unlockedSkills.add('ELECTRO');
          sim.electroCd = 0.2;
          break;
        case 'UNLOCK_JEEP':
          sim.unlockedSkills.add('JEEP');
          sim.jeepCd = 0.2;
          break;
        case 'UNLOCK_LASER':
          sim.unlockedSkills.add('LASER');
          sim.laserCd = 0.2;
          break;
        case 'RIFLE_MULTISHOT':
          sim.rifleProjectiles = Math.min(5, sim.rifleProjectiles + 1);
          break;
        case 'RIFLE_DAMAGE':
          sim.rifleDamage = Math.round(sim.rifleDamage * 1.45);
          sim.riflePierce += 1;
          break;
        case 'RIFLE_FLAME':
          sim.rifleFlame = true;
          break;
        case 'CRYO_FREEZE':
          sim.cryoCount += 2;
          sim.cryoFreezeBonus += 1.0;
          sim.cryoDamage = Math.round(sim.cryoDamage * 1.25);
          break;
        case 'THERMO_BLAST':
          sim.thermoDamage = Math.round(sim.thermoDamage * 1.55);
          sim.thermoRadius += 0.04;
          break;
        case 'THERMO_DOUBLE':
          sim.thermoCount += 1;
          break;
        case 'ELECTRO_SPLIT':
          sim.electroCount += 1;
          break;
        case 'ELECTRO_DAMAGE':
          sim.electroDamage = Math.round(sim.electroDamage * 1.65);
          break;
        case 'JEEP_HEAVY':
          sim.jeepHeavy = true;
          sim.jeepDamage = Math.round(sim.jeepDamage * 1.75);
          break;
        case 'JEEP_COOLDOWN':
          sim.jeepCdMax = Math.max(4.0, sim.jeepCdMax * 0.8);
          break;
        case 'LASER_DAMAGE':
          sim.laserDamage = Math.round(sim.laserDamage * 1.65);
          sim.laserDuration += 0.5;
          break;
        case 'WALL_SHOCK':
          sim.wallLevels.SHOCK_FENCE = Math.min(3, sim.wallLevels.SHOCK_FENCE + 1);
          onLiveStat({ wallModulesBuilt: 1 });
          break;
        case 'WALL_SENTRY':
          sim.wallLevels.SENTRY_TURRET = Math.min(3, sim.wallLevels.SENTRY_TURRET + 1);
          onLiveStat({ wallModulesBuilt: 1 });
          break;
        case 'WALL_FLAME':
          sim.wallLevels.WALL_FLAME = Math.min(3, sim.wallLevels.WALL_FLAME + 1);
          onLiveStat({ wallModulesBuilt: 1 });
          break;
        case 'WALL_REPAIR':
          sim.wallLevels.REPAIR_DRONE = Math.min(3, sim.wallLevels.REPAIR_DRONE + 1);
          sim.wallHp = Math.min(sim.maxWallHp, sim.wallHp + 350);
          onLiveStat({ wallModulesBuilt: 1 });
          break;
      }

      setUnlockedSkillsUI(Array.from(sim.unlockedSkills));
      setWallLevelsUI({ ...sim.wallLevels });
      checkNewSynergies();
      if (closeModal) setDraftCards(null);
    },
    [checkNewSynergies, onLiveStat]
  );

  const handleTakeAllDraft = () => {
    if (!draftCards || takeAllLeft <= 0) return;
    setTakeAllLeft((t) => Math.max(0, t - 1));
    draftCards.forEach((c) => applyDraftCard(c, false));
    setDraftCards(null);
  };

  const handleRefreshDraft = () => {
    if (refreshesLeft <= 0) return;
    gameAudio.playClick();
    const sim = simRef.current;
    setRefreshesLeft((r) => r - 1);
    setDraftCards(
      rollDraftCards(
        sim.unlockedSkills,
        progressRef.current.skillLevels,
        sim.wallLevels,
        sim.rifleFlame,
        sim.jeepHeavy
      )
    );
  };

  const finishBattle = useCallback(
    (victory: boolean) => {
      const sim = simRef.current;
      if (sim.finished) return;
      sim.finished = true;

      const hpRatio = sim.wallHp / Math.max(1, sim.maxWallHp);
      const perfect = victory && hpRatio >= 0.95;
      const stars = victory ? (hpRatio >= 0.9 ? 3 : hpRatio >= 0.5 ? 2 : 1) : 0;
      const wavesCleared = victory ? stage.waves.length : sim.waveIndex;

      let buildTitle = '铁壁防线指挥官';
      if (sim.activeSynergies.size >= 2) buildTitle = '元素终焉掌控者';
      else if (sim.activeSynergies.has('SUPERCONDUCT_CHAIN')) buildTitle = '超导雷暴领主';
      else if (sim.activeSynergies.has('SHATTER_NOVA')) buildTitle = '绝对零度射线师';
      else if (sim.activeSynergies.has('INFERNO_JEEP')) buildTitle = '烈焰装甲重骑兵';
      else if (Object.values(sim.wallLevels).reduce((a, b) => a + b, 0) >= 3)
        buildTitle = '钢铁要塞建筑师';

      const labels: Record<string, { name: string; color: string }> = {
        RIFLE: { name: '突击步枪', color: SKILL_META.RIFLE.color },
        CRYO: { name: '干冰弹 / 碎冰', color: SKILL_META.CRYO.color },
        THERMO: { name: '温压弹 / 爆燃', color: SKILL_META.THERMO.color },
        ELECTRO: { name: '电磁穿刺 / 雷链', color: SKILL_META.ELECTRO.color },
        JEEP: { name: '装甲战车', color: SKILL_META.JEEP.color },
        LASER: { name: '高能射线', color: SKILL_META.LASER.color },
        WALL: { name: '城墙防御模块', color: '#4ADE80' },
        HAZARD: { name: '战场油桶/电箱', color: '#F43F5E' },
      };

      const dpsBreakdown: DpsEntry[] = Object.entries(sim.dpsMap)
        .filter(([, dmg]) => dmg > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([key, totalDamage]) => ({
          key,
          name: labels[key]?.name ?? key,
          color: labels[key]?.color ?? '#F59E0B',
          totalDamage: Math.round(totalDamage),
        }));

      const progressRatio = Math.max(0.2, wavesCleared / stage.waves.length);
      const earnedGold = victory
        ? Math.round(stage.rewardGold * (0.85 + stars * 0.15) + sim.kills * 2)
        : Math.round(stage.rewardGold * progressRatio * 0.55);
      const earnedBlueprints = victory
        ? stage.rewardBlueprints + stars * 2
        : Math.max(2, Math.round(stage.rewardBlueprints * progressRatio * 0.5));
      const earnedManuals = victory
        ? stage.rewardManuals + stars * 2
        : Math.max(2, Math.round(stage.rewardManuals * progressRatio * 0.5));
      const earnedGems = victory
        ? stage.rewardGems + stars * 10
        : Math.max(5, Math.round(stage.rewardGems * progressRatio * 0.4));

      // Chance to drop an unowned Tactical Gem on Victory!
      let droppedGemId: string | undefined;
      if (victory) {
        const unowned = TACTICAL_GEMS.filter(
          (g) => !progressRef.current.ownedGemIds.includes(g.id)
        );
        if (unowned.length > 0) {
          droppedGemId = unowned[0].id;
        }
      }

      const curStage = stageRef.current;
      const res: BattleResult = {
        victory,
        perfect,
        stars,
        wavesCleared,
        totalWaves: curStage.waves.length,
        durationSec: Math.max(1, Math.round(sim.time)),
        kills: sim.kills,
        remainingWallHp: Math.max(0, Math.round(sim.wallHp)),
        maxWallHp: sim.maxWallHp,
        buildTitle,
        synergiesTriggered: Array.from(sim.activeSynergies),
        dpsBreakdown,
        earnedGold,
        earnedBlueprints,
        earnedManuals,
        earnedGems,
        droppedGemId,
      };

      if (victory) gameAudio.playVictory();
      else gameAudio.playAlarm();

      setResult(res);
      onComplete(curStage.id, res);
    },
    [onComplete, stage]
  );

  const handleCastUltimate = () => {
    const sim = simRef.current;
    if (sim.ultCharge < 100 || sim.finished || paused || draftCards) return;

    sim.ultCharge = 0;
    setUltCharge(0);
    gameAudio.playExplosion(true);
    sim.shakeMag = 14;
    sim.shakeTime = 0.45;

    [
      { x: 0.36, y: 0.44 },
      { x: 0.64, y: 0.52 },
      { x: 0.5, y: 0.62 },
    ].forEach((pt) => {
      sim.vfx.push({
        id: uid('ult'),
        kind: 'ORBITAL_STRIKE',
        x: pt.x,
        y: pt.y,
        radius: 0.34,
        age: 0,
        duration: 0.7,
        color: '#F97316',
      });
    });

    const ultDmg = Math.round((340 + heroStats.totalAtk * 3.2) * stage.elementModifiers.FIRE);
    for (const z of sim.zombies) {
      if (z.dead) continue;
      z.shieldHp = 0;
      z.hp -= ultDmg;
      z.hitFlash = 0.14;
      z.knockbackVy = -0.22;
      sim.dpsMap.THERMO += ultDmg;
      sim.floatingDmg.push({
        id: uid('fd'),
        x: z.x,
        y: z.y - 0.03,
        text: `核爆 ${ultDmg}!`,
        color: '#FDE047',
        tier: 'SYNERGY',
        age: 0,
        duration: 0.9,
      });
      if (z.hp <= 0) {
        z.dead = true;
        sim.kills += 1;
        sim.xp += z.type === 'SIEGE_BOSS' ? 140 : 12;
      }
    }
  };

  // Main 60fps simulation loop with deliberate 10-wave pacing
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;

    const addShake = (mag: number, dur: number) => {
      const sim = simRef.current;
      sim.shakeMag = Math.max(sim.shakeMag, mag);
      sim.shakeTime = Math.max(sim.shakeTime, dur);
    };

    const getElementMult = (element: 'FIRE' | 'ICE' | 'ELECTRIC' | 'PHYSICAL') => {
      return stage.elementModifiers[element] ?? 1.0;
    };

    const damageZombie = (
      z: BattleZombie,
      rawDmg: number,
      sourceKey: string,
      element: 'FIRE' | 'ICE' | 'ELECTRIC' | 'PHYSICAL',
      opts?: {
        ignoreShield?: boolean;
        critBonus?: number;
        tierOverride?: 'NORMAL' | 'CRIT' | 'SYNERGY';
        prefix?: string;
        color?: string;
        knockback?: number;
      }
    ) => {
      if (z.dead) return;
      const sim = simRef.current;
      const elemMult = getElementMult(element);
      const isCrit = Math.random() < sim.critChance + (opts?.critBonus ?? 0);
      let dmg = Math.round(rawDmg * elemMult * (isCrit ? 1.6 : 1.0));

      // Riot Shield & Boss Armor mechanic
      if (z.shieldHp > 0 && !opts?.ignoreShield) {
        const absorbed = Math.min(z.shieldHp, Math.round(dmg * 0.72 * sim.shieldBreakMult));
        z.shieldHp -= absorbed;
        dmg = Math.max(4, Math.round(dmg * 0.35));
      } else if (z.shieldHp > 0 && opts?.ignoreShield) {
        z.shieldHp = Math.max(0, z.shieldHp - Math.round(dmg * 1.45 * sim.shieldBreakMult));
      }

      z.hp -= dmg;
      z.hitFlash = 0.08;
      if (opts?.knockback) {
        z.knockbackVy = Math.min(z.knockbackVy, -opts.knockback);
      }

      sim.dpsMap[sourceKey] = (sim.dpsMap[sourceKey] ?? 0) + dmg;

      // Stage elemental feedback tag!
      let prefix = opts?.prefix;
      let color = opts?.color ?? (isCrit ? '#FDE047' : '#F8FAFC');
      if (!prefix && elemMult >= 1.25 && isCrit) {
        prefix = '克制!';
        color = '#67E8F9';
      } else if (!prefix && elemMult <= 0.8 && Math.random() < 0.25) {
        prefix = '抗性';
        color = '#94A3B8';
      }

      const tier = opts?.tierOverride ?? (isCrit ? 'CRIT' : 'NORMAL');
      if (tier !== 'NORMAL' || sim.floatingDmg.length < 24) {
        sim.floatingDmg.push({
          id: uid('fd'),
          x: z.x + (Math.random() - 0.5) * 0.04,
          y: z.y - 0.025,
          text: prefix ? `${prefix} ${dmg}` : isCrit ? `${dmg}!` : `${dmg}`,
          color,
          tier,
          age: 0,
          duration: tier === 'SYNERGY' ? 0.95 : tier === 'CRIT' ? 0.68 : 0.48,
        });
      }

      if (z.hp <= 0) {
        z.dead = true;
        sim.kills += 1;
        sim.ultCharge = Math.min(
          100,
          sim.ultCharge + (z.type === 'SIEGE_BOSS' ? 45 : 3.2) * sim.ultChargeMult
        );
        sim.xp += z.type === 'SIEGE_BOSS' ? 160 : z.type === 'RIOT_SHIELD' ? 18 : 13;

        // Stage 2 Acid Pool visual on FAT_BILE death!
        if (stage.weather === 'ACID_RAIN' && z.type === 'FAT_BILE') {
          sim.vfx.push({
            id: uid('ac'),
            kind: 'ACID_POOL',
            x: z.x,
            y: z.y,
            radius: 0.08,
            age: 0,
            duration: 2.5,
            color: '#4ADE80',
          });
        }

        if (z.type === 'BOMBER') {
          gameAudio.playExplosion(false);
          addShake(6, 0.2);
          sim.vfx.push({
            id: uid('fx'),
            kind: 'EXPLOSION',
            x: z.x,
            y: z.y,
            radius: 0.17,
            age: 0,
            duration: 0.42,
            color: '#EF4444',
          });
          for (const other of sim.zombies) {
            if (other.dead || other.id === z.id) continue;
            if (Math.hypot(other.x - z.x, (other.y - z.y) * 1.7) < 0.18) {
              damageZombie(other, 145 * stage.enemyScale, 'HAZARD', 'FIRE', {
                ignoreShield: true,
                tierOverride: 'CRIT',
                prefix: '殉爆',
                color: '#FB923C',
                knockback: 0.13,
              });
            }
          }
        }
      }
    };

    const detonateHazard = (hz: BattleHazard) => {
      if (hz.exploded) return;
      hz.exploded = true;
      const sim = simRef.current;
      sim.barrelsDetonated += 1;
      onLiveStat({ barrelsDetonated: 1 });
      addShake(9, 0.28);

      const isOil = hz.kind === 'OIL_BARREL';
      if (isOil) {
        gameAudio.playExplosion(true);
        sim.vfx.push({
          id: uid('fx'),
          kind: 'EXPLOSION',
          x: hz.x,
          y: hz.y,
          radius: 0.25,
          age: 0,
          duration: 0.55,
          color: '#EF4444',
        });
        sim.vfx.push({
          id: uid('fx'),
          kind: 'FIRE_PATCH',
          x: hz.x,
          y: hz.y,
          radius: 0.2,
          age: 0,
          duration: 3.5,
          color: '#F97316',
        });
      } else {
        gameAudio.playRailgun();
        sim.vfx.push({
          id: uid('fx'),
          kind: 'ICE_NOVA',
          x: hz.x,
          y: hz.y,
          radius: 0.28,
          age: 0,
          duration: 0.5,
          color: '#38BDF8',
        });
      }

      const blastDmg = Math.round((isOil ? 270 : 210) * stage.enemyScale);
      for (const z of sim.zombies) {
        if (z.dead) continue;
        if (Math.hypot(z.x - hz.x, (z.y - hz.y) * 1.65) <= 0.28) {
          if (isOil) z.burnTimer = Math.max(z.burnTimer, 3.5);
          else {
            z.freezeTimer = Math.max(z.freezeTimer, 3.0);
            z.shockTimer = Math.max(z.shockTimer, 3.0);
          }
          damageZombie(z, blastDmg, 'HAZARD', isOil ? 'FIRE' : 'ELECTRIC', {
            ignoreShield: true,
            tierOverride: 'SYNERGY',
            prefix: isOil ? '油桶爆破!' : '高压麻痹!',
            color: isOil ? '#FDE047' : '#7DD3FC',
            knockback: isOil ? 0.2 : 0.08,
          });
        }
      }
    };

    const pickWeightedZombie = (weights: Partial<Record<ZombieArchetype, number>>): ZombieArchetype => {
      const entries = Object.entries(weights) as [ZombieArchetype, number][];
      const total = entries.reduce((sum, [, w]) => sum + w, 0);
      let r = Math.random() * total;
      for (const [k, w] of entries) {
        r -= w;
        if (r <= 0) return k;
      }
      return 'RUNNER';
    };

    const spawnZombie = (type: ZombieArchetype, waveNumber: number) => {
      const sim = simRef.current;
      const bounds = roadBoundsAtY(TUNNEL_Y + 0.02);
      const x =
        type === 'SIEGE_BOSS'
          ? 0.5
          : bounds.left + 0.06 + Math.random() * (bounds.right - bounds.left - 0.12);
      const waveScale = (1 + (waveNumber - 1) * 0.22) * stage.enemyScale;

      // Weighty, menacing zombie horde speeds + tough HP for genuine battlefield pressure
      const base: Record<
        ZombieArchetype,
        { hp: number; shield: number; speed: number; radius: number }
      > = {
        RUNNER: { hp: 195, shield: 0, speed: 0.032, radius: 0.032 },
        FAT_BILE: { hp: 520, shield: 0, speed: 0.02, radius: 0.046 },
        RIOT_SHIELD: { hp: 460, shield: 420, speed: 0.021, radius: 0.042 },
        BOMBER: { hp: 290, shield: 0, speed: 0.028, radius: 0.035 },
        SIEGE_BOSS: { hp: 6200, shield: 1900, speed: 0.014, radius: 0.078 },
      };
      const cfg = base[type];
      const maxHp = Math.round(cfg.hp * waveScale);
      const maxShield = Math.round(cfg.shield * waveScale);

      sim.zombies.push({
        id: uid('z'),
        type,
        x,
        y: TUNNEL_Y,
        hp: maxHp,
        maxHp,
        shieldHp: maxShield,
        maxShieldHp: maxShield,
        speed: cfg.speed,
        radius: cfg.radius,
        walkPhase: Math.random() * Math.PI * 2,
        hitFlash: 0,
        chillTimer: 0,
        freezeTimer: 0,
        burnTimer: 0,
        shockTimer: 0,
        knockbackVy: 0,
        knockbackVx: 0,
        attackCooldown: 0,
        dead: false,
      });
    };

    const spawnStageHazard = (kind: 'OIL_BARREL' | 'EMP_CELL') => {
      const sim = simRef.current;
      if (sim.hazards.filter((h) => !h.exploded).length >= 2) return;
      // Place interactive road hazards inside the mid-field engagement zone (y = 0.50..0.70)
      const hy = 0.5 + Math.random() * 0.2;
      const b = roadBoundsAtY(hy);
      const hx = b.left + 0.09 + Math.random() * (b.right - b.left - 0.18);
      sim.hazards.push({
        id: uid('hz'),
        kind,
        x: hx,
        y: hy,
        hp: 90,
        maxHp: 90,
        spawnAnim: 0,
        hitFlash: 0,
        exploded: false,
      });
    };

    // Distinct per-weapon firing ranges (zombies emerge cleanly from tunnel before entering kill zones!)
    const RANGE_MIN_Y = {
      LASER: 0.36,   // Long-range sniper laser
      THERMO: 0.4,   // Medium-long artillery bomb
      ELECTRO: 0.44, // Mid-field tactical lightning
      RIFLE: 0.48,   // Mid-range main assault rifle (main Fire Line)
      CRYO: 0.54,    // Medium-close cryo spread
      SENTRY: 0.56,  // Close-mid perimeter turrets
      JEEP: 0.46,    // Armored jeep sweep trigger
    } as const;

    const getPriorityTarget = (minY: number) => {
      const sim = simRef.current;
      if (sim.focusTarget) {
        let bestHz: BattleHazard | null = null;
        let bestHzDist = 0.11;
        for (const hz of sim.hazards) {
          if (hz.exploded || hz.y < minY) continue;
          const d = Math.hypot(hz.x - sim.focusTarget.x, hz.y - sim.focusTarget.y);
          if (d < bestHzDist) {
            bestHzDist = d;
            bestHz = hz;
          }
        }
        if (bestHz) return { x: bestHz.x, y: bestHz.y, hazard: bestHz, zombie: null };

        let bestZ: BattleZombie | null = null;
        let bestDist = 0.22;
        for (const z of sim.zombies) {
          if (z.dead || z.y < minY) continue;
          const d = Math.hypot(z.x - sim.focusTarget.x, z.y - sim.focusTarget.y);
          if (d < bestDist) {
            bestDist = d;
            bestZ = z;
          }
        }
        if (bestZ) return { x: bestZ.x, y: bestZ.y, hazard: null, zombie: bestZ };
        if (sim.focusTarget.y >= minY) {
          return { x: sim.focusTarget.x, y: sim.focusTarget.y, hazard: null, zombie: null };
        }
      }

      let closest: BattleZombie | null = null;
      let maxY = -1;
      for (const z of sim.zombies) {
        if (z.dead || z.y < minY) continue;
        if (z.y > maxY) {
          maxY = z.y;
          closest = z;
        }
      }
      if (closest) return { x: closest.x, y: closest.y, hazard: null, zombie: closest };
      return null;
    };

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const sim = simRef.current;
      const { paused: isPaused, speedMult: speed, draftOpen } = flagsRef.current;

      const curWaveCfg = stage.waves[Math.min(stage.waves.length - 1, sim.waveIndex)];
      const activeBoss = sim.zombies.find((z) => !z.dead && z.type === 'SIEGE_BOSS');
      const curPhase: TimePhase = activeBoss
        ? 'RED_ALERT'
        : sim.waveIndex >= 8
        ? 'DAWN'
        : sim.waveIndex >= 4
        ? 'MIDNIGHT'
        : 'DUSK';

      if (!isPaused && !draftOpen && !sim.finished) {
        const dt = rawDt * speed;
        sim.time += dt;

        if (sim.shakeTime > 0) sim.shakeTime = Math.max(0, sim.shakeTime - rawDt);
        if (sim.wallHitFlash > 0) sim.wallHitFlash = Math.max(0, sim.wallHitFlash - rawDt);
        if (sim.heroMuzzleFlash > 0) sim.heroMuzzleFlash = Math.max(0, sim.heroMuzzleFlash - rawDt * 12);
        if (sim.sentryFlash > 0) sim.sentryFlash = Math.max(0, sim.sentryFlash - rawDt * 12);

        // STRUCTURED 10-WAVE SPAWNER
        if (sim.waveRestTimer > 0) {
          sim.waveRestTimer -= dt;
          if (sim.waveRestTimer <= 0 && curWaveCfg.hazardKind) {
            spawnStageHazard(curWaveCfg.hazardKind);
          }
        } else {
          // Spawn Boss if configured for this wave (Wave 5 or 10)
          if (curWaveCfg.spawnBoss && !sim.waveBossSpawned && sim.waveSpawned >= 2) {
            sim.waveBossSpawned = true;
            sim.activeBossName = curWaveCfg.bossName ?? '攻城机械巨兽';
            gameAudio.playAlarm();
            addShake(9, 0.35);
            spawnZombie('SIEGE_BOSS', curWaveCfg.wave);
          }

          if (sim.waveSpawned < curWaveCfg.totalCount) {
            sim.spawnTimer -= dt;
            if (sim.spawnTimer <= 0) {
              sim.spawnTimer = curWaveCfg.spawnInterval;
              const remainingToSpawn = curWaveCfg.totalCount - sim.waveSpawned;
              // From Wave 3 onward, occasionally surge twin-packs out of the tunnel for true horde pressure!
              const burst =
                curWaveCfg.wave >= 3 && remainingToSpawn >= 2 && Math.random() < 0.36 ? 2 : 1;
              for (let b = 0; b < burst; b++) {
                sim.waveSpawned += 1;
                const zType = pickWeightedZombie(curWaveCfg.weights);
                spawnZombie(zType, curWaveCfg.wave);
              }
            }
          } else {
            // Check if current wave is fully cleared!
            const alive = sim.zombies.filter((z) => !z.dead).length;
            if (alive === 0) {
              if (sim.waveIndex + 1 >= stage.waves.length) {
                finishBattle(true);
              } else {
                sim.waveIndex += 1;
                sim.waveSpawned = 0;
                sim.waveBossSpawned = false;
                sim.waveRestTimer = 2.6; // Deliberate breather between waves!
                const nextW = stage.waves[sim.waveIndex];
                setWaveNum(nextW.wave);
                flashWaveBanner(`第 ${nextW.wave} 波 · ${nextW.title}`);
                gameAudio.playCoin();
              }
            }
          }
        }

        // Level-up check -> Roguelike 3-Choose-1 Draft
        if (sim.xp >= sim.xpNeeded && !sim.finished) {
          sim.xp -= sim.xpNeeded;
          sim.level += 1;
          sim.xpNeeded = Math.round(sim.xpNeeded * 1.28 + 26);
          setLevel(sim.level);
          setDraftCards(
            rollDraftCards(
              sim.unlockedSkills,
              progressRef.current.skillLevels,
              sim.wallLevels,
              sim.rifleFlame,
              sim.jeepHeavy
            )
          );
        }

        // 1. HERO ASSAULT RIFLE (Aspect-accurate screen aiming + exact gun barrel muzzle origin!)
        const aspect = aspectRef.current;
        const heroPivotX = 0.5 + 9 / 420;
        const heroPivotY = WALL_Y - 21 / 420 / aspect;

        sim.rifleCd -= dt;
        const rifleTarget = getPriorityTarget(RANGE_MIN_Y.RIFLE);
        const trackTarget = rifleTarget ?? getPriorityTarget(TUNNEL_Y);
        if (trackTarget) {
          sim.heroAimAngle = Math.atan2(
            (trackTarget.y - 0.012 - heroPivotY) * aspect,
            trackTarget.x - heroPivotX
          );
        }

        const heroMuzzleX = heroPivotX + Math.cos(sim.heroAimAngle) * (36 / 420);
        const heroMuzzleY = heroPivotY + (Math.sin(sim.heroAimAngle) * (36 / 420)) / aspect;

        if (rifleTarget) {
          if (sim.rifleCd <= 0) {
            sim.rifleCd = 0.32;
            sim.heroMuzzleFlash = 1;
            gameAudio.playGatling();
            const count = sim.rifleProjectiles;
            const spread = 0.085;
            const bulletSpd = 1.65;
            for (let i = 0; i < count; i++) {
              const offset = (i - (count - 1) / 2) * spread;
              const ang = sim.heroAimAngle + offset;
              sim.projectiles.push({
                id: uid('pr'),
                source: 'RIFLE',
                x: heroMuzzleX,
                y: heroMuzzleY,
                vx: Math.cos(ang) * bulletSpd,
                vy: (Math.sin(ang) * bulletSpd) / aspect,
                damage: sim.rifleDamage,
                radius: 0.024,
                pierce: sim.riflePierce,
                hitIds: new Set(),
                isFlame: sim.rifleFlame,
                life: 1.2,
                distTraveled: 0,
                maxRange: 0.42,
              });
            }
          }
        }

        // 2. CRYO SHELL (Medium-close crowd control spread from Hero weapon muzzle)
        if (sim.unlockedSkills.has('CRYO')) {
          sim.cryoCd -= dt;
          const cryoTarget = getPriorityTarget(RANGE_MIN_Y.CRYO);
          if (sim.cryoCd <= 0 && cryoTarget) {
            sim.cryoCd = 3.8;
            sim.heroMuzzleFlash = Math.max(sim.heroMuzzleFlash, 0.85);
            gameAudio.playCryo();
            const baseAng = Math.atan2(
              (cryoTarget.y - 0.012 - heroPivotY) * aspect,
              cryoTarget.x - heroPivotX
            );
            const cryoSpd = 1.28;
            for (let i = 0; i < sim.cryoCount; i++) {
              const offset = (i - (sim.cryoCount - 1) / 2) * 0.125;
              const ang = baseAng + offset;
              sim.projectiles.push({
                id: uid('cr'),
                source: 'CRYO',
                x: heroMuzzleX,
                y: heroMuzzleY,
                vx: Math.cos(ang) * cryoSpd,
                vy: (Math.sin(ang) * cryoSpd) / aspect,
                damage: sim.cryoDamage,
                radius: 0.032,
                pierce: 2,
                hitIds: new Set(),
                isCryo: true,
                life: 1.2,
                distTraveled: 0,
                maxRange: 0.36,
              });
            }
          }
        }

        // 3. THERMOBARIC BOMB (Medium-long incendiary shell from Hero launcher)
        if (sim.unlockedSkills.has('THERMO')) {
          sim.thermoCd -= dt;
          const thermoTarget = getPriorityTarget(RANGE_MIN_Y.THERMO);
          if (sim.thermoCd <= 0 && thermoTarget) {
            sim.thermoCd = sim.thermoCdMax;
            sim.heroMuzzleFlash = 1;
            gameAudio.playMortarLaunch();
            const thermoSpd = 1.08;
            for (let i = 0; i < sim.thermoCount; i++) {
              const jitterX = i === 0 ? 0 : (Math.random() - 0.5) * 0.15;
              const ang = Math.atan2(
                (thermoTarget.y - 0.01 - heroPivotY) * aspect,
                thermoTarget.x + jitterX - heroPivotX
              );
              sim.projectiles.push({
                id: uid('th'),
                source: 'THERMO',
                x: heroMuzzleX,
                y: heroMuzzleY,
                vx: Math.cos(ang) * thermoSpd,
                vy: (Math.sin(ang) * thermoSpd) / aspect,
                damage: sim.thermoDamage,
                radius: 0.035,
                pierce: 1,
                hitIds: new Set(),
                isThermo: true,
                life: 1.5,
                distTraveled: 0,
                maxRange: 0.5,
              });
            }
          }
        }

        // 4. ELECTRO PIERCE (Mid-field high-voltage strikes + SUPERCONDUCT CHAIN SYNERGY!)
        if (sim.unlockedSkills.has('ELECTRO')) {
          sim.electroCd -= dt;
          if (sim.electroCd <= 0) {
            const alive = sim.zombies.filter((z) => !z.dead && z.y >= RANGE_MIN_Y.ELECTRO);
            if (alive.length > 0) {
              sim.electroCd = 4.0;
              gameAudio.playRailgun();
              const targets = [...alive].sort(() => Math.random() - 0.5).slice(0, sim.electroCount);
              for (const t of targets) {
                t.shockTimer = Math.max(t.shockTimer, 1.5);
                sim.vfx.push({
                  id: uid('lt'),
                  kind: 'LIGHTNING_BOLT',
                  x: t.x,
                  y: t.y,
                  radius: 1,
                  age: 0,
                  duration: 0.36,
                  color: '#818CF8',
                });
                damageZombie(t, sim.electroDamage, 'ELECTRO', 'ELECTRIC', {
                  ignoreShield: true,
                  critBonus: sim.electroCritBonus,
                });

                if (
                  sim.activeSynergies.has('SUPERCONDUCT_CHAIN') &&
                  (t.chillTimer > 0 || t.freezeTimer > 0)
                ) {
                  let prev = t;
                  const chained = new Set<string>([t.id]);
                  for (let hop = 0; hop < 4; hop++) {
                    const next = sim.zombies.find(
                      (cand) =>
                        !cand.dead &&
                        !chained.has(cand.id) &&
                        Math.hypot(cand.x - prev.x, cand.y - prev.y) < 0.25
                    );
                    if (!next) break;
                    chained.add(next.id);
                    next.shockTimer = 1.6;
                    sim.vfx.push({
                      id: uid('arc'),
                      kind: 'CHAIN_ARC',
                      x: prev.x,
                      y: prev.y - 0.02,
                      x2: next.x,
                      y2: next.y - 0.02,
                      radius: 1,
                      age: 0,
                      duration: 0.34,
                      color: '#C4B5FD',
                    });
                    damageZombie(next, Math.round(sim.electroDamage * 1.15), 'ELECTRO', 'ELECTRIC', {
                      ignoreShield: true,
                      tierOverride: 'SYNERGY',
                      prefix: '超导雷链!',
                      color: '#C4B5FD',
                    });
                    prev = next;
                  }
                }
              }
            }
          }
        }

        // 5. ARMORED JEEP (Dispatches when enemies push into mid-field!)
        if (sim.unlockedSkills.has('JEEP')) {
          sim.jeepCd -= dt;
          const jeepThreat = sim.zombies.some((z) => !z.dead && z.y >= RANGE_MIN_Y.JEEP);
          if (sim.jeepCd <= 0 && jeepThreat) {
            sim.jeepCd = sim.jeepCdMax;
            gameAudio.playMortarLaunch();
            const laneX = 0.32 + Math.random() * 0.36;
            sim.jeeps.push({
              id: uid('jp'),
              x: laneX,
              y: WALL_Y - 0.02,
              vy: sim.jeepHeavy ? -0.25 : -0.22,
              width: sim.jeepHeavy ? 0.14 : 0.105,
              damage: sim.jeepDamage,
              heavy: sim.jeepHeavy,
              inferno: sim.activeSynergies.has('INFERNO_JEEP'),
              hitCooldowns: new Map(),
              trailTimer: 0,
            });
          }
        }

        // 6. HIGH-ENERGY LASER (Emits directly from the Hovering Tactical Drone optical lens!)
        if (sim.unlockedSkills.has('LASER')) {
          sim.laserCd -= dt;
          const laserTarget = getPriorityTarget(RANGE_MIN_Y.LASER);
          if (sim.laserCd <= 0 && laserTarget) {
            sim.laserCd = 6.0;
            gameAudio.playRailgun();
            sim.lasers.push({
              id: uid('ls'),
              startX: 0.68,
              startY: WALL_Y - 30 / 420 / aspect,
              targetX: laserTarget.x,
              targetY: laserTarget.y - 0.015,
              targetId: laserTarget.zombie?.id ?? null,
              damagePerTick: sim.laserDamage,
              tickTimer: 0,
              life: sim.laserDuration,
              maxLife: sim.laserDuration,
            });
          }
        }

        // 7. MODULAR FORTRESS WALL AUTOMATION (Exact twin-barrel tips + aspect-correct aim!)
        const wallMeta = progressRef.current.wallMetaLevels;
        const sentryTarget = getPriorityTarget(RANGE_MIN_Y.SENTRY);
        const sentryPivotY = WALL_Y - 2 / 420 / aspect;
        if (sim.wallLevels.SENTRY_TURRET > 0 && sentryTarget) {
          sim.sentryLeftAngle = Math.atan2(
            (sentryTarget.y - 0.012 - sentryPivotY) * aspect,
            sentryTarget.x - 0.22
          );
          sim.sentryRightAngle = Math.atan2(
            (sentryTarget.y - 0.012 - sentryPivotY) * aspect,
            sentryTarget.x - 0.78
          );
          sim.sentryCd -= dt;
          if (sim.sentryCd <= 0) {
            sim.sentryCd = Math.max(0.28, 0.56 - sim.wallLevels.SENTRY_TURRET * 0.08);
            sim.sentryFlash = 1;
            const dmg = Math.round((26 + sim.wallLevels.SENTRY_TURRET * 18) * (1 + wallMeta.SENTRY_TURRET * 0.14));
            const sentrySpd = 1.62;
            [
              { sx: 0.22, ang: sim.sentryLeftAngle },
              { sx: 0.78, ang: sim.sentryRightAngle },
            ].forEach(({ sx, ang }) => {
              const tipX = sx + Math.cos(ang) * (21 / 420);
              const tipY = sentryPivotY + (Math.sin(ang) * (21 / 420)) / aspect;
              sim.projectiles.push({
                id: uid('sn'),
                source: 'SENTRY',
                x: tipX,
                y: tipY,
                vx: Math.cos(ang) * sentrySpd,
                vy: (Math.sin(ang) * sentrySpd) / aspect,
                damage: dmg,
                radius: 0.022,
                pierce: 1,
                hitIds: new Set(),
                life: 1.0,
                distTraveled: 0,
                maxRange: 0.34,
              });
            });
          }
        }

        if (sim.wallLevels.WALL_FLAME > 0) {
          sim.wallFlameCd -= dt;
          const nearWall = sim.zombies.some((z) => !z.dead && z.y > 0.68);
          if (sim.wallFlameCd <= 0 && nearWall) {
            sim.wallFlameCd = Math.max(2.8, 4.8 - sim.wallLevels.WALL_FLAME * 0.55);
            [0.34, 0.66].forEach((nx) => {
              sim.vfx.push({
                id: uid('wf'),
                kind: 'WALL_FLAME_JET',
                x: nx,
                y: WALL_Y - 0.02,
                radius: 0.2,
                age: 0,
                duration: 0.55,
                color: '#F97316',
              });
            });
            const fdmg = Math.round((65 + sim.wallLevels.WALL_FLAME * 45) * (1 + wallMeta.WALL_FLAME * 0.15));
            for (const z of sim.zombies) {
              if (!z.dead && z.y > 0.64) {
                z.burnTimer = Math.max(z.burnTimer, 3.0);
                damageZombie(z, fdmg, 'WALL', 'FIRE', { ignoreShield: true, knockback: 0.1 });
              }
            }
          }
        }

        if (sim.wallLevels.REPAIR_DRONE > 0) {
          sim.repairCd -= dt;
          if (sim.repairCd <= 0 && sim.wallHp < sim.maxWallHp) {
            sim.repairCd = 4.0;
            const heal = Math.round((85 + sim.wallLevels.REPAIR_DRONE * 55) * (1 + wallMeta.REPAIR_DRONE * 0.15));
            sim.wallHp = Math.min(sim.maxWallHp, sim.wallHp + heal);
            sim.vfx.push({
              id: uid('rp'),
              kind: 'REPAIR_BEAM',
              x: 0.68,
              y: WALL_Y - 30 / 420 / aspect,
              x2: 0.5,
              y2: WALL_Y,
              radius: 1,
              age: 0,
              duration: 0.45,
              color: '#4ADE80',
            });
          }
        }

        if (sim.wallLevels.SHOCK_FENCE > 0) {
          sim.shockTick -= dt;
          if (sim.shockTick <= 0) {
            sim.shockTick = 0.72;
            const sdmg = Math.round((24 + sim.wallLevels.SHOCK_FENCE * 22) * (1 + wallMeta.SHOCK_FENCE * 0.15));
            for (const z of sim.zombies) {
              if (!z.dead && z.y >= WALL_Y - 0.075) {
                z.shockTimer = Math.max(z.shockTimer, 0.9);
                z.chillTimer = Math.max(z.chillTimer, 1.2);
                damageZombie(z, sdmg, 'WALL', 'ELECTRIC', { ignoreShield: true });
              }
            }
          }
        }

        // UPDATE HAZARDS
        for (const hz of sim.hazards) {
          if (hz.exploded) continue;
          if (hz.spawnAnim < 1) hz.spawnAnim = Math.min(1, hz.spawnAnim + rawDt * 4);
          if (hz.hitFlash > 0) hz.hitFlash = Math.max(0, hz.hitFlash - rawDt);
        }

        // UPDATE PROJECTILES (Enforce per-weapon ballistic maxRange!)
        for (let i = sim.projectiles.length - 1; i >= 0; i--) {
          const p = sim.projectiles[i];
          const stepX = p.vx * dt;
          const stepY = p.vy * dt;
          p.x += stepX;
          p.y += stepY;
          p.distTraveled = (p.distTraveled ?? 0) + Math.hypot(stepX / aspect, stepY);
          p.life -= dt;
          const outOfRange = p.maxRange !== undefined && p.distTraveled >= p.maxRange;
          if (outOfRange || p.life <= 0 || p.y < 0.26 || p.x < 0.05 || p.x > 0.95) {
            if (outOfRange && p.isThermo) {
              // Thermo mortar airbursts at max range
              gameAudio.playExplosion(false);
              addShake(4, 0.14);
              sim.vfx.push({
                id: uid('ex'),
                kind: 'EXPLOSION',
                x: p.x,
                y: p.y,
                radius: sim.thermoRadius,
                age: 0,
                duration: 0.42,
                color: '#F97316',
              });
              for (const oz of sim.zombies) {
                if (oz.dead) continue;
                if (Math.hypot(oz.x - p.x, (oz.y - p.y) * 1.65) <= sim.thermoRadius) {
                  oz.burnTimer = Math.max(oz.burnTimer, 2.5);
                  damageZombie(oz, p.damage, 'THERMO', 'FIRE', {
                    ignoreShield: true,
                    knockback: 0.1,
                  });
                }
              }
            }
            sim.projectiles.splice(i, 1);
            continue;
          }

          let consumed = false;
          for (const hz of sim.hazards) {
            if (hz.exploded) continue;
            if (Math.hypot(hz.x - p.x, (hz.y - p.y) * 1.65) < 0.048) {
              hz.hp -= p.damage;
              hz.hitFlash = 0.08;
              if (hz.hp <= 0) detonateHazard(hz);
              p.pierce -= 1;
              if (p.pierce <= 0) {
                consumed = true;
                break;
              }
            }
          }
          if (consumed) {
            sim.projectiles.splice(i, 1);
            continue;
          }

          for (const z of sim.zombies) {
            if (z.dead || p.hitIds.has(z.id)) continue;
            if (Math.hypot(z.x - p.x, (z.y - p.y) * 1.65) < z.radius + p.radius) {
              p.hitIds.add(z.id);
              if (p.isThermo) {
                gameAudio.playExplosion(false);
                addShake(5, 0.18);
                sim.vfx.push({
                  id: uid('ex'),
                  kind: 'EXPLOSION',
                  x: p.x,
                  y: p.y,
                  radius: sim.thermoRadius,
                  age: 0,
                  duration: 0.44,
                  color: '#F97316',
                });
                for (const oz of sim.zombies) {
                  if (oz.dead) continue;
                  if (Math.hypot(oz.x - p.x, (oz.y - p.y) * 1.65) <= sim.thermoRadius) {
                    oz.burnTimer = Math.max(oz.burnTimer, 2.8);
                    damageZombie(oz, p.damage, 'THERMO', 'FIRE', {
                      ignoreShield: true,
                      knockback: 0.12,
                    });
                  }
                }
                consumed = true;
                break;
              } else if (p.isCryo) {
                z.chillTimer = Math.max(z.chillTimer, 3.0 + sim.cryoFreezeBonus);
                z.freezeTimer = Math.max(z.freezeTimer, 1.0 + sim.cryoFreezeBonus * 0.5);
                sim.vfx.push({
                  id: uid('ic'),
                  kind: 'ICE_NOVA',
                  x: p.x,
                  y: p.y,
                  radius: 0.09,
                  age: 0,
                  duration: 0.28,
                  color: '#38BDF8',
                });
                damageZombie(z, p.damage, 'CRYO', 'ICE', { color: '#7DD3FC' });
              } else {
                if (p.isFlame) {
                  z.burnTimer = Math.max(z.burnTimer, 2.4);
                }
                // Crisp impact spark on every rifle / sentry hit!
                sim.vfx.push({
                  id: uid('sp'),
                  kind: 'SPARK',
                  x: p.x,
                  y: p.y,
                  radius: p.isFlame ? 11 : 8,
                  age: 0,
                  duration: 0.16,
                  color: p.isFlame ? '#FB923C' : '#FEF08A',
                });
                damageZombie(
                  z,
                  p.damage,
                  p.source === 'SENTRY' ? 'WALL' : p.source,
                  p.isFlame ? 'FIRE' : 'PHYSICAL'
                );
              }

              p.pierce -= 1;
              if (p.pierce <= 0) {
                consumed = true;
                break;
              }
            }
          }
          if (consumed) sim.projectiles.splice(i, 1);
        }

        // UPDATE JEEPS
        for (let i = sim.jeeps.length - 1; i >= 0; i--) {
          const jp = sim.jeeps[i];
          jp.y += jp.vy * dt;
          if (jp.inferno) {
            jp.trailTimer -= dt;
            if (jp.trailTimer <= 0) {
              jp.trailTimer = 0.16;
              sim.vfx.push({
                id: uid('fp'),
                kind: 'FIRE_PATCH',
                x: jp.x,
                y: jp.y + 0.03,
                radius: 0.09,
                age: 0,
                duration: 2.2,
                color: '#F97316',
              });
            }
          }
          for (const z of sim.zombies) {
            if (z.dead) continue;
            const lastHit = jp.hitCooldowns.get(z.id) ?? 0;
            if (sim.time - lastHit < 0.35) continue;
            if (Math.abs(z.x - jp.x) < jp.width * 0.72 && Math.abs(z.y - jp.y) < 0.065) {
              jp.hitCooldowns.set(z.id, sim.time);
              z.knockbackVx = (z.x >= jp.x ? 1 : -1) * 0.22 * sim.jeepKnockMult;
              if (jp.inferno) {
                z.burnTimer = Math.max(z.burnTimer, 3.2);
                sim.vfx.push({
                  id: uid('jex'),
                  kind: 'EXPLOSION',
                  x: z.x,
                  y: z.y,
                  radius: 0.11,
                  age: 0,
                  duration: 0.3,
                  color: '#F97316',
                });
                damageZombie(z, Math.round(jp.damage * 1.45), 'JEEP', 'FIRE', {
                  ignoreShield: true,
                  tierOverride: 'SYNERGY',
                  prefix: '烈焰碾压!',
                  color: '#FB923C',
                  knockback: 0.15 * sim.jeepKnockMult,
                });
              } else {
                damageZombie(z, jp.damage, 'JEEP', 'PHYSICAL', {
                  ignoreShield: true,
                  knockback: 0.13 * sim.jeepKnockMult,
                });
              }
            }
          }
          if (jp.y < 0.34) sim.jeeps.splice(i, 1);
        }

        // UPDATE LASERS (Lock cleanly onto alive zombies in range; dissipate if none left!)
        for (let i = sim.lasers.length - 1; i >= 0; i--) {
          const ls = sim.lasers[i];
          ls.life -= dt;
          if (ls.life <= 0) {
            sim.lasers.splice(i, 1);
            continue;
          }
          if (sim.focusTarget && sim.focusTarget.y >= RANGE_MIN_Y.LASER) {
            ls.targetX += (sim.focusTarget.x - ls.targetX) * Math.min(1, dt * 12);
            ls.targetY += (sim.focusTarget.y - ls.targetY) * Math.min(1, dt * 12);
          } else {
            let t = sim.zombies.find((z) => z.id === ls.targetId && !z.dead && z.y >= RANGE_MIN_Y.LASER);
            if (!t) {
              // Pick closest alive zombie in range
              let best: BattleZombie | null = null;
              for (const cand of sim.zombies) {
                if (!cand.dead && cand.y >= RANGE_MIN_Y.LASER) {
                  if (!best || cand.y > best.y) best = cand;
                }
              }
              t = best ?? undefined;
              ls.targetId = t?.id ?? null;
            }
            if (t) {
              ls.targetX += (t.x - ls.targetX) * Math.min(1, dt * 14);
              ls.targetY += (t.y - 0.015 - ls.targetY) * Math.min(1, dt * 14);
            } else {
              // No valid enemies left in laser range — cleanly shut down beam instead of shooting empty road!
              sim.lasers.splice(i, 1);
              continue;
            }
          }

          ls.tickTimer -= dt;
          if (ls.tickTimer <= 0) {
            ls.tickTimer = 0.2;
            for (const z of sim.zombies) {
              if (z.dead) continue;
              if (Math.hypot(z.x - ls.targetX, (z.y - ls.targetY) * 1.5) < 0.085) {
                const bossBonus = z.type === 'SIEGE_BOSS' ? sim.laserBossMult : 1.0;
                const triggerShatter =
                  sim.activeSynergies.has('SHATTER_NOVA') &&
                  (z.chillTimer > 0 || z.freezeTimer > 0);
                if (triggerShatter) {
                  z.chillTimer = 0;
                  z.freezeTimer = 0;
                  gameAudio.playCryo();
                  sim.vfx.push({
                    id: uid('sh'),
                    kind: 'ICE_NOVA',
                    x: z.x,
                    y: z.y,
                    radius: 0.16,
                    age: 0,
                    duration: 0.36,
                    color: '#38BDF8',
                  });
                  const shatterDmg = Math.round(ls.damagePerTick * 2.8 * bossBonus);
                  for (const oz of sim.zombies) {
                    if (!oz.dead && Math.hypot(oz.x - z.x, (oz.y - z.y) * 1.6) <= 0.16) {
                      damageZombie(oz, shatterDmg, 'LASER', 'ICE', {
                        ignoreShield: true,
                        tierOverride: 'SYNERGY',
                        prefix: '碎冰爆!',
                        color: '#67E8F9',
                      });
                    }
                  }
                } else {
                  damageZombie(z, Math.round(ls.damagePerTick * bossBonus), 'LASER', 'ELECTRIC', {
                    ignoreShield: true,
                  });
                }
              }
            }
          }
        }

        // UPDATE ZOMBIES
        for (const z of sim.zombies) {
          if (z.dead) continue;
          if (z.hitFlash > 0) z.hitFlash = Math.max(0, z.hitFlash - rawDt);
          if (z.chillTimer > 0) z.chillTimer = Math.max(0, z.chillTimer - dt);
          if (z.freezeTimer > 0) z.freezeTimer = Math.max(0, z.freezeTimer - dt);
          if (z.shockTimer > 0) z.shockTimer = Math.max(0, z.shockTimer - dt);

          if (z.burnTimer > 0) {
            z.burnTimer = Math.max(0, z.burnTimer - dt);
            const burnTick = 26 * stage.elementModifiers.FIRE * dt;
            z.hp -= burnTick;
            sim.dpsMap.THERMO += burnTick;
            if (z.hp <= 0) {
              z.dead = true;
              sim.kills += 1;
              sim.xp += 13;
              continue;
            }
          }

          if (Math.abs(z.knockbackVy) > 0.005 || Math.abs(z.knockbackVx) > 0.005) {
            z.y = Math.max(TUNNEL_Y, z.y + z.knockbackVy * dt);
            z.x += z.knockbackVx * dt;
            z.knockbackVy *= Math.pow(0.05, dt);
            z.knockbackVx *= Math.pow(0.05, dt);
          }

          const slowFactor =
            z.freezeTimer > 0 || z.shockTimer > 0 ? 0.06 : z.chillTimer > 0 ? 0.48 : 1.0;

          if (z.y < WALL_Y - 0.035) {
            const step = z.speed * slowFactor * dt;
            z.y = Math.min(WALL_Y - 0.035, z.y + step);
            z.walkPhase += step * 118;
            const b = roadBoundsAtY(z.y);
            z.x = Math.max(b.left + 0.03, Math.min(b.right - 0.03, z.x));
          } else {
            z.attackCooldown -= dt;
            if (z.attackCooldown <= 0) {
              z.attackCooldown = 1.1;
              const rawWallDmg =
                z.type === 'SIEGE_BOSS'
                  ? 320
                  : z.type === 'BOMBER'
                    ? 240
                    : z.type === 'RIOT_SHIELD'
                      ? 110
                      : z.type === 'FAT_BILE'
                        ? 95
                        : 65;
              const finalWallDmg = Math.round(rawWallDmg * (1 - sim.wallDamageReduction));
              sim.wallHp = Math.max(0, sim.wallHp - finalWallDmg);
              sim.wallHitFlash = 0.28;
              addShake(z.type === 'SIEGE_BOSS' || z.type === 'BOMBER' ? 7 : 4.5, 0.16);
              if (sim.wallHp <= 0) {
                finishBattle(false);
              }
            }
          }
        }

        if (sim.zombies.length > 75) {
          sim.zombies = sim.zombies.filter((z) => !z.dead);
        }

        for (let i = sim.vfx.length - 1; i >= 0; i--) {
          sim.vfx[i].age += dt;
          if (sim.vfx[i].age >= sim.vfx[i].duration) sim.vfx.splice(i, 1);
        }
        for (let i = sim.floatingDmg.length - 1; i >= 0; i--) {
          sim.floatingDmg[i].age += dt;
          if (sim.floatingDmg[i].age >= sim.floatingDmg[i].duration) sim.floatingDmg.splice(i, 1);
        }

        hudTimer += rawDt;
        if (hudTimer >= 0.1) {
          hudTimer = 0;
          const aliveNow = sim.zombies.filter((z) => !z.dead).length;
          const unspawnedNow = Math.max(0, curWaveCfg.totalCount - sim.waveSpawned);
          setElapsedSec(Math.floor(sim.time));
          setWaveNum(sim.waveIndex + 1);
          setWaveRemaining(aliveNow + unspawnedNow);
          setPhase(curPhase);
          setWallHp(Math.ceil(sim.wallHp));
          setXpPct(Math.min(100, Math.round((sim.xp / sim.xpNeeded) * 100)));
          setKills(sim.kills);
          setUltCharge(Math.floor(sim.ultCharge));

          if (activeBoss) {
            setBossHud({
              name: sim.activeBossName,
              hp: Math.max(0, Math.ceil(activeBoss.hp)),
              maxHp: activeBoss.maxHp,
              shield: Math.max(0, Math.ceil(activeBoss.shieldHp)),
              maxShield: activeBoss.maxShieldHp,
            });
          } else {
            setBossHud(null);
          }

          onSnapshot?.({
            level: sim.level,
            wave: sim.waveIndex + 1,
            totalWaves: stage.waves.length,
            phase: curPhase,
            unlockedSkills: Array.from(sim.unlockedSkills),
            activeSynergies: Array.from(sim.activeSynergies),
            wallLevels: { ...sim.wallLevels },
            kills: sim.kills,
            barrelsDetonated: sim.barrelsDetonated,
          });
        }
      }

      // Render Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = canvas.width / Math.max(1, canvas.clientWidth || 1);
          ctx.save();
          ctx.scale(dpr, dpr);
          const cw = canvas.width / dpr;
          const ch = canvas.height / dpr;
          const smag = sim.shakeTime > 0 ? sim.shakeMag * (sim.shakeTime / 0.35) : 0;

          renderGen2Battlefield(ctx, cw, ch, {
            bgImg: bgImgRef.current,
            time: sim.time,
            phase: curPhase,
            weather: stage.weather,
            stageTint: stage.bgTint,
            phaseBlend: sim.waveIndex / stage.waves.length,
            wallHp: sim.wallHp,
            maxWallHp: sim.maxWallHp,
            wallHitFlash: sim.wallHitFlash,
            wallLevels: sim.wallLevels,
            heroAimAngle: sim.heroAimAngle,
            heroMuzzleFlash: sim.heroMuzzleFlash,
            sentryLeftAngle: sim.sentryLeftAngle,
            sentryRightAngle: sim.sentryRightAngle,
            sentryFlash: sim.sentryFlash,
            focusTarget: sim.focusTarget,
            zombies: sim.zombies,
            hazards: sim.hazards,
            projectiles: sim.projectiles,
            jeeps: sim.jeeps,
            lasers: sim.lasers,
            vfx: sim.vfx,
            floatingDmg: sim.floatingDmg,
            shake: {
              x: smag > 0 ? (Math.random() - 0.5) * smag * 2 : 0,
              y: smag > 0 ? (Math.random() - 0.5) * smag * 2 : 0,
            },
          });
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [finishBattle, flashWaveBanner, onLiveStat, onSnapshot, stage]);

  const updateFocusFromPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0.1, Math.min(0.9, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.18, Math.min(0.84, (e.clientY - rect.top) / rect.height));
    simRef.current.focusTarget = { x: nx, y: ny };
    if (showAimHint) setShowAimHint(false);
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const wallPct = Math.max(0, Math.min(100, (wallHp / Math.max(1, maxWallHp)) * 100));

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden bg-[#0E1318] select-none">
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFocusFromPointer(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0) updateFocusFromPointer(e);
        }}
        onPointerUp={() => {
          simRef.current.focusTarget = null;
        }}
        onPointerCancel={() => {
          simRef.current.focusTarget = null;
        }}
        className="block w-full h-full touch-none cursor-crosshair"
      />

      {/* TOP COMPACT BATTLE HUD (Textured 9-Slice Plates & Riveted Steel Sockets) */}
      <div className="pointer-events-none absolute top-0 inset-x-0 z-20 p-2 pt-[max(8px,var(--safe-top))] space-y-1.5">
        <div className="flex items-center justify-between gap-1.5">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              onClick={() => {
                gameAudio.playClick();
                setPaused((p) => !p);
              }}
              className="w-11 h-11 ui-socket-steel flex items-center justify-center text-white shrink-0"
              aria-label="暂停"
            >
              {paused ? <Play className="w-4 h-4 text-amber-300" /> : <Pause className="w-4 h-4" />}
            </button>
            <div className="hud-bar-compact px-1.5 py-0.5 leading-none shrink-0">
              <div className="font-numeric text-[10px] font-black text-white game-text-outline whitespace-nowrap">
                W.{waveNum}/{stage.waves.length} · 剩{waveRemaining}
              </div>
              <div className={`text-[9px] font-black mt-0.5 game-text-outline whitespace-nowrap ${PHASE_LABELS[phase].color}`}>
                {PHASE_LABELS[phase].label} · {formatTime(elapsedSec)}
              </div>
            </div>
          </div>

          <div className="text-center leading-tight min-w-0">
            <div className="text-[11px] font-black text-amber-50 game-text-outline whitespace-nowrap">
              {stage.code}.{stage.name}
            </div>
            <div className="font-numeric text-[10px] font-black text-amber-300 game-text-outline">
              LV.{level}
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1">
            <button
              onClick={() => {
                gameAudio.playClick();
                setSpeedMult((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1));
              }}
              className={`min-w-[54px] h-11 px-0.5 font-numeric text-[11px] font-black flex items-center justify-center shrink-0 ${
                speedMult > 1 ? 'game-btn-amber' : 'game-btn-steel'
              }`}
            >
              <FastForward className="w-3 h-3 mr-0.5" />
              {speedMult}x
            </button>
            <button
              onClick={onToggleSfx}
              className="w-11 h-11 ui-socket-steel flex items-center justify-center shrink-0"
              aria-label="音效开关"
            >
              {progress.sfxEnabled ? (
                <Volume2 className="w-4 h-4 text-emerald-300" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" />
              )}
            </button>
          </div>
        </div>

        {/* Armored XP Track */}
        <div className="h-2.5 bg-[#12161b]/95 p-[2px] border border-[#5a6672] shadow-[inset_0_1px_3px_rgba(0,0,0,0.85),0_2px_6px_rgba(0,0,0,0.6)]">
          <div
            className="h-full bg-gradient-to-r from-amber-500 via-yellow-300 to-emerald-400 transition-all duration-150 shadow-[0_0_8px_rgba(250,204,21,0.55)]"
            style={{ width: `${xpPct}%` }}
          />
        </div>

        {/* Boss HP Bar (Crimson-Tinted Bolted Steel Plate) */}
        {bossHud && (
          <div className="hud-bar-boss px-1.5 py-0.5">
            <div className="flex items-center justify-between text-[10.5px] font-black mb-1">
              <span className="text-red-200 game-text-outline">{bossHud.name} · BOSS</span>
              <span className="font-numeric text-red-100 game-text-outline">
                {bossHud.hp} / {bossHud.maxHp}
              </span>
            </div>
            <div className="h-2 bg-black/75 border border-red-900/80 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-300"
                style={{ width: `${(bossHud.hp / Math.max(1, bossHud.maxHp)) * 100}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* WAVE ANNOUNCEMENT BANNER */}
      {waveBanner && !synergyBanner && !draftCards && !result && (
        <div className="pointer-events-none absolute top-24 inset-x-6 z-25 flex justify-center animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="hud-bar-bevel px-3 py-0.5 text-center">
            <div className="text-xs font-black text-amber-200 game-text-outline whitespace-nowrap">
              {waveBanner}
            </div>
          </div>
        </div>
      )}

      {/* RIGHT VERTICAL ACTIVE SKILL & SYNERGY RAIL (Riveted Steel & Molten Sockets) */}
      <div className="pointer-events-none absolute right-2 top-24 z-20 flex flex-col items-end gap-1.5">
        {unlockedSkillsUI.map((fam) => (
          <div
            key={fam}
            className="relative w-11 h-11 ui-socket-steel flex items-center justify-center"
          >
            <Gen2SkillIcon family={fam} className="w-7 h-7" />
            <span className="absolute -bottom-0.5 -right-0.5 px-1 bg-[#11161c] border border-amber-500/70 font-numeric text-[8.5px] font-black text-amber-300 leading-tight shadow">
              {progress.skillLevels[fam] ?? 1}
            </span>
          </div>
        ))}
        {activeSynergiesUI.map((synId) => (
          <div
            key={synId}
            className="w-11 h-11 ui-socket-ultimate flex items-center justify-center"
          >
            <SynergyBadgeIcon id={synId} className="w-6 h-6" />
          </div>
        ))}
      </div>

      {/* SYNERGY ACTIVATION CELEBRATION BANNER */}
      {synergyBanner && (
        <div className="pointer-events-none absolute top-28 inset-x-4 z-30 flex justify-center animate-in fade-in zoom-in-95 duration-200">
          <div className="game-panel-warm px-3 py-1.5 text-center">
            <div className="flex items-center justify-center gap-1.5 text-[11px] font-black text-amber-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>元素超武共鸣激活！</span>
            </div>
            <div className="text-base font-black text-white game-text-outline">
              【{SYNERGIES[synergyBanner].name}】
            </div>
            <div className="text-[11px] text-amber-100/90 mt-0.5">
              {SYNERGIES[synergyBanner].shortDesc}
            </div>
          </div>
        </div>
      )}

      {/* LEFT VERTICAL EQUIPPED GEM SYMBOLS RAIL (Riveted Steel Sockets) */}
      {progress.equippedGemIds.length > 0 && (
        <div className="pointer-events-none absolute left-2 top-24 z-20 flex flex-col gap-1.5">
          {progress.equippedGemIds.map((gid) => {
            const gem = TACTICAL_GEMS.find((g) => g.id === gid);
            if (!gem) return null;
            return (
              <div
                key={gid}
                className="w-10 h-10 ui-socket-steel flex items-center justify-center"
              >
                <TacticalGemIcon
                  effectKey={gem.effectKey}
                  rarity={gem.rarity}
                  color={gem.color}
                  className="w-6 h-6"
                />
              </div>
            );
          })}
        </div>
      )}

      {showAimHint && !draftCards && !result && (
        <div className="pointer-events-none absolute bottom-[19%] left-1/2 -translate-x-1/2 z-20">
          <div className="hud-bar-compact px-2 py-0.5 flex items-center gap-1.5 text-[11px] font-black text-amber-200 whitespace-nowrap">
            <Crosshair className="w-3.5 h-3.5 text-amber-400" />
            <span>拖拽集火</span>
          </div>
        </div>
      )}

      {/* BOTTOM FORTRESS WALL STATUS PLATE & FORGED NUCLEAR ULTIMATE BUTTON */}
      <div className="absolute bottom-2 inset-x-2 pb-[var(--safe-bottom)] z-20 flex items-end justify-between gap-2 pointer-events-none">
        <div className="flex-1 space-y-1 max-w-[75%]">
          <div className="flex items-center gap-1 flex-wrap">
            {(Object.keys(WALL_MODULES) as WallModuleId[]).map((modId) => {
              const lvl = wallLevelsUI[modId];
              if (lvl <= 0) return null;
              return (
                <div
                  key={modId}
                  className="hud-bar-compact px-1 py-0 flex items-center gap-1 text-[10px] font-black text-white"
                >
                  <Gen2SkillIcon wallModule={modId} className="w-3.5 h-3.5" />
                  <span className="font-numeric">Lv.{lvl}</span>
                </div>
              );
            })}
          </div>
          <div className="hud-bar-bevel px-1.5 py-0.5">
            <div className="flex items-center justify-between text-[10.5px] font-black mb-1">
              <span className="text-emerald-300 game-text-outline whitespace-nowrap">
                防线耐久
                {heroStats.wallDamageReduction > 0 && (
                  <span className="ml-1 text-[9.5px] text-sky-300">
                    (减伤{Math.round(heroStats.wallDamageReduction * 100)}%)
                  </span>
                )}
              </span>
              <span className="font-numeric text-white game-text-outline whitespace-nowrap">
                {wallHp} / {maxWallHp}
              </span>
            </div>
            <div className="h-2.5 bg-black/75 border border-slate-600/80 overflow-hidden shadow-inner">
              <div
                className={`h-full transition-all duration-150 ${
                  wallPct > 50
                    ? 'bg-gradient-to-r from-emerald-500 via-green-400 to-lime-300'
                    : wallPct > 25
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
                    : 'bg-gradient-to-r from-red-600 to-rose-400'
                }`}
                style={{ width: `${wallPct}%` }}
              />
            </div>
          </div>
        </div>

        <button
          onClick={handleCastUltimate}
          disabled={ultCharge < 100}
          className={`pointer-events-auto relative w-[72px] h-[72px] flex flex-col items-center justify-center shrink-0 transition-transform active:scale-95 ${
            ultCharge >= 100
              ? 'ui-ultimate-ready cursor-pointer'
              : 'ui-ultimate-charging cursor-not-allowed'
          }`}
        >
          {/* Energy Charge Fill Veil inside the inner reactor core */}
          {ultCharge < 100 && (
            <div className="absolute inset-[17%] overflow-hidden pointer-events-none">
              <div
                className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-orange-500/70 to-amber-300/45 transition-all duration-150"
                style={{ height: `${ultCharge}%` }}
              />
            </div>
          )}
          <Flame
            className={`relative z-10 w-6 h-6 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)] ${
              ultCharge >= 100 ? 'text-yellow-100' : 'text-slate-200'
            }`}
          />
          <span className="relative z-10 font-numeric text-[10px] font-black text-white game-text-outline whitespace-nowrap mt-0.5">
            {ultCharge >= 100 ? '核爆就绪' : `${ultCharge}%`}
          </span>
        </button>
      </div>

      {/* ROGUELIKE 3-CHOOSE-1 DRAFT MODAL (9-Slice Riveted Military Cards) */}
      {draftCards && !result && (
        <div className="absolute inset-0 z-40 bg-black/80 backdrop-blur-xs flex flex-col items-center justify-center p-2.5">
          <div className="mb-3 text-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 game-btn-amber text-xs font-black">
              <Zap className="w-4 h-4 fill-current" />
              <span className="whitespace-nowrap">选择战术强化 · LV.{level}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 w-full max-w-[404px]">
            {draftCards.map((card) => {
              const isSynergy = card.tag === 'SYNERGY';
              const isWall = card.kind === 'WALL_MODULE';
              return (
                <button
                  key={card.id}
                  onClick={() => applyDraftCard(card, true)}
                  className={`relative px-1.5 py-2 flex flex-col items-center text-center transition-transform active:scale-95 hover:-translate-y-1 min-h-[212px] justify-between ${
                    isSynergy
                      ? 'ui-card-synergy'
                      : isWall
                      ? 'ui-card-wall'
                      : 'ui-card-standard'
                  }`}
                >
                  {card.tag && (
                    <span
                      className={`absolute -top-3.5 px-1.5 py-0.5 text-[9.5px] font-black border shadow-md whitespace-nowrap ${
                        isSynergy
                          ? 'bg-amber-400 text-[#1F1404] border-amber-100'
                          : isWall
                          ? 'bg-emerald-500 text-[#052E16] border-emerald-200'
                          : 'bg-sky-400 text-slate-950 border-sky-100'
                      }`}
                    >
                      {isSynergy ? '融合共鸣!' : isWall ? '城墙扩建' : card.tag === 'EVOLVE' ? '质变进化' : 'NEW'}
                    </span>
                  )}

                  <div className="w-full">
                    <div className="text-[11px] font-black text-amber-100 game-text-outline leading-tight mt-0.5">
                      {card.title}
                    </div>
                    <div className="my-2 mx-auto w-14 h-14 ui-socket-steel flex items-center justify-center">
                      <Gen2SkillIcon
                        family={card.skillFamily}
                        wallModule={card.wallModule}
                        className="w-9 h-9"
                      />
                    </div>
                    <p className="text-[9.5px] text-slate-100 leading-snug">{card.subtitle}</p>
                  </div>

                  {card.synergyHint ? (
                    <div className="mt-1.5 w-full bg-amber-500/20 border border-amber-400/60 px-1 py-0.5 text-[9.5px] font-black text-amber-200 leading-tight">
                      {card.synergyHint}
                    </div>
                  ) : (
                    <div className="mt-1.5 text-[9.5px] font-bold text-amber-300/80">点击装备</div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3.5 flex items-center gap-2.5">
            <button
              onClick={handleRefreshDraft}
              disabled={refreshesLeft <= 0}
              className={`min-h-[42px] px-3 text-xs font-black flex items-center gap-1.5 ${
                refreshesLeft > 0 ? 'game-btn-steel' : 'game-btn-disabled'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>刷新 ({refreshesLeft})</span>
            </button>
            <button
              onClick={handleTakeAllDraft}
              disabled={takeAllLeft <= 0}
              className={`min-h-[42px] px-3 text-xs font-black flex items-center gap-1.5 ${
                takeAllLeft > 0 ? 'game-btn-amber' : 'game-btn-disabled'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>全都要 ({takeAllLeft})</span>
            </button>
          </div>
        </div>
      )}

      {/* PAUSE OVERLAY (Riveted Armor Modal) */}
      {paused && !result && (
        <div className="absolute inset-0 z-40 bg-black/78 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="game-panel-warm w-full max-w-xs p-3.5 space-y-3 text-center">
            <h3 className="text-lg font-black text-amber-100 game-text-outline">战斗已暂停</h3>
            <p className="text-xs text-slate-200 font-bold">
              {stage.code}.{stage.name} · 波次 {waveNum}/{stage.waves.length} · 击杀 {kills}
            </p>
            <button
              onClick={() => {
                gameAudio.playClick();
                setPaused(false);
              }}
              className="w-full min-h-[46px] game-btn-amber font-black text-sm flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>继续战斗</span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  gameAudio.playClick();
                  restartRun();
                }}
                className="min-h-[42px] game-btn-steel font-bold text-xs flex items-center justify-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>重新开局</span>
              </button>
              <button
                onClick={() => {
                  gameAudio.playClick();
                  onExit();
                }}
                className="min-h-[42px] game-btn-crimson font-bold text-xs flex items-center justify-center gap-1"
              >
                <Home className="w-3.5 h-3.5" />
                <span>返回基地</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SETTLEMENT REPORT (Riveted Military Panel + Textured Loot & Action Buttons) */}
      {result && (
        <div className="absolute inset-0 z-40 bg-black/82 backdrop-blur-xs flex items-center justify-center p-2.5">
          <div className="game-panel-warm w-full max-w-[388px] overflow-hidden flex flex-col max-h-[92%]">
            <div
              className={`px-3 py-3 text-center border-b ${
                result.victory
                  ? 'bg-gradient-to-b from-amber-500/30 to-amber-950/15 border-amber-500/40'
                  : 'bg-gradient-to-b from-red-600/30 to-red-950/15 border-red-500/40'
              }`}
            >
              <div className="flex items-center justify-center gap-1.5 mb-1">
                {[1, 2, 3].map((i) => (
                  <StarMedalIcon key={i} filled={result.stars >= i} className="w-7 h-7" />
                ))}
              </div>
              <h2
                className={`text-xl font-black game-text-outline ${
                  result.victory ? 'text-amber-300' : 'text-red-400'
                }`}
              >
                {result.perfect ? '完美通关！' : result.victory ? '防线坚守胜利' : `止步第 ${result.wavesCleared} 波`}
              </h2>
              <div className="mt-1 inline-block hud-bar-compact px-2 py-0 text-[11px] font-black text-amber-200">
                本局流派：【{result.buildTitle}】
              </div>
            </div>

            <div className="p-2.5 space-y-2.5 overflow-y-auto game-scroll">
              {/* Rich RPG Loot Grid */}
              <div className="grid grid-cols-4 gap-1.5 text-center">
                {[
                  { label: '金币', val: result.earnedGold, color: 'text-amber-300' },
                  { label: '装备图纸', val: result.earnedBlueprints, color: 'text-sky-300' },
                  { label: '技能手册', val: result.earnedManuals, color: 'text-purple-300' },
                  { label: '能源核心', val: result.earnedGems, color: 'text-emerald-300' },
                ].map((drop) => (
                  <div
                    key={drop.label}
                    className="ui-socket-steel py-2 px-1 flex flex-col items-center justify-center"
                  >
                    <div className={`font-numeric text-xs font-black game-text-outline ${drop.color}`}>
                      +{doubleClaimed ? drop.val * 2 : drop.val}
                    </div>
                    <div className="text-[9px] text-slate-200 whitespace-nowrap">{drop.label}</div>
                  </div>
                ))}
              </div>

              {/* Dropped New Tactical Gem Celebration */}
              {result.droppedGemId && (() => {
                const gem = TACTICAL_GEMS.find((g) => g.id === result.droppedGemId);
                if (!gem) return null;
                return (
                  <div className="hud-bar-compact px-2 py-1 flex items-center gap-2">
                    <TacticalGemIcon
                      effectKey={gem.effectKey}
                      rarity={gem.rarity}
                      color={gem.color}
                      className="w-8 h-8 shrink-0"
                    />
                    <div className="leading-tight">
                      <div className="text-[10px] font-black text-purple-300">获得新宝石</div>
                      <div className="text-[11px] font-black text-white">{gem.name}</div>
                    </div>
                  </div>
                );
              })()}

              {/* Triggered Synergies */}
              {result.synergiesTriggered.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {result.synergiesTriggered.map((synId) => (
                    <div
                      key={synId}
                      className="flex items-center gap-1 px-2 py-1 bg-amber-500/15 border border-amber-400/50 text-[10px] font-black text-amber-200"
                    >
                      <SynergyBadgeIcon id={synId} className="w-4 h-4 shrink-0" />
                      <span>{SYNERGIES[synId].name}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* DPS Breakdown Table */}
              <div className="bg-black/45 border border-slate-600/60 p-2">
                <div className="grid grid-cols-3 text-[10px] font-bold text-slate-300 pb-1 border-b border-slate-700/80">
                  <span>技能 / 工事</span>
                  <span className="text-right">总伤害</span>
                  <span className="text-right">平均秒伤</span>
                </div>
                <div className="divide-y divide-slate-800/70">
                  {result.dpsBreakdown.map((row) => (
                    <div key={row.key} className="grid grid-cols-3 items-center py-1 text-[10.5px]">
                      <span className="font-bold leading-tight" style={{ color: row.color }}>
                        {row.name}
                      </span>
                      <span className="font-numeric font-black text-right text-white">
                        {row.totalDamage.toLocaleString()}
                      </span>
                      <span className="font-numeric font-bold text-right text-amber-300">
                        {Math.round(row.totalDamage / result.durationSec)}/s
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className={`grid gap-1.5 pt-1 ${result.victory && hasNextStage ? 'grid-cols-3' : 'grid-cols-2'}`}>
                <button
                  onClick={() => {
                    if (doubleClaimed) return;
                    gameAudio.playVictory();
                    setDoubleClaimed(true);
                    onDoubleClaim(
                      result.earnedGold,
                      result.earnedBlueprints,
                      result.earnedManuals,
                      result.earnedGems
                    );
                  }}
                  disabled={doubleClaimed}
                  className={`min-h-[44px] font-black text-xs flex items-center justify-center gap-1 ${
                    doubleClaimed ? 'game-btn-disabled text-emerald-300' : 'game-btn-emerald'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{doubleClaimed ? '已双倍' : '双倍'}</span>
                </button>
                <button
                  onClick={() => {
                    gameAudio.playClick();
                    onExit();
                  }}
                  className="min-h-[44px] game-btn-steel font-black text-xs flex items-center justify-center gap-1"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>基地</span>
                </button>
                {result.victory && hasNextStage && onNextStage && (
                  <button
                    onClick={() => {
                      gameAudio.playClick();
                      onNextStage();
                    }}
                    className="min-h-[44px] game-btn-amber font-black text-xs flex items-center justify-center gap-1"
                  >
                    <span>下一关</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
