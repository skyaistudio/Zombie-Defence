import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  FastForward,
  Home,
  Pause,
  Play,
  RotateCcw,
  Settings,
  SkipForward,
  Trash2,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { STAGES, TOWER_BLUEPRINTS, TOWER_ORDER, ZOMBIE_BLUEPRINTS } from '../game/data';
import {
  FloatingText,
  PlayerProgress,
  ProjectileInstance,
  SkillId,
  SkillRuntime,
  StageConfig,
  TargetPriority,
  TowerInstance,
  TowerType,
  VisualEffect,
  ZombieInstance,
  ZombieType,
} from '../game/types';
import {
  canvasToWorld,
  computeViewportTransform,
  renderBattlefield,
  worldToCanvas,
} from '../game/renderer';
import { gameAudio } from '../game/audio';
import {
  FortressShieldIcon,
  GoldCoinIcon,
  SkillIcon,
  StarMedalIcon,
  TechChipIcon,
  TowerIllustration,
} from './GameIcons';

interface BattleOutcome {
  victory: boolean;
  stars: number;
  kills: number;
  bossKills: number;
  towersBuilt: number;
  skillsUsed: number;
  remainingHp: number;
  maxHp: number;
  earnedGold: number;
  earnedChips: number;
}

interface BattleScreenProps {
  stage: StageConfig;
  progress: PlayerProgress;
  onExitToLobby: () => void;
  onNextStage: (nextStageId: number) => void;
  onOpenSettings: () => void;
  onToggleSfx: () => void;
  onBattleComplete: (stageId: number, outcome: BattleOutcome) => void;
  onLiveStatIncrement: (patch: Partial<PlayerProgress['stats']>) => void;
}

const INITIAL_SKILLS: SkillRuntime[] = [
  {
    id: 'AIRSTRIKE',
    name: 'A-10 空袭轰炸',
    shortName: '空袭',
    cooldownMax: 24,
    cooldownLeft: 0,
    accent: '#EF4444',
    needsTarget: true,
    description: '点击道路目标呼叫战术空袭，造成毁灭性范围爆破',
  },
  {
    id: 'CRYO_NOVA',
    name: '液氮全域急冻',
    shortName: '急冻',
    cooldownMax: 20,
    cooldownLeft: 0,
    accent: '#38BDF8',
    needsTarget: false,
    description: '瞬间冰封全场所有丧尸 4.5 秒，阻断尸潮推进',
  },
  {
    id: 'OVERDRIVE',
    name: '全军火力过载',
    shortName: '过载',
    cooldownMax: 22,
    cooldownLeft: 0,
    accent: '#F59E0B',
    needsTarget: false,
    description: '6 秒内所有防御塔射速提升 80%',
  },
];

const PRIORITY_LABELS: Record<TargetPriority, string> = {
  FIRST: '优先靠前',
  STRONG: '优先血厚',
  CLOSE: '优先最近',
};

let uidCounter = 1;
const nextUid = (prefix: string) => `${prefix}_${uidCounter++}`;

