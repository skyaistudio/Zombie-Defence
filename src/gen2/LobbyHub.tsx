import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Crosshair,
  Footprints,
  Gem,
  Gift,
  HardHat,
  HelpCircle,
  Lock,
  Shield,
  ShieldAlert,
  Sparkles,
  Swords,
  User,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  computeHeroStats,
  EQUIP_SLOTS,
  GEN2_ASSETS,
  GEN2_MISSIONS,
  GEN2_STAGES,
  getEquipRarity,
  SKILL_META,
  SKILL_ORDER,
  TACTICAL_GEMS,
  WALL_MODULES,
} from './data';
import {
  EquipSlotId,
  GemEffectKey,
  Gen2Progress,
  Gen2Screen,
  SkillFamily,
  WallModuleId,
  WeatherType,
} from './types';
import { ElementSymbolIcon, Gen2SkillIcon, TacticalGemIcon } from './icons';
import { GoldCoinIcon, StarMedalIcon, TechChipIcon } from '../components/GameIcons';
import { gameAudio } from '../game/audio';

interface LobbyHubProps {
  screen: Exclude<Gen2Screen, 'BATTLE'>;
  progress: Gen2Progress;
  selectedStageId: number;
  onSelectStage: (id: number) => void;
  onChangeTab: (tab: Exclude<Gen2Screen, 'BATTLE'>) => void;
  onStartBattle: () => void;
  onToggleSfx: () => void;
  onUpgradeEquip: (slotId: EquipSlotId, goldCost: number, bpCost: number) => void;
  onUpgradeAllEquip: () => void;
  onPromoteHeroRank: (goldCost: number, gemCost: number) => void;
  onToggleGem: (gemId: string) => void;
  onUpgradeSkill: (fam: SkillFamily, goldCost: number, manualCost: number) => void;
  onUpgradeWallMeta: (modId: WallModuleId, goldCost: number, gemCost: number) => void;
  onClaimMission: (id: string, gold: number, blueprints: number, manuals: number) => void;
  onPatrolLoot: () => void;
}

interface TipPayload {
  title: string;
  subtitle?: string;
  lines: string[];
  accent?: string;
}

const WEATHER_BADGE: Record<WeatherType, { label: string; icon: React.ReactNode; cls: string }> = {
  DUST: {
    label: '尘雾',
    icon: <Wind className="w-3.5 h-3.5" />,
    cls: 'bg-amber-500/25 text-amber-200 border-amber-400/50',
  },
  ACID_RAIN: {
    label: '酸雨',
    icon: <CloudRain className="w-3.5 h-3.5" />,
    cls: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50',
  },
  SANDSTORM: {
    label: '沙暴',
    icon: <CloudLightning className="w-3.5 h-3.5" />,
    cls: 'bg-orange-500/25 text-orange-200 border-orange-400/50',
  },
  BLIZZARD: {
    label: '暴雪',
    icon: <CloudSnow className="w-3.5 h-3.5" />,
    cls: 'bg-sky-500/25 text-sky-200 border-sky-400/50',
  },
};

// Pure numeric / symbolic corner marker for gems (no text sentences!)
const GEM_CORNER_SYMBOL: Record<GemEffectKey, string> = {
  START_CRYO: '★',
  CRIT_BOOST: '+12%',
  ELECTRO_SHIELD_BREAK: '+60%',
  WALL_DAMAGE_REDUCE: '-18%',
  START_THERMO: '★',
  ULT_CHARGE_SPEED: '+45%',
};

function getEquipCost(level: number) {
  return {
    gold: Math.round(180 * Math.pow(1.42, level - 1)),
    blueprints: 3 + level * 2,
  };
}

function getSkillCost(level: number) {
  return {
    gold: Math.round(240 * Math.pow(1.48, level - 1)),
    manuals: 3 + level * 2,
  };
}

function getWallMetaCost(level: number) {
  return {
    gold: Math.round(360 * Math.pow(1.6, level)),
    gems: 35 + level * 30,
  };
}

function getHeroRankCost(rank: number) {
  return {
    gold: Math.round(620 * Math.pow(1.75, rank - 1)),
    gems: 55 * rank,
  };
}

function EquipSlotIcon({ id, className = 'w-5 h-5' }: { id: EquipSlotId; className?: string }) {
  switch (id) {
    case 'HELMET':
      return <HardHat className={className} />;
    case 'ARMOR':
      return <Shield className={className} />;
    case 'GLOVES':
      return <Crosshair className={className} />;
    case 'BRACER':
      return <Zap className={className} />;
    case 'PANTS':
      return <ShieldAlert className={className} />;
    case 'BOOTS':
      return <Footprints className={className} />;
  }
}

