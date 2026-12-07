import React, { useState } from 'react';
import { ArrowLeft, Shield, TrendingUp } from 'lucide-react';
import { ASSETS, TOWER_BLUEPRINTS, TOWER_ORDER } from '../game/data';
import { PlayerProgress, TowerType } from '../game/types';
import { gameAudio } from '../game/audio';
import { FortressShieldIcon, GoldCoinIcon, TechChipIcon, TowerIllustration } from './GameIcons';

interface ArmoryScreenProps {
  progress: PlayerProgress;
  onBack: () => void;
  onUpgradeTower: (type: TowerType, goldCost: number, chipCost: number) => void;
  onUpgradeFortress: (goldCost: number, chipCost: number) => void;
}

type ArmoryItemKey = TowerType | 'FORTRESS';

export const ArmoryScreen: React.FC<ArmoryScreenProps> = ({
  progress,
  onBack,
  onUpgradeTower,
  onUpgradeFortress,
}) => {
  const [selected, setSelected] = useState<ArmoryItemKey>('GATLING');

  const isFortress = selected === 'FORTRESS';
  const curLevel = isFortress ? progress.fortressArmorLevel : progress.armoryLevels[selected];
  const maxLevel = 5;
  const isMax = curLevel >= maxLevel;

  const goldCost = 120 + curLevel * 95;
  const chipCost = 20 + curLevel * 18;
  const canAfford = !isMax && progress.gold >= goldCost && progress.chips >= chipCost;

  const bp = !isFortress ? TOWER_BLUEPRINTS[selected] : null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#12171D] flex flex-col">
      <img
        src={ASSETS.lobbyBg}
        alt="军械库背景"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-25 blur-[2px]"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0E141B]/90 via-[#151D26]/85 to-[#0D1217]/95" />

      {/* Header */}
      <div className="relative z-10 flex items-center justify-between px-3 sm:px-5 py-2.5 pl-[max(12px,var(--safe-left))] pr-[max(12px,var(--safe-right))] pt-[max(10px,var(--safe-top))] border-b border-slate-700/60">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              gameAudio.playClick();
              onBack();
            }}
            className="min-w-[44px] min-h-[44px] px-3.5 rounded-xl game-btn-steel flex items-center gap-1.5 text-xs font-black"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>返回</span>
          </button>
          <div>
            <h2 className="text-base sm:text-lg font-black text-amber-50 game-text-outline">
              铁血军械研究所
            </h2>
            <p className="text-[11px] text-slate-400 hidden sm:block">
              永久强化防御炮台火力、射程与堡垒装甲耐久
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="hud-bar-bevel rounded-xl px-3 py-1.5 flex items-center gap-1.5">
            <GoldCoinIcon className="w-4 h-4" />
            <span className="font-numeric text-xs font-black text-amber-300">{progress.gold}</span>
          </div>
          <div className="hud-bar-bevel rounded-xl px-3 py-1.5 flex items-center gap-1.5">
            <TechChipIcon className="w-4 h-4" />
            <span className="font-numeric text-xs font-black text-sky-300">{progress.chips}</span>
          </div>
        </div>
      </div>

      {/* Content Split */}
      <div className="relative z-10 flex-1 min-h-0 flex gap-3 p-3 sm:p-5 pl-[max(12px,var(--safe-left))] pr-[max(12px,var(--safe-right))] pb-[max(10px,var(--safe-bottom))]">
        {/* Left Tower & Fortress Roster */}
        <div className="w-[44%] sm:w-[42%] overflow-y-auto game-scroll pr-1 space-y-2">
          {TOWER_ORDER.map((type) => {
            const t = TOWER_BLUEPRINTS[type];
            const lvl = progress.armoryLevels[type];
            const active = selected === type;
            return (
              <button
                key={type}
                onClick={() => {
                  gameAudio.playClick();
                  setSelected(type);
                }}
                className={`w-full rounded-2xl p-2.5 flex items-center gap-3 border-2 transition-all text-left ${
                  active
                    ? 'bg-gradient-to-r from-amber-500/20 to-slate-800/95 border-amber-400 shadow-lg'
                    : 'bg-slate-900/80 border-slate-700/80 hover:border-slate-500'
                }`}
              >
                <div className="w-12 h-12 rounded-xl bg-slate-800/90 border border-slate-600/70 flex items-center justify-center shrink-0">
                  <TowerIllustration type={type} className="w-11 h-11" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-black text-white truncate">{t.name}</span>
                    <span className="font-numeric text-xs font-black text-amber-300 shrink-0">
                      Lv.{lvl}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{t.role} · 战场造价 ${t.cost}</div>
                </div>
              </button>
            );
          })}

          {/* Fortress Base Armor Card */}
          <button
            onClick={() => {
              gameAudio.playClick();
              setSelected('FORTRESS');
            }}
            className={`w-full rounded-2xl p-2.5 flex items-center gap-3 border-2 transition-all text-left ${
              isFortress
                ? 'bg-gradient-to-r from-emerald-500/20 to-slate-800/95 border-emerald-400 shadow-lg'
                : 'bg-slate-900/80 border-slate-700/80 hover:border-slate-500'
            }`}
          >
            <div className="w-12 h-12 rounded-xl bg-slate-800/90 border border-slate-600/70 flex items-center justify-center shrink-0">
              <FortressShieldIcon className="w-9 h-9" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-black text-white truncate">堡垒核心装甲</span>
                <span className="font-numeric text-xs font-black text-emerald-300 shrink-0">
                  Lv.{progress.fortressArmorLevel}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                每级永久 +3 最大防线耐久
              </div>
            </div>
          </button>
        </div>

        {/* Right Detail & Upgrade Showcase */}
        <div className="flex-1 game-panel-warm rounded-2xl p-4 sm:p-5 flex flex-col justify-between overflow-y-auto game-scroll">
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-b from-slate-800 to-slate-950 border-2 border-amber-500/50 flex items-center justify-center shrink-0 shadow-inner">
                {isFortress ? (
                  <FortressShieldIcon className="w-14 h-14" />
                ) : (
                  <TowerIllustration type={selected} className="w-20 h-20" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-amber-300">
                  {isFortress ? '防御核心工事' : `${bp!.role} · 军工蓝图`}
                </div>
                <h3 className="text-xl font-black text-white game-text-outline">
                  {isFortress ? '堡垒核心反应装甲' : bp!.name}
                </h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  {isFortress
                    ? '加固防线终点的重型钢铁堡垒大门，大幅提高失守容错率并帮助冲击三星评价。'
                    : bp!.description}
                </p>
              </div>
            </div>

            {/* Level Progress Pips */}
            <div className="flex items-center gap-1.5">
              {Array.from({ length: maxLevel }).map((_, i) => (
                <div
                  key={i}
                  className={`h-2.5 flex-1 rounded-full border ${
                    i < curLevel
                      ? 'bg-gradient-to-r from-amber-400 to-amber-500 border-amber-200'
                      : 'bg-slate-800 border-slate-700'
                  }`}
                />
              ))}
              <span className="font-numeric text-xs font-black text-amber-300 ml-2">
                Lv.{curLevel}/{maxLevel}
              </span>
            </div>

            {/* Stat Bars */}
            {isFortress ? (
              <div className="bg-slate-900/75 border border-slate-700/70 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-emerald-400" />
                    额外防线耐久加成
                  </span>
                  <span className="font-numeric text-emerald-300">
                    +{progress.fortressArmorLevel * 3} HP
                    {!isMax && <span className="text-amber-300"> → +{(progress.fortressArmorLevel + 1) * 3} HP</span>}
                  </span>
                </div>
              </div>
            ) : (
              <div className="bg-slate-900/75 border border-slate-700/70 rounded-xl p-3.5 space-y-3">
                {[
                  {
                    label: '基础攻击火力',
                    cur: Math.round(bp!.damage[0] * (1 + curLevel * 0.12)),
                    next: Math.round(bp!.damage[0] * (1 + (curLevel + 1) * 0.12)),
                    pct: Math.min(100, ((bp!.damage[0] * (1 + curLevel * 0.12)) / 220) * 100),
                    bar: 'from-amber-500 to-orange-400',
                  },
                  {
                    label: '射击速率 (/秒)',
                    cur: (bp!.fireRate[0] * (1 + curLevel * 0.05)).toFixed(2),
                    next: (bp!.fireRate[0] * (1 + (curLevel + 1) * 0.05)).toFixed(2),
                    pct: Math.min(100, ((bp!.fireRate[0] * (1 + curLevel * 0.05)) / 5.5) * 100),
                    bar: 'from-emerald-500 to-teal-400',
                  },
                  {
                    label: '有效警戒射程',
                    cur: `${Math.round(bp!.range[0] * (1 + curLevel * 0.04) * 1000)}m`,
                    next: `${Math.round(bp!.range[0] * (1 + (curLevel + 1) * 0.04) * 1000)}m`,
                    pct: Math.min(100, ((bp!.range[0] * (1 + curLevel * 0.04)) / 0.36) * 100),
                    bar: 'from-sky-500 to-cyan-400',
                  },
                ].map((stat) => (
                  <div key={stat.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-300">{stat.label}</span>
                      <span className="font-numeric font-black text-white">
                        {stat.cur}
                        {!isMax && <span className="text-emerald-400"> → {stat.next}</span>}
                      </span>
                    </div>
                    <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full bg-gradient-to-r ${stat.bar} rounded-full`}
                        style={{ width: `${stat.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upgrade Action Footer */}
          <div className="mt-4 pt-3 border-t border-slate-700/70 flex items-center justify-between gap-3">
            {isMax ? (
              <div className="w-full min-h-[48px] rounded-xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-center text-sm font-black text-amber-300">
                已达最高军工科技等级
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 font-numeric text-sm font-black">
                    <GoldCoinIcon className="w-5 h-5" />
                    <span className={progress.gold >= goldCost ? 'text-amber-300' : 'text-red-400'}>
                      {goldCost}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 font-numeric text-sm font-black">
                    <TechChipIcon className="w-5 h-5" />
                    <span className={progress.chips >= chipCost ? 'text-sky-300' : 'text-red-400'}>
                      {chipCost}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (!canAfford) return;
                    gameAudio.playBuild();
                    if (isFortress) onUpgradeFortress(goldCost, chipCost);
                    else onUpgradeTower(selected, goldCost, chipCost);
                  }}
                  disabled={!canAfford}
                  className={`min-h-[48px] px-6 rounded-xl font-black text-sm flex items-center gap-2 whitespace-nowrap ${
                    canAfford
                      ? 'game-btn-emerald'
                      : 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
                  }`}
                >
                  <TrendingUp className="w-4 h-4" />
                  <span>强化升级</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