export const BattleScreen: React.FC<BattleScreenProps> = ({
  stage,
  progress,
  onExitToLobby,
  onNextStage,
  onOpenSettings,
  onToggleSfx,
  onBattleComplete,
  onLiveStatIncrement,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapImgRef = useRef<HTMLImageElement | null>(null);

  const maxBaseHp = stage.baseHp + progress.fortressArmorLevel * 3;
  const startFunds = stage.startingFunds + progress.bonusStartingFunds;

  // React UI state mirrored from simulation at controlled cadence
  const [funds, setFunds] = useState(startFunds);
  const [baseHp, setBaseHp] = useState(maxBaseHp);
  const [waveIndex, setWaveIndex] = useState(0); // 0 = prep before wave 1, 1..N active
  const [waveCountdown, setWaveCountdown] = useState(4);
  const [canCallEarly, setCanCallEarly] = useState(true);
  const [speedMult, setSpeedMult] = useState<1 | 2>(1);
  const [paused, setPaused] = useState(false);
  const [selectedPadIndex, setSelectedPadIndex] = useState<number | null>(null);
  const [previewTowerType, setPreviewTowerType] = useState<TowerType | null>(null);
  const [targetingSkillId, setTargetingSkillId] = useState<SkillId | null>(null);
  const [skillsUI, setSkillsUI] = useState<SkillRuntime[]>(() => structuredClone(INITIAL_SKILLS));
  const [overdriveActive, setOverdriveActive] = useState(false);
  const [bossBanner, setBossBanner] = useState<{ name: string; hp: number; maxHp: number } | null>(null);
  const [outcome, setOutcome] = useState<BattleOutcome | null>(null);
  const [selectedTowerSnapshot, setSelectedTowerSnapshot] = useState<TowerInstance | null>(null);
  const [padScreenPos, setPadScreenPos] = useState<{ x: number; y: number } | null>(null);
  const [canvasSize, setCanvasSize] = useState({ w: 1280, h: 720 });
  const [killsCount, setKillsCount] = useState(0);

  // Mutable 60fps simulation engine state
  const simRef = useRef({
    funds: startFunds,
    baseHp: maxBaseHp,
    maxBaseHp,
    waveIndex: 0,
    waveCountdown: 4,
    spawningQueue: [] as { type: ZombieType; spawnAt: number }[],
    waveElapsed: 0,
    waveInProgress: false,
    towers: [] as TowerInstance[],
    zombies: [] as ZombieInstance[],
    projectiles: [] as ProjectileInstance[],
    effects: [] as VisualEffect[],
    floatingTexts: [] as FloatingText[],
    skills: structuredClone(INITIAL_SKILLS),
    overdriveTimer: 0,
    baseHitFlash: 0,
    shakeTime: 0,
    shakeIntensity: 0,
    time: 0,
    kills: 0,
    bossKills: 0,
    towersBuilt: 0,
    skillsUsed: 0,
    finished: false,
    pointerWorld: null as { x: number; y: number } | null,
  });

  // Refs for latest React props inside RAF loop
  const propsRef = useRef({
    paused,
    speedMult,
    selectedPadIndex,
    previewTowerType,
    targetingSkillId,
    progress,
    stage,
  });
  propsRef.current = {
    paused,
    speedMult,
    selectedPadIndex,
    previewTowerType,
    targetingSkillId,
    progress,
    stage,
  };

  // Load battle map image
  useEffect(() => {
    const img = new Image();
    img.src = stage.mapImage;
    mapImgRef.current = img;
  }, [stage.mapImage]);

  const resetBattle = useCallback(() => {
    const freshMaxHp = stage.baseHp + progress.fortressArmorLevel * 3;
    const freshFunds = stage.startingFunds + progress.bonusStartingFunds;
    simRef.current = {
      funds: freshFunds,
      baseHp: freshMaxHp,
      maxBaseHp: freshMaxHp,
      waveIndex: 0,
      waveCountdown: 4,
      spawningQueue: [],
      waveElapsed: 0,
      waveInProgress: false,
      towers: [],
      zombies: [],
      projectiles: [],
      effects: [],
      floatingTexts: [],
      skills: structuredClone(INITIAL_SKILLS),
      overdriveTimer: 0,
      baseHitFlash: 0,
      shakeTime: 0,
      shakeIntensity: 0,
      time: 0,
      kills: 0,
      bossKills: 0,
      towersBuilt: 0,
      skillsUsed: 0,
      finished: false,
      pointerWorld: null,
    };
    setFunds(freshFunds);
    setBaseHp(freshMaxHp);
    setWaveIndex(0);
    setWaveCountdown(4);
    setCanCallEarly(true);
    setPaused(false);
    setSelectedPadIndex(null);
    setPreviewTowerType(null);
    setTargetingSkillId(null);
    setSkillsUI(structuredClone(INITIAL_SKILLS));
    setOverdriveActive(false);
    setBossBanner(null);
    setOutcome(null);
    setSelectedTowerSnapshot(null);
    setKillsCount(0);
  }, [progress.bonusStartingFunds, progress.fortressArmorLevel, stage]);

  // Reset if stage changes
  useEffect(() => {
    resetBattle();
  }, [stage.id, resetBattle]);

  // Resize observer for crisp HiDPI canvas sizing
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(200, Math.floor(rect.height));
      setCanvasSize({ w, h });
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Recompute screen coordinates for selected pad radial menu
  useEffect(() => {
    if (selectedPadIndex === null) {
      setPadScreenPos(null);
      setSelectedTowerSnapshot(null);
      return;
    }
    const pad = stage.buildPads[selectedPadIndex];
    if (!pad) return;
    const vp = computeViewportTransform(canvasSize.w, canvasSize.h);
    const pt = worldToCanvas(pad.x, pad.y, vp);
    setPadScreenPos(pt);
    const tower = simRef.current.towers.find((t) => t.padIndex === selectedPadIndex) || null;
    setSelectedTowerSnapshot(tower ? { ...tower } : null);
  }, [selectedPadIndex, canvasSize, stage.buildPads]);

  const startNextWave = useCallback(
    (earlyBonus = false) => {
      const sim = simRef.current;
      if (sim.finished || sim.waveInProgress) return;
      if (sim.waveIndex >= stage.waves.length) return;

      const waveGroups = stage.waves[sim.waveIndex];
      const queue: { type: ZombieType; spawnAt: number }[] = [];
      for (const group of waveGroups) {
        const delay = group.delay ?? 0;
        for (let i = 0; i < group.count; i++) {
          queue.push({ type: group.type, spawnAt: delay + i * group.interval });
        }
      }
      queue.sort((a, b) => a.spawnAt - b.spawnAt);

      sim.waveIndex += 1;
      sim.spawningQueue = queue;
      sim.waveElapsed = 0;
      sim.waveInProgress = true;
      sim.waveCountdown = 0;

      if (earlyBonus && sim.waveIndex > 1) {
        const bonus = 25;
        sim.funds += bonus;
        setFunds(sim.funds);
        sim.floatingTexts.push({
          id: nextUid('ft'),
          x: stage.spawnPos.x + 0.05,
          y: stage.spawnPos.y,
          text: `+$${bonus} 提前备战`,
          color: '#FDE047',
          size: 16,
          age: 0,
          duration: 1.2,
        });
        gameAudio.playCoin();
      } else {
        gameAudio.playClick();
      }

      if (queue.some((q) => q.type === 'BOSS')) {
        gameAudio.playAlarm();
      }

      setWaveIndex(sim.waveIndex);
      setCanCallEarly(false);
    },
    [stage]
  );

  const finishBattle = useCallback(
    (victory: boolean) => {
      const sim = simRef.current;
      if (sim.finished) return;
      sim.finished = true;

      const hpRatio = sim.baseHp / Math.max(1, sim.maxBaseHp);
      const stars = victory ? (hpRatio >= 0.85 ? 3 : hpRatio >= 0.5 ? 2 : 1) : 0;
      const earnedGold = victory
        ? Math.round(stage.rewardGold * (0.85 + stars * 0.15) + sim.kills * 2)
        : Math.round(sim.kills * 3 + sim.waveIndex * 18);
      const earnedChips = victory ? stage.rewardChips + stars * 8 : Math.round(sim.waveIndex * 4);

      const res: BattleOutcome = {
        victory,
        stars,
        kills: sim.kills,
        bossKills: sim.bossKills,
        towersBuilt: sim.towersBuilt,
        skillsUsed: sim.skillsUsed,
        remainingHp: Math.max(0, sim.baseHp),
        maxHp: sim.maxBaseHp,
        earnedGold,
        earnedChips,
      };
      if (victory) gameAudio.playVictory();
      else gameAudio.playAlarm();
      setOutcome(res);
      onBattleComplete(stage.id, res);
    },
    [onBattleComplete, stage]
  );

  // Main 60fps game loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let uiSyncAccum = 0;

    const triggerShake = (intensity: number, duration: number) => {
      if (!propsRef.current.progress.settings.screenShake) return;
      const sim = simRef.current;
      sim.shakeIntensity = Math.max(sim.shakeIntensity, intensity);
      sim.shakeTime = Math.max(sim.shakeTime, duration);
    };

    const damageZombie = (
      z: ZombieInstance,
      rawDamage: number,
      pierceArmor: boolean,
      isCrit: boolean,
      sourceTower?: TowerInstance
    ) => {
      if (z.dead) return;
      const sim = simRef.current;
      const bp = ZOMBIE_BLUEPRINTS[z.type];
      const armorReduction = pierceArmor ? 0 : bp.armor;
      const dmg = Math.max(1, Math.round(rawDamage * (1 - armorReduction)));
      z.hp -= dmg;
      z.hitFlash = 0.09;
      if (sourceTower) sourceTower.totalDamage += dmg;

      sim.floatingTexts.push({
        id: nextUid('ft'),
        x: z.x + (Math.random() - 0.5) * 0.015,
        y: z.y - 0.028,
        text: isCrit ? `${dmg}!` : `${dmg}`,
        color: isCrit ? '#FDE047' : pierceArmor ? '#E879F9' : '#FFFFFF',
        size: isCrit ? 17 : 13,
        age: 0,
        duration: 0.62,
      });

      if (z.hp <= 0) {
        z.dead = true;
        sim.kills += 1;
        if (z.type === 'BOSS') sim.bossKills += 1;
        if (sourceTower) sourceTower.kills += 1;
        sim.funds += bp.reward;

        sim.effects.push({
          id: nextUid('fx'),
          kind: z.type === 'BOMBER' ? 'EXPLOSION' : 'BLOOD_POOF',
          x: z.x,
          y: z.y,
          radius: z.type === 'BOMBER' ? 0.055 : z.type === 'BOSS' ? 28 : 13,
          age: 0,
          duration: z.type === 'BOMBER' ? 0.45 : 0.32,
          color: z.type === 'SPITTER' ? '#4ADE80' : '#84CC16',
        });

        if (z.type === 'BOMBER' || z.type === 'BOSS') {
          gameAudio.playExplosion(z.type === 'BOSS');
          triggerShake(z.type === 'BOSS' ? 12 : 6, 0.25);
        }

        sim.floatingTexts.push({
          id: nextUid('ft'),
          x: z.x,
          y: z.y - 0.045,
          text: `+$${bp.reward}`,
          color: '#FBBF24',
          size: 14,
          age: 0,
          duration: 0.9,
        });
      }
    };

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const { paused: isPaused, speedMult: speed, progress: prog, stage: curStage } = propsRef.current;
      const sim = simRef.current;

      if (!isPaused && !sim.finished) {
        const dt = rawDt * speed;
        sim.time += dt;

        // Shake & flash decay
        if (sim.shakeTime > 0) {
          sim.shakeTime = Math.max(0, sim.shakeTime - rawDt);
        }
        if (sim.baseHitFlash > 0) {
          sim.baseHitFlash = Math.max(0, sim.baseHitFlash - rawDt);
        }
        if (sim.overdriveTimer > 0) {
          sim.overdriveTimer = Math.max(0, sim.overdriveTimer - dt);
        }

        // Skill cooldowns
        for (const sk of sim.skills) {
          if (sk.cooldownLeft > 0) {
            sk.cooldownLeft = Math.max(0, sk.cooldownLeft - dt);
          }
        }

        // Wave prep countdown or active spawning
        if (!sim.waveInProgress) {
          if (sim.waveIndex < curStage.waves.length) {
            sim.waveCountdown -= dt;
            if (sim.waveCountdown <= 0) {
              startNextWave(false);
            }
          }
        } else {
          sim.waveElapsed += dt;
          while (sim.spawningQueue.length > 0 && sim.spawningQueue[0].spawnAt <= sim.waveElapsed) {
            const nextSpawn = sim.spawningQueue.shift()!;
            const bp = ZOMBIE_BLUEPRINTS[nextSpawn.type];
            const stageScale = 1 + (curStage.id - 1) * 0.16 + (sim.waveIndex - 1) * 0.06;
            const maxHp = Math.round(bp.hp * stageScale);
            const startPt = curStage.waypoints[0];
            sim.zombies.push({
              id: nextUid('z'),
              type: nextSpawn.type,
              x: startPt.x,
              y: startPt.y,
              hp: maxHp,
              maxHp,
              speed: bp.speed,
              waypointIndex: 1,
              progress: 0,
              facing: 0,
              walkPhase: Math.random() * Math.PI * 2,
              hitFlash: 0,
              slowTimer: 0,
              slowAmount: 0,
              freezeTimer: 0,
              burnTimer: 0,
              dead: false,
              reachedBase: false,
            });
          }

          // Check if wave cleared
          const aliveCount = sim.zombies.filter((z) => !z.dead).length;
          if (sim.spawningQueue.length === 0 && aliveCount === 0) {
            sim.waveInProgress = false;
            if (sim.waveIndex >= curStage.waves.length) {
              finishBattle(true);
            } else {
              sim.waveCountdown = 7.5;
              const clearBonus = 30 + sim.waveIndex * 8;
              sim.funds += clearBonus;
              setCanCallEarly(true);
              gameAudio.playCoin();
            }
          }
        }

        // Update Zombies along waypoints
        const waypoints = curStage.waypoints;
        for (const z of sim.zombies) {
          if (z.dead) continue;
          if (z.hitFlash > 0) z.hitFlash = Math.max(0, z.hitFlash - rawDt);
          if (z.slowTimer > 0) z.slowTimer = Math.max(0, z.slowTimer - dt);
          if (z.freezeTimer > 0) z.freezeTimer = Math.max(0, z.freezeTimer - dt);

          const speedFactor =
            z.freezeTimer > 0 ? 0.08 : z.slowTimer > 0 ? Math.max(0.28, 1 - z.slowAmount) : 1;
          const step = z.speed * speedFactor * dt;
          z.walkPhase += step * 110;

          const targetPt = waypoints[z.waypointIndex];
          if (!targetPt) {
            z.dead = true;
            z.reachedBase = true;
            const dmg = ZOMBIE_BLUEPRINTS[z.type].baseDamage;
            sim.baseHp = Math.max(0, sim.baseHp - dmg);
            sim.baseHitFlash = 0.4;
            gameAudio.playAlarm();
            triggerShake(9, 0.28);
            if (sim.baseHp <= 0) {
              finishBattle(false);
            }
            continue;
          }

          const dx = targetPt.x - z.x;
          const dy = targetPt.y - z.y;
          const dist = Math.hypot(dx, dy);
          z.facing = Math.atan2(dy, dx);

          if (dist <= step) {
            z.x = targetPt.x;
            z.y = targetPt.y;
            z.progress += dist;
            z.waypointIndex += 1;
          } else {
            z.x += (dx / dist) * step;
            z.y += (dy / dist) * step;
            z.progress += step;
          }
        }

        // Clean up dead zombies
        if (sim.zombies.length > 60) {
          sim.zombies = sim.zombies.filter((z) => !z.dead);
        }

        // Update Towers & Firing
        const overdriveBoost = sim.overdriveTimer > 0 ? 1.8 : 1.0;
        for (const tower of sim.towers) {
          if (tower.buildAnim < 1) tower.buildAnim = Math.min(1, tower.buildAnim + rawDt * 4.5);
          if (tower.recoil > 0) tower.recoil = Math.max(0, tower.recoil - rawDt * 6);
          if (tower.muzzleFlash > 0) tower.muzzleFlash = Math.max(0, tower.muzzleFlash - rawDt * 12);
          if (tower.cooldown > 0) tower.cooldown -= dt;

          const bp = TOWER_BLUEPRINTS[tower.type];
          const armoryLvl = prog.armoryLevels[tower.type] || 0;
          const range = bp.range[tower.level - 1] * (1 + armoryLvl * 0.04);
          const dmgBase = bp.damage[tower.level - 1] * (1 + armoryLvl * 0.12);
          const rate = bp.fireRate[tower.level - 1] * (1 + armoryLvl * 0.05) * overdriveBoost;

          // Acquire target in range (compensate 16:9 aspect ratio for circular ground distance)
          let bestTarget: ZombieInstance | null = null;
          let bestScore = -Infinity;

          for (const z of sim.zombies) {
            if (z.dead) continue;
            const dx = z.x - tower.x;
            const dy = (z.y - tower.y) * (9 / 16);
            const d = Math.hypot(dx, dy);
            if (d > range) continue;

            let score = z.progress;
            if (tower.priority === 'STRONG') score = z.hp * 10 + z.progress;
            else if (tower.priority === 'CLOSE') score = -d;

            if (score > bestScore) {
              bestScore = score;
              bestTarget = z;
            }
          }

          if (bestTarget) {
            tower.angle = Math.atan2(bestTarget.y - tower.y, bestTarget.x - tower.x);

            if (tower.cooldown <= 0) {
              tower.cooldown = 1 / rate;
              tower.recoil = 1;
              tower.muzzleFlash = 1;

              const isCrit = tower.type === 'RAILGUN' ? Math.random() < 0.35 : Math.random() < 0.12;
              const finalDmg = isCrit ? Math.round(dmgBase * 1.55) : Math.round(dmgBase);

              if (tower.type === 'RAILGUN') {
                // Instant hyper-velocity beam hit!
                gameAudio.playRailgun();
                sim.effects.push({
                  id: nextUid('fx'),
                  kind: 'RAIL_BEAM',
                  x: tower.x,
                  y: tower.y - 0.01,
                  x2: bestTarget.x,
                  y2: bestTarget.y - 0.012,
                  radius: 1,
                  age: 0,
                  duration: 0.24,
                  color: '#E879F9',
                });
                damageZombie(bestTarget, finalDmg, true, isCrit, tower);
              } else {
                if (tower.type === 'GATLING') gameAudio.playGatling();
                else if (tower.type === 'MORTAR') gameAudio.playMortarLaunch();
                else if (tower.type === 'CRYO') gameAudio.playCryo();

                const dist = Math.hypot(bestTarget.x - tower.x, bestTarget.y - tower.y);
                const duration =
                  tower.type === 'MORTAR'
                    ? Math.max(0.32, dist * 1.8)
                    : tower.type === 'CRYO'
                    ? Math.max(0.16, dist * 0.95)
                    : Math.max(0.08, dist * 0.55);

                sim.projectiles.push({
                  id: nextUid('p'),
                  towerType: tower.type,
                  x: tower.x,
                  y: tower.y - 0.01,
                  startX: tower.x,
                  startY: tower.y - 0.01,
                  targetId: bestTarget.id,
                  targetX: bestTarget.x,
                  targetY: bestTarget.y,
                  progress: 0,
                  duration,
                  damage: finalDmg,
                  splashRadius: bp.splashRadius ? bp.splashRadius[tower.level - 1] : 0,
                  slowFactor: bp.slowFactor ? bp.slowFactor[tower.level - 1] : 0,
                  slowDuration: bp.slowDuration ?? 0,
                  isCrit,
                });
              }
            }
          }
        }

        // Update Projectiles
        for (let i = sim.projectiles.length - 1; i >= 0; i--) {
          const proj = sim.projectiles[i];
          proj.progress += dt / proj.duration;

          // Homing for Gatling & Cryo; Mortar targets ground coordinate
          if (proj.towerType !== 'MORTAR') {
            const target = sim.zombies.find((z) => z.id === proj.targetId && !z.dead);
            if (target) {
              proj.targetX = target.x;
              proj.targetY = target.y;
            }
          }

          proj.x = proj.startX + (proj.targetX - proj.startX) * Math.min(1, proj.progress);
          proj.y = proj.startY + (proj.targetY - proj.startY) * Math.min(1, proj.progress);

          if (proj.progress >= 1) {
            if (proj.towerType === 'MORTAR') {
              gameAudio.playExplosion(false);
              triggerShake(5, 0.16);
              sim.effects.push({
                id: nextUid('fx'),
                kind: 'EXPLOSION',
                x: proj.targetX,
                y: proj.targetY,
                radius: proj.splashRadius,
                age: 0,
                duration: 0.42,
                color: '#F97316',
              });
              for (const z of sim.zombies) {
                if (z.dead) continue;
                const d = Math.hypot(z.x - proj.targetX, (z.y - proj.targetY) * (9 / 16));
                if (d <= proj.splashRadius) {
                  const falloff = 1 - (d / proj.splashRadius) * 0.35;
                  damageZombie(z, proj.damage * falloff, false, proj.isCrit);
                }
              }
            } else if (proj.towerType === 'CRYO') {
              sim.effects.push({
                id: nextUid('fx'),
                kind: 'CRYO_RING',
                x: proj.targetX,
                y: proj.targetY,
                radius: proj.splashRadius,
                age: 0,
                duration: 0.36,
                color: '#38BDF8',
              });
              for (const z of sim.zombies) {
                if (z.dead) continue;
                const d = Math.hypot(z.x - proj.targetX, (z.y - proj.targetY) * (9 / 16));
                if (d <= proj.splashRadius) {
                  z.slowTimer = Math.max(z.slowTimer, proj.slowDuration);
                  z.slowAmount = Math.max(z.slowAmount, proj.slowFactor);
                  damageZombie(z, proj.damage, false, false);
                }
              }
            } else {
              const target = sim.zombies.find((z) => z.id === proj.targetId && !z.dead);
              if (target) {
                sim.effects.push({
                  id: nextUid('fx'),
                  kind: 'HIT_SPARK',
                  x: target.x,
                  y: target.y - 0.015,
                  radius: 6,
                  age: 0,
                  duration: 0.16,
                  color: '#FEF08A',
                });
                damageZombie(target, proj.damage, false, proj.isCrit);
              }
            }
            sim.projectiles.splice(i, 1);
          }
        }

        // Update VFX & Floating Texts
        for (let i = sim.effects.length - 1; i >= 0; i--) {
          sim.effects[i].age += dt;
          if (sim.effects[i].age >= sim.effects[i].duration) sim.effects.splice(i, 1);
        }
        for (let i = sim.floatingTexts.length - 1; i >= 0; i--) {
          sim.floatingTexts[i].age += dt;
          if (sim.floatingTexts[i].age >= sim.floatingTexts[i].duration) {
            sim.floatingTexts.splice(i, 1);
          }
        }
      }

      // Sync React HUD state cleanly ~10Hz
      uiSyncAccum += rawDt;
      if (uiSyncAccum >= 0.1) {
        uiSyncAccum = 0;
        setFunds(sim.funds);
        setBaseHp(sim.baseHp);
        setKillsCount(sim.kills);
        setWaveCountdown(Math.ceil(Math.max(0, sim.waveCountdown)));
        setSkillsUI(sim.skills.map((s) => ({ ...s })));
        setOverdriveActive(sim.overdriveTimer > 0);

        const activeBoss = sim.zombies.find((z) => !z.dead && z.type === 'BOSS');
        if (activeBoss) {
          setBossBanner({
            name: ZOMBIE_BLUEPRINTS.BOSS.name,
            hp: Math.max(0, Math.ceil(activeBoss.hp)),
            maxHp: activeBoss.maxHp,
          });
        } else {
          setBossBanner(null);
        }

        if (propsRef.current.selectedPadIndex !== null) {
          const t = sim.towers.find((tw) => tw.padIndex === propsRef.current.selectedPadIndex) || null;
          setSelectedTowerSnapshot(t ? { ...t } : null);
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
          const w = canvas.width / dpr;
          const h = canvas.height / dpr;
          const shakeMag = sim.shakeTime > 0 ? sim.shakeIntensity * (sim.shakeTime / 0.3) : 0;
          renderBattlefield(ctx, w, h, {
            stage: curStage,
            mapImage: mapImgRef.current,
            towers: sim.towers,
            zombies: sim.zombies,
            projectiles: sim.projectiles,
            effects: sim.effects,
            floatingTexts: sim.floatingTexts,
            selectedPadIndex: propsRef.current.selectedPadIndex,
            previewTowerType: propsRef.current.previewTowerType,
            targetingSkill: propsRef.current.targetingSkillId === 'AIRSTRIKE',
            pointerWorld: sim.pointerWorld,
            overdriveTimer: sim.overdriveTimer,
            baseHp: sim.baseHp,
            maxBaseHp: sim.maxBaseHp,
            baseHitFlash: sim.baseHitFlash,
            funds: sim.funds,
            time: sim.time,
            shakeOffset: {
              x: shakeMag > 0 ? (Math.random() - 0.5) * shakeMag * 2 : 0,
              y: shakeMag > 0 ? (Math.random() - 0.5) * shakeMag * 2 : 0,
            },
            showDamageNumbers: prog.settings.damageNumbers,
            armoryLevels: prog.armoryLevels,
          });
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [finishBattle, startNextWave]);

  // Execute Airstrike at world coordinate
  const executeAirstrike = useCallback(
    (wx: number, wy: number) => {
      const sim = simRef.current;
      const skill = sim.skills.find((s) => s.id === 'AIRSTRIKE');
      if (!skill || skill.cooldownLeft > 0) return;

      skill.cooldownLeft = skill.cooldownMax;
      sim.skillsUsed += 1;
      onLiveStatIncrement({ skillsUsed: 1 });
      setTargetingSkillId(null);

      gameAudio.playExplosion(true);
      if (progress.settings.screenShake) {
        sim.shakeIntensity = 14;
        sim.shakeTime = 0.42;
      }

      sim.effects.push({
        id: nextUid('fx'),
        kind: 'AIRSTRIKE_JET',
        x: wx,
        y: wy,
        radius: 1,
        age: 0,
        duration: 0.85,
        color: '#111827',
      });

      const offsets = [
        { dx: -0.045, dy: 0.015 },
        { dx: 0, dy: 0 },
        { dx: 0.045, dy: -0.015 },
      ];
      offsets.forEach((off) => {
        sim.effects.push({
          id: nextUid('fx'),
          kind: 'EXPLOSION',
          x: wx + off.dx,
          y: wy + off.dy,
          radius: 0.088,
          age: 0,
          duration: 0.65,
          color: '#EF4444',
        });
      });

      const blastRadius = 0.145;
      const damage = 260 + stage.id * 70;
      for (const z of sim.zombies) {
        if (z.dead) continue;
        const d = Math.hypot(z.x - wx, (z.y - wy) * (9 / 16));
        if (d <= blastRadius) {
          z.hp -= damage;
          z.hitFlash = 0.14;
          sim.floatingTexts.push({
            id: nextUid('ft'),
            x: z.x,
            y: z.y - 0.03,
            text: `${damage}!`,
            color: '#FDE047',
            size: 19,
            age: 0,
            duration: 0.9,
          });
          if (z.hp <= 0) {
            z.dead = true;
            sim.kills += 1;
            if (z.type === 'BOSS') sim.bossKills += 1;
            const reward = ZOMBIE_BLUEPRINTS[z.type].reward;
            sim.funds += reward;
          }
        }
      }
      setFunds(sim.funds);
      setSkillsUI(sim.skills.map((s) => ({ ...s })));
    },
    [onLiveStatIncrement, progress.settings.screenShake, stage.id]
  );

  // Trigger instant skills or toggle Airstrike aiming
  const handleSkillClick = (skillId: SkillId) => {
    const sim = simRef.current;
    const sk = sim.skills.find((s) => s.id === skillId);
    if (!sk || sk.cooldownLeft > 0 || paused || outcome) return;

    if (skillId === 'AIRSTRIKE') {
      gameAudio.playClick();
      setSelectedPadIndex(null);
      setTargetingSkillId((prev) => (prev === 'AIRSTRIKE' ? null : 'AIRSTRIKE'));
      return;
    }

    if (skillId === 'CRYO_NOVA') {
      sk.cooldownLeft = sk.cooldownMax;
      sim.skillsUsed += 1;
      onLiveStatIncrement({ skillsUsed: 1 });
      gameAudio.playCryo();
      for (const z of sim.zombies) {
        if (z.dead) continue;
        z.freezeTimer = 4.5;
        z.hp -= 35;
        if (z.hp <= 0) {
          z.dead = true;
          sim.kills += 1;
          sim.funds += ZOMBIE_BLUEPRINTS[z.type].reward;
        }
      }
      sim.effects.push({
        id: nextUid('fx'),
        kind: 'CRYO_RING',
        x: 0.5,
        y: 0.5,
        radius: 0.65,
        age: 0,
        duration: 0.75,
        color: '#38BDF8',
      });
      setSkillsUI(sim.skills.map((s) => ({ ...s })));
      return;
    }

    if (skillId === 'OVERDRIVE') {
      sk.cooldownLeft = sk.cooldownMax;
      sim.overdriveTimer = 6.0;
      sim.skillsUsed += 1;
      onLiveStatIncrement({ skillsUsed: 1 });
      gameAudio.playBuild();
      setOverdriveActive(true);
      setSkillsUI(sim.skills.map((s) => ({ ...s })));
    }
  };

  // Canvas pointer handling (hit test pads or fire airstrike)
  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (paused || outcome) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const vp = computeViewportTransform(rect.width, rect.height);
    const wpt = canvasToWorld(cx, cy, vp);

    if (targetingSkillId === 'AIRSTRIKE') {
      executeAirstrike(wpt.x, wpt.y);
      return;
    }

    // Hit-test build pads (generous mobile touch radius!)
    let hitIdx: number | null = null;
    let bestDist = 0.055;
    stage.buildPads.forEach((pad, idx) => {
      const d = Math.hypot(pad.x - wpt.x, (pad.y - wpt.y) * (9 / 16));
      if (d < bestDist) {
        bestDist = d;
        hitIdx = idx;
      }
    });

    if (hitIdx !== null) {
      gameAudio.playClick();
      setSelectedPadIndex(hitIdx);
      setPreviewTowerType(null);
    } else {
      setSelectedPadIndex(null);
      setPreviewTowerType(null);
    }
  };

  const handleCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (targetingSkillId !== 'AIRSTRIKE') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const vp = computeViewportTransform(rect.width, rect.height);
    simRef.current.pointerWorld = canvasToWorld(e.clientX - rect.left, e.clientY - rect.top, vp);
  };

  // Build tower on selected pad
  const handleBuildTower = (type: TowerType) => {
    if (selectedPadIndex === null) return;
    const sim = simRef.current;
    const bp = TOWER_BLUEPRINTS[type];
    if (sim.funds < bp.cost) return;
    if (sim.towers.some((t) => t.padIndex === selectedPadIndex)) return;

    const pad = stage.buildPads[selectedPadIndex];
    sim.funds -= bp.cost;
    sim.towersBuilt += 1;
    onLiveStatIncrement({ towersBuilt: 1 });

    sim.towers.push({
      id: nextUid('tw'),
      padIndex: selectedPadIndex,
      x: pad.x,
      y: pad.y,
      type,
      level: 1,
      angle: 0,
      cooldown: 0.15,
      recoil: 0,
      muzzleFlash: 0,
      totalDamage: 0,
      kills: 0,
      priority: 'FIRST',
      buildAnim: 0,
    });
    sim.effects.push({
      id: nextUid('fx'),
      kind: 'BUILD_DUST',
      x: pad.x,
      y: pad.y,
      radius: 1,
      age: 0,
      duration: 0.4,
      color: '#FDE047',
    });
    gameAudio.playBuild();
    setFunds(sim.funds);
    setSelectedPadIndex(null);
    setPreviewTowerType(null);
  };

  // Upgrade selected tower
  const handleUpgradeTower = () => {
    if (selectedPadIndex === null) return;
    const sim = simRef.current;
    const tower = sim.towers.find((t) => t.padIndex === selectedPadIndex);
    if (!tower || tower.level >= 3) return;
    const bp = TOWER_BLUEPRINTS[tower.type];
    const cost = bp.upgradeCosts[tower.level - 1];
    if (sim.funds < cost) return;

    sim.funds -= cost;
    tower.level = (tower.level + 1) as 2 | 3;
    tower.buildAnim = 0.4;
    sim.effects.push({
      id: nextUid('fx'),
      kind: 'BUILD_DUST',
      x: tower.x,
      y: tower.y,
      radius: 1.2,
      age: 0,
      duration: 0.45,
      color: '#4ADE80',
    });
    gameAudio.playBuild();
    setFunds(sim.funds);
    setSelectedTowerSnapshot({ ...tower });
  };

  // Sell selected tower (70% refund)
  const handleSellTower = () => {
    if (selectedPadIndex === null) return;
    const sim = simRef.current;
    const idx = sim.towers.findIndex((t) => t.padIndex === selectedPadIndex);
    if (idx === -1) return;
    const tower = sim.towers[idx];
    const bp = TOWER_BLUEPRINTS[tower.type];
    let spent = bp.cost;
    if (tower.level >= 2) spent += bp.upgradeCosts[0];
    if (tower.level >= 3) spent += bp.upgradeCosts[1];
    const refund = Math.round(spent * 0.7);
    sim.funds += refund;
    sim.towers.splice(idx, 1);
    gameAudio.playCoin();
    setFunds(sim.funds);
    setSelectedPadIndex(null);
    setSelectedTowerSnapshot(null);
  };

  // Cycle target priority
  const handleCyclePriority = () => {
    if (selectedPadIndex === null) return;
    const tower = simRef.current.towers.find((t) => t.padIndex === selectedPadIndex);
    if (!tower) return;
    const order: TargetPriority[] = ['FIRST', 'STRONG', 'CLOSE'];
    tower.priority = order[(order.indexOf(tower.priority) + 1) % order.length];
    gameAudio.playClick();
    setSelectedTowerSnapshot({ ...tower });
  };

  // Smart clamped radial popover anchor so it never clips off mobile edges
  const clampedPopoverStyle = useMemo(() => {
    if (!padScreenPos) return null;
    const panelW = selectedTowerSnapshot ? 236 : 292;
    const panelH = selectedTowerSnapshot ? 148 : 132;
    const margin = 12;
    let left = padScreenPos.x - panelW / 2;
    let top = padScreenPos.y - panelH - 34;
    if (top < 64) top = padScreenPos.y + 30;
    left = Math.max(margin, Math.min(canvasSize.w - panelW - margin, left));
    top = Math.max(60, Math.min(canvasSize.h - panelH - 14, top));
    return { left, top, width: panelW };
  }, [padScreenPos, selectedTowerSnapshot, canvasSize]);

  const hasNextStage = STAGES.some((s) => s.id === stage.id + 1);

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden bg-[#10151A] select-none">
      {/* FULL-BLEED BATTLEFIELD CANVAS */}
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointer}
        onPointerMove={handleCanvasMove}
        className={`block w-full h-full ${targetingSkillId ? 'cursor-crosshair' : 'cursor-pointer'}`}
      />

      {/* TOP-LEFT COMPACT TACTICAL RESOURCE & WAVE HUD (Safe-area aware) */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 sm:top-3 sm:left-3 pl-[var(--safe-left)] pt-[var(--safe-top)] flex flex-wrap items-center gap-2 z-20">
        {/* Base HP */}
        <div className="hud-bar-bevel rounded-xl px-3 py-1.5 flex items-center gap-2">
          <FortressShieldIcon className="w-5 h-5 shrink-0" />
          <div className="leading-none">
            <div className="text-[10px] font-bold text-slate-400">堡垒耐久</div>
            <div className="font-numeric text-sm font-black text-emerald-300">
              {baseHp}
              <span className="text-[11px] text-slate-400 font-semibold">/{maxBaseHp}</span>
            </div>
          </div>
        </div>

        {/* Tactical Gold */}
        <div className="hud-bar-bevel rounded-xl px-3 py-1.5 flex items-center gap-2">
          <GoldCoinIcon className="w-5 h-5 shrink-0" />
          <div className="leading-none">
            <div className="text-[10px] font-bold text-slate-400">战备资金</div>
            <div className="font-numeric text-sm font-black text-amber-300">${funds}</div>
          </div>
        </div>

        {/* Wave Progress + Early Call Button */}
        <div className="hud-bar-bevel rounded-xl px-3 py-1.5 flex items-center gap-2.5">
          <div className="leading-none">
            <div className="text-[10px] font-bold text-slate-400">{stage.name}</div>
            <div className="font-numeric text-sm font-black text-white">
              波次 {Math.max(1, waveIndex)}/{stage.waves.length}
              <span className="ml-2 text-xs text-slate-400">击杀 {killsCount}</span>
            </div>
          </div>
          {canCallEarly && !outcome && waveIndex < stage.waves.length && (
            <button
              onClick={() => startNextWave(true)}
              className="pointer-events-auto min-h-[34px] px-2.5 rounded-lg game-btn-amber text-xs font-black flex items-center gap-1 whitespace-nowrap"
            >
              <SkipForward className="w-3.5 h-3.5" />
              <span>{waveIndex === 0 ? `出击 (${waveCountdown}s)` : `提前出波 +$25`}</span>
            </button>
          )}
        </div>
      </div>

      {/* TOP-CENTER BOSS HEALTH BAR (Only when Titan Boss is on field) */}
      {bossBanner && (
        <div className="pointer-events-none absolute top-14 sm:top-3 left-1/2 -translate-x-1/2 z-20 w-[min(320px,62vw)]">
          <div className="hud-bar-bevel rounded-xl px-3 py-1.5 border-red-500/70">
            <div className="flex items-center justify-between text-xs font-black mb-1">
              <span className="text-red-300">{bossBanner.name}</span>
              <span className="font-numeric text-red-200">
                {bossBanner.hp} / {bossBanner.maxHp}
              </span>
            </div>
            <div className="h-2.5 bg-slate-900 rounded-full overflow-hidden border border-red-900/80">
              <div
                className="h-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 transition-all duration-100"
                style={{ width: `${Math.max(0, (bossBanner.hp / bossBanner.maxHp) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* TOP-RIGHT COMPACT CONTROL CLUSTER (44px+ touch targets) */}
      <div className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 pr-[var(--safe-right)] pt-[var(--safe-top)] flex items-center gap-2 z-20">
        <button
          onClick={() => {
            gameAudio.playClick();
            setSpeedMult((s) => (s === 1 ? 2 : 1));
          }}
          className={`min-w-[46px] min-h-[44px] px-2.5 rounded-xl font-numeric text-xs font-black flex items-center justify-center gap-1 ${
            speedMult === 2 ? 'game-btn-amber' : 'game-btn-steel'
          }`}
          aria-label="切换战斗倍速"
        >
          <FastForward className="w-4 h-4" />
          <span>{speedMult}x</span>
        </button>

        <button
          onClick={onToggleSfx}
          className="min-w-[44px] min-h-[44px] rounded-xl game-btn-steel flex items-center justify-center"
          aria-label="切换音效"
        >
          {progress.settings.sfxEnabled ? (
            <Volume2 className="w-4 h-4 text-emerald-300" />
          ) : (
            <VolumeX className="w-4 h-4 text-slate-400" />
          )}
        </button>

        <button
          onClick={() => {
            gameAudio.playClick();
            setPaused((p) => !p);
          }}
          className="min-w-[44px] min-h-[44px] rounded-xl game-btn-steel flex items-center justify-center"
          aria-label="暂停战斗"
        >
          {paused ? <Play className="w-4 h-4 text-amber-300" /> : <Pause className="w-4 h-4" />}
        </button>
      </div>

      {/* AIRSTRIKE AIMING BANNER */}
      {targetingSkillId === 'AIRSTRIKE' && (
        <div className="absolute bottom-24 sm:bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 hud-bar-bevel border-red-400/80 rounded-xl px-4 py-2">
          <Crosshair className="w-4 h-4 text-red-400 animate-spin" />
          <span className="text-xs sm:text-sm font-black text-red-100 whitespace-nowrap">
            点击道路任意位置呼叫 A-10 地毯式空袭
          </span>
          <button
            onClick={() => setTargetingSkillId(null)}
            className="min-h-[32px] px-2.5 rounded-lg bg-slate-800 text-slate-200 text-xs font-bold border border-slate-600"
          >
            取消
          </button>
        </div>
      )}

      {/* FLOATING ON-PAD RADIAL BUILD / UPGRADE PANEL (Never blocks whole screen!) */}
      {selectedPadIndex !== null && clampedPopoverStyle && !outcome && (
        <div
          style={{
            left: `${clampedPopoverStyle.left}px`,
            top: `${clampedPopoverStyle.top}px`,
            width: `${clampedPopoverStyle.width}px`,
          }}
          className="absolute z-30 game-panel-warm rounded-2xl p-2.5 animate-in fade-in zoom-in-95 duration-150"
        >
          {!selectedTowerSnapshot ? (
            /* BUILD NEW TOWER SELECTOR */
            <div>
              <div className="flex items-center justify-between px-1 pb-2">
                <span className="text-xs font-black text-amber-200">选择部署防御炮台</span>
                <button
                  onClick={() => {
                    setSelectedPadIndex(null);
                    setPreviewTowerType(null);
                  }}
                  className="w-7 h-7 rounded-lg bg-slate-800/80 flex items-center justify-center text-slate-300"
                  aria-label="关闭建造面板"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {TOWER_ORDER.map((type) => {
                  const bp = TOWER_BLUEPRINTS[type];
                  const affordable = funds >= bp.cost;
                  const isPreview = previewTowerType === type;
                  return (
                    <button
                      key={type}
                      onMouseEnter={() => setPreviewTowerType(type)}
                      onClick={() => {
                        if (!affordable) return;
                        handleBuildTower(type);
                      }}
                      disabled={!affordable}
                      className={`rounded-xl p-1.5 flex flex-col items-center border transition-all min-h-[82px] ${
                        affordable
                          ? isPreview
                            ? 'bg-amber-500/25 border-amber-300 scale-[1.03]'
                            : 'bg-slate-800/90 border-slate-600 hover:border-amber-400 active:scale-95'
                          : 'bg-slate-900/70 border-slate-800 opacity-50 cursor-not-allowed'
                      }`}
                    >
                      <TowerIllustration type={type} className="w-10 h-10" />
                      <span className="text-[11px] font-black text-slate-100 leading-tight whitespace-nowrap">
                        {bp.shortName}
                      </span>
                      <span
                        className={`font-numeric text-[11px] font-black ${
                          affordable ? 'text-amber-300' : 'text-red-400'
                        }`}
                      >
                        ${bp.cost}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* UPGRADE / SELL / TARGET PRIORITY PANEL */
            (() => {
              const bp = TOWER_BLUEPRINTS[selectedTowerSnapshot.type];
              const isMax = selectedTowerSnapshot.level >= 3;
              const upgCost = isMax ? 0 : bp.upgradeCosts[selectedTowerSnapshot.level - 1];
              const canUpgrade = !isMax && funds >= upgCost;
              let spent = bp.cost;
              if (selectedTowerSnapshot.level >= 2) spent += bp.upgradeCosts[0];
              if (selectedTowerSnapshot.level >= 3) spent += bp.upgradeCosts[1];
              const refund = Math.round(spent * 0.7);

              return (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <TowerIllustration type={selectedTowerSnapshot.type} className="w-9 h-9 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-black text-amber-100 truncate">
                          {bp.shortName} · Lv.{selectedTowerSnapshot.level}
                        </div>
                        <div className="text-[11px] text-slate-300 font-numeric">
                          击杀 {selectedTowerSnapshot.kills} · 伤害 {selectedTowerSnapshot.totalDamage}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedPadIndex(null)}
                      className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center text-slate-300 shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-1.5">
                    <button
                      onClick={handleCyclePriority}
                      className="flex-1 min-h-[36px] px-2 rounded-lg bg-slate-800/90 border border-slate-600 text-[11px] font-bold text-sky-200 hover:border-sky-400 whitespace-nowrap"
                    >
                      目标：{PRIORITY_LABELS[selectedTowerSnapshot.priority]}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={handleUpgradeTower}
                      disabled={!canUpgrade}
                      className={`min-h-[42px] px-2 rounded-xl text-xs font-black flex items-center justify-center gap-1 whitespace-nowrap ${
                        isMax
                          ? 'bg-slate-800 text-amber-300 border border-amber-500/40 cursor-default'
                          : canUpgrade
                          ? 'game-btn-emerald'
                          : 'bg-slate-800/80 text-slate-400 border border-slate-700 cursor-not-allowed'
                      }`}
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>{isMax ? '已满级' : `升级 $${upgCost}`}</span>
                    </button>

                    <button
                      onClick={handleSellTower}
                      className="min-h-[42px] px-2 rounded-xl game-btn-crimson text-xs font-black flex items-center justify-center gap-1 whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>拆除 +${refund}</span>
                    </button>
                  </div>
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* BOTTOM-LEFT SUBTLE HINT (Hidden once first tower is built to keep battlefield spacious) */}
      {simRef.current.towers.length === 0 && !selectedPadIndex && !outcome && (
        <div className="pointer-events-none absolute bottom-3 left-3 pl-[var(--safe-left)] pb-[var(--safe-bottom)] z-20">
          <div className="hud-bar-bevel rounded-xl px-3.5 py-2 text-xs font-bold text-amber-200">
            点击战场上的 <span className="text-amber-400 font-black">+ 战术基座</span> 部署防御炮台
          </div>
        </div>
      )}

      {/* BOTTOM-RIGHT ERGONOMIC THUMB-ZONE ACTIVE SKILLS */}
      <div className="absolute bottom-2.5 right-2.5 sm:bottom-3.5 sm:right-4 pr-[var(--safe-right)] pb-[var(--safe-bottom)] flex items-end gap-2.5 z-20">
        {skillsUI.map((sk) => {
          const onCd = sk.cooldownLeft > 0;
          const pct = onCd ? (sk.cooldownLeft / sk.cooldownMax) * 100 : 0;
          const isArmed = targetingSkillId === sk.id;
          const isRunning = sk.id === 'OVERDRIVE' && overdriveActive;

          return (
            <button
              key={sk.id}
              onClick={() => handleSkillClick(sk.id)}
              disabled={onCd}
              title={sk.description}
              className={`relative w-[58px] h-[58px] sm:w-[66px] sm:h-[66px] rounded-2xl flex flex-col items-center justify-center overflow-hidden border-2 transition-transform active:scale-95 ${
                isArmed || isRunning
                  ? 'border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.65)] scale-105'
                  : onCd
                  ? 'border-slate-700 bg-slate-900/90 opacity-75 cursor-not-allowed'
                  : 'border-slate-300/75 shadow-[0_5px_0_#0f172a,0_8px_16px_rgba(0,0,0,0.55)] hover:brightness-110'
              }`}
              style={{
                background: onCd
                  ? '#171E26'
                  : `linear-gradient(180deg, ${sk.accent}E6 0%, #1E293B 100%)`,
              }}
            >
              <SkillIcon id={sk.id} className="w-7 h-7 sm:w-8 sm:h-8 drop-shadow" />
              <span className="text-[10px] sm:text-[11px] font-black text-white game-text-outline leading-none mt-0.5">
                {sk.shortName}
              </span>
              {onCd && (
                <>
                  <div
                    className="absolute inset-x-0 bottom-0 bg-black/70"
                    style={{ height: `${pct}%` }}
                  />
                  <span className="absolute inset-0 flex items-center justify-center font-numeric text-base font-black text-white game-text-outline">
                    {Math.ceil(sk.cooldownLeft)}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* PAUSE MODAL */}
      {paused && !outcome && (
        <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="game-panel-warm w-full max-w-sm rounded-2xl p-5 space-y-4 text-center">
            <h2 className="text-xl font-black text-amber-100 game-text-outline">战斗已暂停</h2>
            <p className="text-xs text-slate-300">
              {stage.code} · {stage.name}（波次 {Math.max(1, waveIndex)}/{stage.waves.length}）
            </p>
            <div className="space-y-2.5 pt-1">
              <button
                onClick={() => {
                  gameAudio.playClick();
                  setPaused(false);
                }}
                className="w-full min-h-[48px] rounded-xl game-btn-amber font-black text-sm flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                <span>继续坚守防线</span>
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => {
                    gameAudio.playClick();
                    resetBattle();
                  }}
                  className="min-h-[44px] rounded-xl game-btn-steel font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>重新开始</span>
                </button>
                <button
                  onClick={() => {
                    gameAudio.playClick();
                    onOpenSettings();
                  }}
                  className="min-h-[44px] rounded-xl game-btn-steel font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <Settings className="w-4 h-4" />
                  <span>系统设置</span>
                </button>
              </div>
              <button
                onClick={() => {
                  gameAudio.playClick();
                  onExitToLobby();
                }}
                className="w-full min-h-[44px] rounded-xl game-btn-crimson font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Home className="w-4 h-4" />
                <span>撤离并返回大厅</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT SETTLEMENT MODAL */}
      {outcome && (
        <div className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="game-panel-warm w-full max-w-md rounded-2xl overflow-hidden">
            {/* Banner Header */}
            <div
              className={`px-6 py-4 text-center border-b ${
                outcome.victory
                  ? 'bg-gradient-to-b from-amber-500/35 to-amber-900/20 border-amber-500/40'
                  : 'bg-gradient-to-b from-red-600/35 to-red-950/20 border-red-500/40'
              }`}
            >
              <div className="flex items-center justify-center gap-2 mb-1.5">
                {[1, 2, 3].map((idx) => (
                  <StarMedalIcon
                    key={idx}
                    filled={outcome.stars >= idx}
                    className={`w-9 h-9 transition-transform ${
                      outcome.stars >= idx ? 'scale-110 drop-shadow-[0_0_10px_rgba(251,191,36,0.7)]' : 'opacity-45'
                    }`}
                  />
                ))}
              </div>
              <h2
                className={`text-2xl font-black tracking-wider game-text-outline ${
                  outcome.victory ? 'text-amber-300' : 'text-red-400'
                }`}
              >
                {outcome.victory ? '防线坚守胜利！' : '防线失守撤退'}
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                {stage.code} · {stage.name}
              </p>
            </div>

            {/* Stats & Rewards */}
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="bg-slate-900/75 border border-slate-700/70 rounded-xl py-2.5 px-2">
                  <div className="text-[11px] text-slate-400">消灭丧尸</div>
                  <div className="font-numeric text-lg font-black text-white">{outcome.kills}</div>
                </div>
                <div className="bg-slate-900/75 border border-slate-700/70 rounded-xl py-2.5 px-2">
                  <div className="text-[11px] text-slate-400">剩余耐久</div>
                  <div className="font-numeric text-lg font-black text-emerald-400">
                    {outcome.remainingHp}/{outcome.maxHp}
                  </div>
                </div>
                <div className="bg-slate-900/75 border border-slate-700/70 rounded-xl py-2.5 px-2">
                  <div className="text-[11px] text-slate-400">建造炮台</div>
                  <div className="font-numeric text-lg font-black text-amber-300">
                    {outcome.towersBuilt}
                  </div>
                </div>
              </div>

              <div className="bg-slate-900/80 border border-amber-500/30 rounded-xl px-4 py-3 flex items-center justify-between">
                <span className="text-xs font-bold text-amber-200">战役结算奖励</span>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5 font-numeric text-sm font-black text-amber-300">
                    <GoldCoinIcon className="w-5 h-5" />
                    <span>+{outcome.earnedGold}</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-numeric text-sm font-black text-sky-300">
                    <TechChipIcon className="w-5 h-5" />
                    <span>+{outcome.earnedChips}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  onClick={() => {
                    gameAudio.playClick();
                    onExitToLobby();
                  }}
                  className="flex-1 min-h-[46px] rounded-xl game-btn-steel font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <Home className="w-4 h-4" />
                  <span>返回大厅</span>
                </button>
                <button
                  onClick={() => {
                    gameAudio.playClick();
                    resetBattle();
                  }}
                  className="flex-1 min-h-[46px] rounded-xl game-btn-steel font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>再战一次</span>
                </button>
                {outcome.victory && hasNextStage && (
                  <button
                    onClick={() => {
                      gameAudio.playClick();
                      onNextStage(stage.id + 1);
                    }}
                    className="flex-1 min-h-[46px] rounded-xl game-btn-amber font-black text-xs flex items-center justify-center gap-1.5"
                  >
                    <Play className="w-4 h-4" />
                    <span>下一防区</span>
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