export const LobbyHub: React.FC<LobbyHubProps> = ({
  screen,
  progress,
  selectedStageId,
  onSelectStage,
  onChangeTab,
  onStartBattle,
  onToggleSfx,
  onUpgradeEquip,
  onUpgradeAllEquip,
  onPromoteHeroRank,
  onToggleGem,
  onUpgradeSkill,
  onUpgradeWallMeta,
  onClaimMission,
  onPatrolLoot,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<EquipSlotId>('HELMET');
  const [selectedGemId, setSelectedGemId] = useState<string>(TACTICAL_GEMS[0].id);
  const [patrolToast, setPatrolToast] = useState<string | null>(null);
  const [patrolCooldown, setPatrolCooldown] = useState<number>(0);
  const [baseSubTab, setBaseSubTab] = useState<'WALL' | 'MISSIONS'>('WALL');
  const [activeTip, setActiveTip] = useState<TipPayload | null>(null);

  React.useEffect(() => {
    if (patrolCooldown <= 0) return;
    const id = window.setInterval(() => {
      setPatrolCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [patrolCooldown]);

  const heroStats = useMemo(() => computeHeroStats(progress), [progress]);
  const stageIdx = Math.max(
    0,
    GEN2_STAGES.findIndex((s) => s.id === selectedStageId)
  );
  const stage = GEN2_STAGES[stageIdx] ?? GEN2_STAGES[0];
  const stageStars = progress.stageStars[stage.id] ?? 0;

  const canUpgradeAnyEquip = EQUIP_SLOTS.some((slot) => {
    const lvl = progress.equipmentLevels[slot.id] ?? 1;
    if (lvl >= 15) return false;
    const c = getEquipCost(lvl);
    return progress.gold >= c.gold && progress.blueprints >= c.blueprints;
  });

  const canUpgradeAnySkill = SKILL_ORDER.some((fam) => {
    const lvl = progress.skillLevels[fam] ?? 1;
    if (lvl >= 10) return false;
    const c = getSkillCost(lvl);
    return progress.gold >= c.gold && progress.manuals >= c.manuals;
  });

  const claimableMissionsCount = GEN2_MISSIONS.filter((m) => {
    const cur = progress.stats[m.statKey] ?? 0;
    return cur >= m.target && !progress.claimedMissions.includes(m.id);
  }).length;

  const canUpgradeAnyWall = (Object.keys(WALL_MODULES) as WallModuleId[]).some((modId) => {
    const lvl = progress.wallMetaLevels[modId] ?? 0;
    if (lvl >= 5) return false;
    const c = getWallMetaCost(lvl);
    return progress.gold >= c.gold && progress.gems >= c.gems;
  });

  const powerRatio = heroStats.combatPower / Math.max(1, stage.recommendedPower);
  const powerColor =
    powerRatio >= 1.05
      ? 'text-emerald-300 border-emerald-400/50 bg-emerald-500/20'
      : powerRatio >= 0.82
        ? 'text-amber-300 border-amber-400/50 bg-amber-500/20'
        : 'text-rose-300 border-rose-400/50 bg-rose-500/20';

  const activeEquipSlot = EQUIP_SLOTS.find((s) => s.id === selectedSlot) ?? EQUIP_SLOTS[0];
  const activeEquipLevel = progress.equipmentLevels[selectedSlot] ?? 1;
  const activeEquipCost = getEquipCost(activeEquipLevel);
  const activeEquipRarity = getEquipRarity(activeEquipLevel);
  const canAffordSelectedEquip =
    activeEquipLevel < 15 &&
    progress.gold >= activeEquipCost.gold &&
    progress.blueprints >= activeEquipCost.blueprints;

  const heroRankCost = getHeroRankCost(progress.heroRank);
  const canPromoteHero =
    progress.heroRank < 5 &&
    progress.gold >= heroRankCost.gold &&
    progress.gems >= heroRankCost.gems;

  const selectedGem = TACTICAL_GEMS.find((g) => g.id === selectedGemId) ?? TACTICAL_GEMS[0];
  const selectedGemOwned = progress.ownedGemIds.includes(selectedGem.id);
  const selectedGemEquipped = progress.equippedGemIds.includes(selectedGem.id);

  const openTip = (tip: TipPayload) => {
    gameAudio.playClick();
    setActiveTip(tip);
  };

  const triggerPatrol = () => {
    if (patrolCooldown > 0) return;
    gameAudio.playCoin();
    onPatrolLoot();
    setPatrolCooldown(60);
    setPatrolToast('+160 金 · +3 图 · +2 册');
    window.setTimeout(() => setPatrolToast(null), 2200);
  };

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden bg-[#0E1318] select-none">
      {/* FULL-BLEED LIVING FORTRESS BACKDROP */}
      <div className="absolute inset-0 pointer-events-none">
        <img
          src={GEN2_ASSETS.lobbyBaseBg}
          alt="末日防线堡垒基地"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-85"
        />
        <div
          className={`absolute inset-0 transition-colors duration-300 ${
            screen === 'LOBBY'
              ? 'bg-gradient-to-b from-[#0B1016]/80 via-[#0B1016]/25 to-[#0B1016]/95'
              : 'bg-[#0B1016]/90 backdrop-blur-[2px]'
          }`}
        />
      </div>

      {/* TOP COMMANDER & 4-RESOURCE HEADER */}
      <header className="relative z-20 px-2.5 pt-2.5 pb-2 bg-gradient-to-b from-[#0E1319]/96 to-[#0E1319]/65 border-b border-slate-600/70 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => {
              gameAudio.playClick();
              onChangeTab('HERO');
            }}
            className="flex items-center gap-2 text-left min-w-0"
          >
            <div className="relative w-12 h-12 ui-socket-steel p-[5px] shrink-0">
              <div className="relative w-full h-full overflow-hidden bg-slate-900">
                <img
                  src={GEN2_ASSETS.heroPortrait}
                  alt="指挥官莉娅"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-0 inset-x-0 bg-black/80 text-center font-numeric text-[8.5px] font-black text-amber-300 leading-tight">
                  Lv.{progress.heroLevel}
                </span>
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-xs font-black text-white game-text-outline whitespace-nowrap">莉娅</span>
                <span className="px-1 py-0.5 bg-amber-500/25 border border-amber-400/60 font-numeric text-[9px] font-black text-amber-300 leading-none shrink-0">
                  ★{progress.heroRank}
                </span>
              </div>
              <div className="font-numeric text-[11px] font-black text-amber-400 game-text-outline flex items-center gap-1 mt-0.5">
                <Swords className="w-3 h-3" />
                <span>{heroStats.combatPower.toLocaleString()}</span>
              </div>
            </div>
          </button>

          <button
            onClick={onToggleSfx}
            aria-label="音效开关"
            className="w-10 h-10 ui-socket-steel flex items-center justify-center text-slate-200 shrink-0"
          >
            {progress.sfxEnabled ? (
              <Volume2 className="w-4 h-4 text-amber-300" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
          </button>
        </div>

        {/* 4 Textured Gunmetal Currency Plates */}
        <div className="grid grid-cols-4 gap-1 mt-2">
          <div className="hud-bar-compact px-1 py-0 flex items-center justify-between gap-1">
            <GoldCoinIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="font-numeric text-[10px] font-black text-amber-300 game-text-outline whitespace-nowrap">
              {progress.gold}
            </span>
          </div>
          <div className="hud-bar-compact px-1 py-0 flex items-center justify-between gap-1">
            <Wrench className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="font-numeric text-[10px] font-black text-sky-300 game-text-outline whitespace-nowrap">
              {progress.blueprints}
            </span>
          </div>
          <div className="hud-bar-compact px-1 py-0 flex items-center justify-between gap-1">
            <BookOpen className="w-3.5 h-3.5 text-purple-400 shrink-0" />
            <span className="font-numeric text-[10px] font-black text-purple-300 game-text-outline whitespace-nowrap">
              {progress.manuals}
            </span>
          </div>
          <div className="hud-bar-compact px-1 py-0 flex items-center justify-between gap-1">
            <TechChipIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="font-numeric text-[10px] font-black text-cyan-300 game-text-outline whitespace-nowrap">
              {progress.gems}
            </span>
          </div>
        </div>
      </header>

      {/* PATROL TOAST */}
      {patrolToast && (
        <div className="absolute top-[98px] inset-x-3 z-40 pointer-events-none flex justify-center">
          <div className="px-3.5 py-1.5 rounded-xl bg-emerald-950/95 border border-emerald-400/80 text-emerald-200 font-numeric text-xs font-black shadow-lg">
            {patrolToast}
          </div>
        </div>
      )}

      {/* MAIN CONTENT AREA */}
      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto game-scroll px-3 py-2.5">
        {/* ======================== TAB 1: LOBBY (战斗出征 - 纯视觉零大段文字) ======================== */}
        {screen === 'LOBBY' && (
          <div className="h-full flex flex-col justify-between gap-2.5">
            {/* Top Utility Strip: 3 Riveted Steel Gem Sockets + Textured Emerald Supply Button */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {[0, 1, 2].map((idx) => {
                  const gid = progress.equippedGemIds[idx];
                  const gem = TACTICAL_GEMS.find((g) => g.id === gid);
                  return (
                    <button
                      key={idx}
                      onClick={() => {
                        if (gem) {
                          openTip({
                            title: gem.name,
                            subtitle: `宝石效果 · ${gem.shortTag}`,
                            lines: [gem.desc, '可在【角色】页自由更换镶嵌槽位'],
                            accent: gem.color,
                          });
                        } else {
                          gameAudio.playClick();
                          onChangeTab('HERO');
                        }
                      }}
                      className={`relative w-11 h-11 ui-socket-steel flex items-center justify-center ${
                        gem ? '' : 'opacity-70 text-slate-400'
                      }`}
                      aria-label={gem ? gem.name : '空宝石槽'}
                    >
                      {gem ? (
                        <>
                          <TacticalGemIcon
                            effectKey={gem.effectKey}
                            rarity={gem.rarity}
                            color={gem.color}
                            className="w-7 h-7"
                          />
                          <span className="absolute -bottom-0.5 -right-0.5 px-1 bg-[#10151b] border border-slate-500/80 font-numeric text-[8px] font-black text-white leading-tight">
                            {GEM_CORNER_SYMBOL[gem.effectKey]}
                          </span>
                        </>
                      ) : (
                        <Gem className="w-4 h-4 opacity-50" />
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={triggerPatrol}
                disabled={patrolCooldown > 0}
                className={`shrink-0 min-h-[40px] px-2 text-xs font-black flex items-center gap-1.5 ${
                  patrolCooldown > 0 ? 'game-btn-disabled' : 'game-btn-emerald'
                }`}
              >
                <Gift className="w-4 h-4" />
                <span className="font-numeric">
                  {patrolCooldown > 0 ? `${patrolCooldown}s` : '补给'}
                </span>
              </button>
            </div>

            {/* Bottom Riveted Armored Stage Card & Gold Deploy CTA */}
            <div className="mt-auto space-y-2 pb-1">
              <div className="game-panel overflow-hidden">
                {/* Stage Artwork Banner inside riveted military frame */}
                <div className="relative h-[148px] w-full overflow-hidden">
                  <img
                    src={stage.mapPreview}
                    alt={stage.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0D131C] via-[#0D131C]/30 to-black/35" />

                  <button
                    onClick={() => {
                      gameAudio.playClick();
                      const prev = GEN2_STAGES[(stageIdx - 1 + GEN2_STAGES.length) % GEN2_STAGES.length];
                      onSelectStage(prev.id);
                    }}
                    aria-label="上一关"
                    className="absolute left-1.5 top-1/2 -translate-y-1/2 w-10 h-10 ui-socket-steel flex items-center justify-center text-white"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => {
                      gameAudio.playClick();
                      const next = GEN2_STAGES[(stageIdx + 1) % GEN2_STAGES.length];
                      onSelectStage(next.id);
                    }}
                    aria-label="下一关"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 ui-socket-steel flex items-center justify-center text-white"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>

                  {/* Top Row: Weather Badge + Stars + Tips (?) */}
                  <div className="absolute top-2 inset-x-2 flex items-center justify-between gap-2">
                    <div
                      className={`px-2 py-0.5 border text-[10px] font-black flex items-center gap-1 ${WEATHER_BADGE[stage.weather].cls}`}
                    >
                      {WEATHER_BADGE[stage.weather].icon}
                      <span>{WEATHER_BADGE[stage.weather].label}</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center gap-0.5 bg-black/70 px-1.5 py-0.5 border border-slate-500/60">
                        {[1, 2, 3].map((st) => (
                          <StarMedalIcon key={st} filled={st <= stageStars} className="w-3.5 h-3.5" />
                        ))}
                      </div>
                      <button
                        onClick={() =>
                          openTip({
                            title: `SECTOR ${stage.code} · ${stage.name}`,
                            subtitle: stage.traitTitle,
                            lines: [
                              stage.traitDesc,
                              `共 ${stage.waves.length} 波尸潮 · 推荐战力 ${stage.recommendedPower}`,
                              `通关掉落：金币 ${stage.rewardGold} / 图纸 ${stage.rewardBlueprints} / 手册 ${stage.rewardManuals}`,
                            ],
                          })
                        }
                        aria-label="关卡情报"
                        className="w-8 h-8 ui-socket-steel flex items-center justify-center text-amber-300"
                      >
                        <HelpCircle className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Bottom Stage Title Overlay */}
                  <div className="absolute bottom-2 inset-x-2.5 flex items-end justify-between gap-2">
                    <div>
                      <div className="font-numeric text-[9.5px] font-black tracking-wider text-amber-400 game-text-outline">
                        STAGE {stage.code} · {stage.waves.length} WAVES
                      </div>
                      <h2 className="text-[15px] font-black text-white game-text-outline leading-tight">
                        {stage.name}
                      </h2>
                    </div>
                    <div className={`shrink-0 px-2 py-0.5 border font-numeric text-[10px] font-black flex items-center gap-1 ${powerColor}`}>
                      <Swords className="w-3 h-3" />
                      <span>{stage.recommendedPower}</span>
                    </div>
                  </div>
                </div>

                {/* Compact Symbol Strip */}
                <div className="px-2.5 py-2 bg-[#161C22]/90 flex items-center justify-between gap-2 border-t border-slate-700/70">
                  <button
                    onClick={() =>
                      openTip({
                        title: stage.traitTitle,
                        subtitle: `${stage.code} · ${stage.name}`,
                        lines: [stage.traitDesc],
                      })
                    }
                    className="flex items-center gap-1.5 flex-wrap"
                  >
                    {Object.entries(stage.elementModifiers).map(([el, mod]) => {
                      if (mod === 1) return null;
                      const isWeak = mod > 1;
                      const pct = Math.round((mod - 1) * 100);
                      return (
                        <span
                          key={el}
                          className={`px-1.5 py-0.5 border font-numeric text-[10px] font-black flex items-center gap-1 ${
                            isWeak
                              ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                              : 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                          }`}
                        >
                          <ElementSymbolIcon
                            element={el as 'FIRE' | 'ICE' | 'ELECTRIC' | 'PHYSICAL'}
                            className="w-3.5 h-3.5"
                          />
                          <span>{isWeak ? `+${pct}%` : `${pct}%`}</span>
                        </span>
                      );
                    })}
                    {Object.values(stage.elementModifiers).every((m) => m === 1) && (
                      <span className="px-2 py-0.5 border bg-slate-800/90 border-slate-600/70 text-[10px] font-black text-amber-200 flex items-center gap-1">
                        <ElementSymbolIcon element="FIRE" className="w-3.5 h-3.5" />
                        <span>油桶防线</span>
                      </span>
                    )}
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {GEN2_STAGES.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => {
                          gameAudio.playClick();
                          onSelectStage(s.id);
                        }}
                        className={`h-2 rounded-full transition-all ${
                          s.id === stage.id ? 'w-5 bg-amber-400' : 'w-2 bg-slate-600'
                        }`}
                        aria-label={`第 ${s.id} 关`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* PRIMARY DEPLOYMENT CTA (Riveted Gold-Amber Texture) */}
              <button
                onClick={() => {
                  gameAudio.playClick();
                  onStartBattle();
                }}
                className="w-full min-h-[56px] game-btn-amber font-black text-base tracking-wide flex items-center justify-center gap-2"
              >
                <Swords className="w-5 h-5" />
                <span>出征 · 第 {stage.code} 关</span>
              </button>
            </div>
          </div>
        )}

        {/* ======================== TAB 2: HERO (角色 / 6件装备 / 纯符号宝石槽) ======================== */}
        {screen === 'HERO' && (
          <div className="space-y-2.5 pb-3">
            {/* Hero Profile + Compact Stat Grid + Rank Promote */}
            <div className="game-panel-warm p-2 space-y-2">
              <div className="flex items-center gap-2.5">
                <div className="relative w-16 h-16 ui-socket-steel p-[6px] shrink-0">
                  <div className="relative w-full h-full overflow-hidden bg-slate-900">
                    <img
                      src={GEN2_ASSETS.heroPortrait}
                      alt="莉娅"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute bottom-0 inset-x-0 bg-black/80 text-center font-numeric text-[9.5px] font-black text-amber-300">
                      ★{progress.heroRank}/5
                    </div>
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <h3 className="text-sm font-black text-white game-text-outline">铁壁先锋 · 莉娅</h3>
                    <button
                      onClick={() =>
                        openTip({
                          title: '指挥官军阶觉醒',
                          subtitle: `当前 ★${progress.heroRank} / 5`,
                          lines: [
                            '每次进阶永久提升：攻击 +18、城墙耐久 +180、暴击率 +2%。',
                            '全局攻击力直接放大主武器与所有局内技能伤害！',
                          ],
                        })
                      }
                      className="w-7 h-7 ui-socket-steel flex items-center justify-center text-amber-300"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1 mt-1 text-[11px]">
                    <div className="bg-black/45 border border-slate-600/50 px-2 py-0.5 flex justify-between">
                      <span className="text-slate-300">攻击</span>
                      <span className="font-numeric font-black text-amber-300">{heroStats.totalAtk}</span>
                    </div>
                    <div className="bg-black/45 border border-slate-600/50 px-2 py-0.5 flex justify-between">
                      <span className="text-slate-300">暴击</span>
                      <span className="font-numeric font-black text-orange-300">
                        {Math.round(heroStats.critChance * 100)}%
                      </span>
                    </div>
                    <div className="bg-black/45 border border-slate-600/50 px-2 py-0.5 flex justify-between">
                      <span className="text-slate-300">城墙</span>
                      <span className="font-numeric font-black text-emerald-300">
                        +{heroStats.bonusWallHp}
                      </span>
                    </div>
                    <div className="bg-black/45 border border-slate-600/50 px-2 py-0.5 flex justify-between">
                      <span className="text-slate-300">减伤</span>
                      <span className="font-numeric font-black text-sky-300">
                        {Math.round(heroStats.wallDamageReduction * 100)}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <button
                onClick={() => {
                  if (!canPromoteHero) return;
                  gameAudio.playVictory();
                  onPromoteHeroRank(heroRankCost.gold, heroRankCost.gems);
                }}
                disabled={!canPromoteHero}
                className={`w-full min-h-[42px] font-black text-xs flex items-center justify-center gap-2 ${
                  progress.heroRank >= 5
                    ? 'game-btn-disabled text-emerald-300'
                    : canPromoteHero
                      ? 'game-btn-amber'
                      : 'game-btn-disabled'
                }`}
              >
                <Award className="w-4 h-4" />
                <span>
                  {progress.heroRank >= 5
                    ? '军阶已满'
                    : `军阶觉醒 · ${heroRankCost.gold}金 / ${heroRankCost.gems}核`}
                </span>
              </button>
            </div>

            {/* 6 EQUIPMENT SLOTS (High-Res 3D Artwork + Textured Military Panel) */}
            <div className="game-panel p-2 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Wrench className="w-4 h-4 text-sky-400" />
                  <span className="text-xs font-black text-white game-text-outline">军械装备</span>
                  <button
                    onClick={() =>
                      openTip({
                        title: '军械品质进阶',
                        lines: [
                          'Lv.1~4 精良（蓝） · 基础倍率 100%',
                          'Lv.5~9 史诗（紫） · 属性倍率 +18%',
                          'Lv.10~15 传说（橙） · 属性倍率 +35%',
                        ],
                      })
                    }
                    className="text-slate-300 hover:text-amber-300"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  onClick={() => {
                    if (!canUpgradeAnyEquip) return;
                    gameAudio.playBuild();
                    onUpgradeAllEquip();
                  }}
                  disabled={!canUpgradeAnyEquip}
                  className={`min-h-[34px] px-1.5 text-[11px] font-black ${
                    canUpgradeAnyEquip ? 'game-btn-emerald' : 'game-btn-disabled'
                  }`}
                >
                  一键强化
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {EQUIP_SLOTS.map((slot) => {
                  const lvl = progress.equipmentLevels[slot.id] ?? 1;
                  const rarity = getEquipRarity(lvl);
                  const cost = getEquipCost(lvl);
                  const affordable =
                    lvl < 15 && progress.gold >= cost.gold && progress.blueprints >= cost.blueprints;
                  const rarityMult = lvl >= 10 ? 1.35 : lvl >= 5 ? 1.18 : 1.0;
                  const curVal = Math.round((slot.baseValue + (lvl - 1) * slot.perLevel) * rarityMult);
                  const isSel = selectedSlot === slot.id;

                  return (
                    <button
                      key={slot.id}
                      onClick={() => {
                        gameAudio.playClick();
                        setSelectedSlot(slot.id);
                      }}
                      className={`relative aspect-square ui-socket-steel p-[5px] text-left transition-all ${
                        isSel ? 'scale-[1.03] brightness-110' : ''
                      }`}
                    >
                      <div
                        className={`relative w-full h-full overflow-hidden border-2 bg-gradient-to-b ${rarity.bg} ${
                          isSel
                            ? 'border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.5)]'
                            : `${rarity.border}/85`
                        }`}
                      >
                        <div className="absolute inset-0 flex items-center justify-center opacity-30">
                          <EquipSlotIcon id={slot.id} className="w-8 h-8 text-slate-300" />
                        </div>
                        <img
                          src={slot.image}
                          alt={slot.name}
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-black/80 to-transparent" />
                        <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/95 via-black/75 to-transparent" />

                        {affordable && (
                          <span className="absolute top-1 left-1 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-black/80 z-10" />
                        )}

                        <div className="absolute top-0.5 right-0.5 z-10 px-1 py-0.5 bg-black/80 border border-white/15 font-numeric text-[8.5px] font-black leading-none text-amber-200">
                          Lv.{lvl}
                        </div>

                        <div className="absolute inset-x-0.5 bottom-0.5 z-10 flex flex-col items-center text-center leading-tight">
                          <span className="text-[9.5px] font-black text-white game-text-outline whitespace-nowrap">
                            {slot.name}
                          </span>
                          <span className={`font-numeric text-[8.5px] font-black ${rarity.text}`}>
                            {slot.statType === 'ATK'
                              ? `攻+${curVal}`
                              : slot.statType === 'WALL_HP'
                                ? `墙+${curVal}`
                                : `暴+${curVal}%`}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Visual Selected Equipment Upgrade Bar */}
              <div className="hud-bar-compact px-1.5 py-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`relative w-10 h-10 overflow-hidden border-2 shrink-0 bg-slate-900 ${activeEquipRarity.border}`}
                  >
                    <img
                      src={activeEquipSlot.image}
                      alt={activeEquipSlot.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="leading-tight">
                    <div className="flex items-center gap-1">
                      <span className={`text-[11px] font-black whitespace-nowrap ${activeEquipRarity.text}`}>
                        {activeEquipSlot.name}
                      </span>
                      <button
                        onClick={() =>
                          openTip({
                            title: `[${activeEquipRarity.label}] ${activeEquipSlot.name}`,
                            subtitle: `当前等级 Lv.${activeEquipLevel}/15`,
                            lines: [
                              activeEquipSlot.desc,
                              activeEquipLevel < 5
                                ? `距离【史诗】品质还差 ${5 - activeEquipLevel} 级`
                                : activeEquipLevel < 10
                                  ? `距离【传说】品质还差 ${10 - activeEquipLevel} 级`
                                  : '已激活最高传说品质属性倍率！',
                            ],
                          })
                        }
                        className="text-slate-300 hover:text-amber-300 shrink-0"
                        aria-label="装备详情"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="font-numeric text-[9.5px] font-bold text-slate-300 mt-0.5 whitespace-nowrap">
                      {activeEquipRarity.label} · Lv.{activeEquipLevel}/15
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    if (!canAffordSelectedEquip) return;
                    gameAudio.playBuild();
                    onUpgradeEquip(selectedSlot, activeEquipCost.gold, activeEquipCost.blueprints);
                  }}
                  disabled={!canAffordSelectedEquip}
                  className={`shrink-0 min-h-[40px] px-1.5 font-black text-[10px] text-center leading-tight ${
                    activeEquipLevel >= 15
                      ? 'game-btn-disabled text-emerald-300'
                      : canAffordSelectedEquip
                        ? 'game-btn-amber'
                        : 'game-btn-disabled'
                  }`}
                >
                  {activeEquipLevel >= 15 ? (
                    '已满级'
                  ) : (
                    <div>
                      <div className="text-[10.5px]">强化</div>
                      <div className="font-numeric text-[8.5px] opacity-90 whitespace-nowrap">
                        {activeEquipCost.gold}金·{activeEquipCost.blueprints}图
                      </div>
                    </div>
                  )}
                </button>
              </div>
            </div>

            {/* PURE-SYMBOL TACTICAL GEM SOCKETS & JEWEL VAULT */}
            <div className="game-panel p-2 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Gem className="w-4 h-4 text-purple-400" />
                  <span className="text-xs font-black text-white game-text-outline">战术宝石</span>
                  <span className="font-numeric text-[11px] font-black text-purple-300">
                    {progress.equippedGemIds.length}/3
                  </span>
                </div>
                <button
                  onClick={() =>
                    openTip({
                      title: '战术宝石符号说明',
                      lines: TACTICAL_GEMS.map((g) => `${g.name}（${g.shortTag}）：${g.desc}`),
                    })
                  }
                  className="text-slate-300 hover:text-purple-300"
                  aria-label="宝石图鉴"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
              </div>

              {/* 3 Active Jewel Sockets (Riveted Steel Sockets) */}
              <div className="grid grid-cols-3 gap-2">
                {[0, 1, 2].map((idx) => {
                  const gid = progress.equippedGemIds[idx];
                  const gem = TACTICAL_GEMS.find((g) => g.id === gid);
                  return (
                    <button
                      key={idx}
                      onClick={() => {
                        if (!gem) return;
                        gameAudio.playClick();
                        setSelectedGemId(gem.id);
                      }}
                      className={`relative min-h-[60px] ui-socket-steel flex items-center justify-center ${
                        gem ? '' : 'opacity-65 text-slate-500'
                      }`}
                    >
                      {gem ? (
                        <>
                          <TacticalGemIcon
                            effectKey={gem.effectKey}
                            rarity={gem.rarity}
                            color={gem.color}
                            className="w-10 h-10"
                          />
                          <span className="absolute bottom-1 right-1.5 font-numeric text-[9.5px] font-black text-white game-text-outline">
                            {GEM_CORNER_SYMBOL[gem.effectKey]}
                          </span>
                        </>
                      ) : (
                        <Gem className="w-5 h-5 opacity-45" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* 6-Gem Pure Jewel Grid */}
              <div className="grid grid-cols-6 gap-1.5">
                {TACTICAL_GEMS.map((gem) => {
                  const owned = progress.ownedGemIds.includes(gem.id);
                  const equipped = progress.equippedGemIds.includes(gem.id);
                  const isSel = selectedGemId === gem.id;
                  return (
                    <button
                      key={gem.id}
                      onClick={() => {
                        gameAudio.playClick();
                        setSelectedGemId(gem.id);
                      }}
                      className={`relative aspect-square ui-socket-steel flex items-center justify-center transition-all ${
                        isSel
                          ? 'scale-105 brightness-125'
                          : !owned
                            ? 'opacity-45'
                            : ''
                      }`}
                      aria-label={gem.name}
                    >
                      <TacticalGemIcon
                        effectKey={gem.effectKey}
                        rarity={gem.rarity}
                        color={gem.color}
                        className="w-7 h-7"
                      />
                      {equipped && (
                        <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shadow">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      )}
                      {!owned && (
                        <span className="absolute inset-0 flex items-center justify-center bg-black/50">
                          <Lock className="w-3.5 h-3.5 text-slate-300" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Compact Selected Gem Action Bar */}
              <div className="hud-bar-compact px-1.5 py-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <TacticalGemIcon
                    effectKey={selectedGem.effectKey}
                    rarity={selectedGem.rarity}
                    color={selectedGem.color}
                    className="w-8 h-8 shrink-0"
                  />
                  <div className="leading-tight">
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] font-black text-white whitespace-nowrap">
                        {selectedGem.name}
                      </span>
                      <button
                        onClick={() =>
                          openTip({
                            title: selectedGem.name,
                            subtitle: selectedGem.shortTag,
                            lines: [
                              selectedGem.desc,
                              selectedGemOwned ? '状态：已拥有' : '获取方式：通关任意防区概率掉落',
                            ],
                            accent: selectedGem.color,
                          })
                        }
                        className="text-slate-300 hover:text-amber-300 shrink-0"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div
                      className="font-numeric text-[9.5px] font-black mt-0.5 whitespace-nowrap"
                      style={{ color: selectedGem.color }}
                    >
                      {GEM_CORNER_SYMBOL[selectedGem.effectKey]} · {selectedGem.shortTag}
                    </div>
                  </div>
                </div>

                {selectedGemOwned ? (
                  <button
                    onClick={() => {
                      gameAudio.playClick();
                      onToggleGem(selectedGem.id);
                    }}
                    className={`shrink-0 min-h-[38px] px-2 text-xs font-black ${
                      selectedGemEquipped
                        ? 'game-btn-crimson'
                        : progress.equippedGemIds.length >= 3
                          ? 'game-btn-disabled'
                          : 'game-btn-emerald'
                    }`}
                  >
                    {selectedGemEquipped ? '卸下' : progress.equippedGemIds.length >= 3 ? '槽满' : '镶嵌'}
                  </button>
                ) : (
                  <span className="shrink-0 text-[10px] font-black text-slate-400 flex items-center gap-1 px-1.5">
                    <Lock className="w-3 h-3" />
                    <span>通关掉落</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ======================== TAB 3: SKILLS (核心技能) ======================== */}
        {screen === 'SKILLS' && (
          <div className="space-y-2 pb-3">
            {SKILL_ORDER.map((fam) => {
              const meta = SKILL_META[fam];
              const lvl = progress.skillLevels[fam] ?? 1;
              const cost = getSkillCost(lvl);
              const affordable = lvl < 10 && progress.gold >= cost.gold && progress.manuals >= cost.manuals;
              const dmgBonusPct = (lvl - 1) * 18;

              return (
                <div
                  key={fam}
                  className="game-panel px-1.5 py-1.5 flex items-center justify-between gap-2"
                >
                  <button
                    onClick={() =>
                      openTip({
                        title: `${meta.name} · Lv.${lvl}/10`,
                        subtitle: `当前基础伤害 +${dmgBonusPct}%`,
                        lines: [
                          meta.desc,
                          ...meta.milestones.map((m) =>
                            lvl >= m.level ? `✓ ${m.label}（已解锁）` : `🔒 ${m.label}`
                          ),
                        ],
                        accent: meta.color,
                      })
                    }
                    className="flex items-center gap-2 min-w-0 text-left flex-1"
                  >
                    <div className="relative w-12 h-12 ui-socket-steel flex items-center justify-center shrink-0">
                      <Gen2SkillIcon family={fam} className="w-8 h-8" />
                      <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-slate-950 border border-slate-600 flex items-center justify-center">
                        <ElementSymbolIcon element={meta.element} className="w-3 h-3" />
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black text-white game-text-outline whitespace-nowrap">
                          {meta.name}
                        </span>
                        <span className="font-numeric text-[11px] font-black text-amber-300 whitespace-nowrap">
                          Lv.{lvl}
                        </span>
                        <HelpCircle className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                      </div>

                      <div className="flex items-center gap-1 mt-1">
                        <span className="font-numeric text-[10px] font-black text-emerald-300">
                          +{dmgBonusPct}%
                        </span>
                        {meta.milestones.map((ms) => {
                          const unlocked = lvl >= ms.level;
                          return (
                            <span
                              key={ms.level}
                              className={`px-1 py-0.5 font-numeric text-[8.5px] font-black flex items-center gap-0.5 border ${
                                unlocked
                                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                                  : 'bg-black/45 border-slate-600/60 text-slate-400'
                              }`}
                            >
                              {unlocked ? (
                                <Check className="w-2.5 h-2.5" />
                              ) : (
                                <Lock className="w-2.5 h-2.5" />
                              )}
                              <span>Lv.{ms.level}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      if (!affordable) return;
                      gameAudio.playVictory();
                      onUpgradeSkill(fam, cost.gold, cost.manuals);
                    }}
                    disabled={!affordable}
                    className={`shrink-0 min-h-[44px] min-w-[78px] px-1 font-black text-[10.5px] text-center ${
                      lvl >= 10
                        ? 'game-btn-disabled text-emerald-300'
                        : affordable
                          ? 'game-btn-amber'
                          : 'game-btn-disabled'
                    }`}
                  >
                    {lvl >= 10 ? (
                      '满级'
                    ) : (
                      <div className="leading-tight">
                        <div>升级</div>
                        <div className="font-numeric text-[8.5px] opacity-90 whitespace-nowrap">
                          {cost.gold}金·{cost.manuals}册
                        </div>
                      </div>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* ======================== TAB 4: BASE (堡垒工事 + 任务) ======================== */}
        {screen === 'BASE' && (
          <div className="space-y-2 pb-3">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => {
                  gameAudio.playClick();
                  setBaseSubTab('WALL');
                }}
                className={`min-h-[42px] text-xs font-black flex items-center justify-center gap-1.5 ${
                  baseSubTab === 'WALL' ? 'game-btn-amber' : 'game-btn-steel text-slate-300'
                }`}
              >
                <Shield className="w-4 h-4" />
                <span>城墙研发</span>
              </button>
              <button
                onClick={() => {
                  gameAudio.playClick();
                  setBaseSubTab('MISSIONS');
                }}
                className={`relative min-h-[42px] text-xs font-black flex items-center justify-center gap-1.5 ${
                  baseSubTab === 'MISSIONS' ? 'game-btn-amber' : 'game-btn-steel text-slate-300'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>成长任务</span>
                {claimableMissionsCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white font-numeric text-[10px] leading-none shadow">
                    {claimableMissionsCount}
                  </span>
                )}
              </button>
            </div>

            {baseSubTab === 'WALL' ? (
              <div className="space-y-2">
                {(Object.keys(WALL_MODULES) as WallModuleId[]).map((modId) => {
                  const mod = WALL_MODULES[modId];
                  const lvl = progress.wallMetaLevels[modId] ?? 0;
                  const cost = getWallMetaCost(lvl);
                  const affordable = lvl < 5 && progress.gold >= cost.gold && progress.gems >= cost.gems;
                  const autoDeployUnlocked = lvl >= 3;

                  return (
                    <div
                      key={modId}
                      className="game-panel px-1.5 py-1.5 flex items-center justify-between gap-2"
                    >
                      <button
                        onClick={() =>
                          openTip({
                            title: `${mod.name} · Lv.${lvl}/5`,
                            subtitle: `工事威力 +${lvl * 20}%`,
                            lines: [
                              mod.desc,
                              autoDeployUnlocked
                                ? '✓ Lv.3 质变已解锁：每次开局自动预装 Lv.1 工事！'
                                : `🔒 研发至 Lv.3 解锁开局自动预装（当前 Lv.${lvl}/3）`,
                            ],
                            accent: mod.color,
                          })
                        }
                        className="flex items-center gap-2 min-w-0 text-left flex-1"
                      >
                        <div className="w-12 h-12 ui-socket-steel flex items-center justify-center shrink-0">
                          <Gen2SkillIcon wallModule={modId} className="w-8 h-8" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-black text-white game-text-outline whitespace-nowrap">
                              {mod.shortName}
                            </span>
                            <span className="font-numeric text-[11px] font-black text-emerald-300 whitespace-nowrap">
                              Lv.{lvl}/5
                            </span>
                            <HelpCircle className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                          </div>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span className="font-numeric text-[10px] font-black text-amber-300">
                              +{lvl * 20}%
                            </span>
                            <span
                              className={`px-1 py-0.5 font-numeric text-[8.5px] font-black flex items-center gap-0.5 border ${
                                autoDeployUnlocked
                                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                                  : 'bg-black/45 border-slate-600/60 text-slate-400'
                              }`}
                            >
                              {autoDeployUnlocked ? (
                                <Check className="w-2.5 h-2.5" />
                              ) : (
                                <Lock className="w-2.5 h-2.5" />
                              )}
                              <span>Lv.3 预装</span>
                            </span>
                          </div>
                        </div>
                      </button>

                      <button
                        onClick={() => {
                          if (!affordable) return;
                          gameAudio.playBuild();
                          onUpgradeWallMeta(modId, cost.gold, cost.gems);
                        }}
                        disabled={!affordable}
                        className={`shrink-0 min-h-[44px] min-w-[78px] px-1 font-black text-[10.5px] text-center ${
                          lvl >= 5
                            ? 'game-btn-disabled text-emerald-300'
                            : affordable
                              ? 'game-btn-emerald'
                              : 'game-btn-disabled'
                        }`}
                      >
                        {lvl >= 5 ? (
                          '满级'
                        ) : (
                          <div className="leading-tight">
                            <div>研发</div>
                            <div className="font-numeric text-[8.5px] opacity-90 whitespace-nowrap">
                              {cost.gold}金·{cost.gems}核
                            </div>
                          </div>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                {GEN2_MISSIONS.map((m) => {
                  const cur = Math.min(m.target, progress.stats[m.statKey] ?? 0);
                  const pct = Math.round((cur / m.target) * 100);
                  const claimed = progress.claimedMissions.includes(m.id);
                  const canClaim = !claimed && cur >= m.target;

                  return (
                    <div
                      key={m.id}
                      className={canClaim ? 'game-panel-warm px-2 py-1.5' : 'game-panel px-2 py-1.5'}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          onClick={() =>
                            openTip({
                              title: m.title,
                              subtitle: `进度 ${cur}/${m.target}`,
                              lines: [m.desc],
                            })
                          }
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center gap-1">
                            <span className="text-[11px] font-black text-white game-text-outline leading-tight">
                              {m.title}
                            </span>
                            <HelpCircle className="w-3 h-3 text-slate-300 shrink-0" />
                          </div>
                          <div className="flex items-center gap-2 mt-1 text-[10px] font-numeric font-bold">
                            <span className="text-amber-300">+{m.gold}金</span>
                            <span className="text-sky-300">+{m.blueprints}图</span>
                            <span className="text-purple-300">+{m.manuals}册</span>
                          </div>
                        </button>

                        <button
                          onClick={() => {
                            if (!canClaim) return;
                            gameAudio.playVictory();
                            onClaimMission(m.id, m.gold, m.blueprints, m.manuals);
                          }}
                          disabled={!canClaim}
                          className={`shrink-0 min-h-[38px] min-w-[68px] px-1.5 text-xs font-black ${
                            claimed
                              ? 'game-btn-disabled text-emerald-300'
                              : canClaim
                                ? 'game-btn-emerald'
                                : 'game-btn-disabled'
                          }`}
                        >
                          {claimed ? '已领' : canClaim ? '领取' : `${cur}/${m.target}`}
                        </button>
                      </div>

                      <div className="mt-1.5 h-2 bg-black/65 border border-slate-600/60 overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            claimed || canClaim ? 'bg-emerald-400' : 'bg-amber-400'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* BOTTOM 4-TAB TEXTURED COMMERCIAL MOBILE NAVIGATION DOCK */}
      <nav className="relative z-20 px-2 pt-1.5 pb-[max(0.55rem,env(safe-area-inset-bottom))] ui-nav-dock shrink-0">
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              {
                id: 'HERO',
                label: '角色',
                icon: <User className="w-4 h-4" />,
                dot: canUpgradeAnyEquip || canPromoteHero,
              },
              {
                id: 'SKILLS',
                label: '核心',
                icon: <Zap className="w-4 h-4" />,
                dot: canUpgradeAnySkill,
              },
              {
                id: 'LOBBY',
                label: '战斗',
                icon: <Swords className="w-4 h-4" />,
                dot: false,
              },
              {
                id: 'BASE',
                label: '基地',
                icon: <Shield className="w-4 h-4" />,
                dot: claimableMissionsCount > 0 || canUpgradeAnyWall,
              },
            ] as const
          ).map((tab) => {
            const active = screen === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  gameAudio.playClick();
                  onChangeTab(tab.id);
                }}
                className={`relative min-h-[54px] flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 ${
                  active ? 'game-btn-amber' : 'game-btn-steel text-slate-300'
                }`}
              >
                {tab.dot && (
                  <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-[#0E1318] shadow" />
                )}
                {tab.icon}
                <span className="text-[10.5px] font-black leading-none whitespace-nowrap">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* UNIFIED TACTICAL TIPS POPOVER MODAL (Riveted Armor Plate) */}
      {activeTip && (
        <div
          onClick={() => setActiveTip(null)}
          className="absolute inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="game-panel-warm w-full max-w-[324px] p-2.5 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h4
                  className="text-sm font-black text-white game-text-outline leading-snug"
                  style={activeTip.accent ? { color: activeTip.accent } : undefined}
                >
                  {activeTip.title}
                </h4>
                {activeTip.subtitle && (
                  <div className="text-[11px] font-bold text-amber-300 mt-0.5">
                    {activeTip.subtitle}
                  </div>
                )}
              </div>
              <button
                onClick={() => setActiveTip(null)}
                className="w-8 h-8 ui-socket-steel flex items-center justify-center text-slate-200 shrink-0"
                aria-label="关闭提示"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5 pt-1.5 border-t border-slate-600/70">
              {activeTip.lines.map((line, i) => (
                <p key={i} className="text-xs text-slate-100 leading-relaxed">
                  {line}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
