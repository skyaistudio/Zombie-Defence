import React from 'react';
import { Award, Crosshair, Settings, ShoppingBag, Wrench } from 'lucide-react';
import { ASSETS, MISSIONS, STAGES } from '../game/data';
import { PlayerProgress, ScreenId } from '../game/types';
import { gameAudio } from '../game/audio';
import { GoldCoinIcon, StarMedalIcon, TechChipIcon } from './GameIcons';

interface LobbyScreenProps {
  progress: PlayerProgress;
  onNavigate: (screen: ScreenId) => void;
  onQuickDeploy: (stageId: number) => void;
  onOpenSettings: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  progress,
  onNavigate,
  onQuickDeploy,
  onOpenSettings,
}) => {
  const totalStars = Object.values(progress.stageStars).reduce((a, b) => a + b, 0);
  const maxStars = STAGES.length * 3;

  const claimableMissions = MISSIONS.filter(
    (m) => !progress.claimedMissions.includes(m.id) && progress.stats[m.statKey] >= m.target
  ).length;

  // Determine next recommended stage
  const nextStage =
    STAGES.find((s) => (progress.stageStars[s.id] ?? 0) === 0) ?? STAGES[STAGES.length - 1];

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#12171D]">
      {/* Full-bleed stylized 3D cartoon military fortress key art */}
      <img
        src={ASSETS.lobbyBg}
        alt="铁血堡垒末日基地"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01]"
      />
      {/* Balanced cinema contrast scrim (keeps fortress artwork vibrant while ensuring 4.5:1 UI legibility) */}
      <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/25 to-black/70" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/55" />

      {/* Ambient drifting embers */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {[12, 28, 44, 62, 78, 91].map((leftPct, i) => (
          <span
            key={leftPct}
            className="ember-particle absolute bottom-4 w-1.5 h-1.5 rounded-full bg-amber-400/80 shadow-[0_0_8px_#f59e0b]"
            style={
              {
                left: `${leftPct}%`,
                '--dur': `${3.8 + (i % 3) * 1.1}s`,
                '--delay': `${i * 0.6}s`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* SAFE-AREA MAIN LAYOUT */}
      <div className="relative z-10 w-full h-full flex flex-col justify-between p-3 sm:p-5 pl-[max(12px,var(--safe-left))] pr-[max(12px,var(--safe-right))] pt-[max(10px,var(--safe-top))] pb-[max(10px,var(--safe-bottom))]">
        {/* TOP BAR: Commander Card + Resources + Settings */}
        <div className="flex items-start justify-between gap-3">
          {/* Commander Identity Plate */}
          <div className="hud-bar-bevel rounded-2xl p-1.5 pr-4 flex items-center gap-3">
            <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden border-2 border-amber-400/80 shrink-0 bg-slate-800">
              <img
                src={ASSETS.commanderPortrait}
                alt="指挥官头像"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <span className="absolute bottom-0 right-0 px-1.5 py-0.5 bg-amber-500 text-[#1F1404] font-numeric text-[10px] font-black rounded-tl-md leading-none">
                Lv.{progress.commanderLevel}
              </span>
            </div>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-black text-amber-50 leading-tight game-text-outline truncate">
                铁血指挥官
              </div>
              <div className="flex items-center gap-2 mt-1 text-xs text-slate-300">
                <span className="flex items-center gap-1 font-numeric font-bold text-amber-300">
                  <StarMedalIcon className="w-3.5 h-3.5" />
                  {totalStars}/{maxStars}
                </span>
                <span aria-hidden="true" className="text-slate-500">
                  ·
                </span>
                <span className="font-numeric text-slate-300">
                  累计击杀 {progress.stats.totalKills}
                </span>
              </div>
            </div>
          </div>

          {/* Currencies & Settings */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hud-bar-bevel rounded-xl px-3 py-2 flex items-center gap-2">
              <GoldCoinIcon className="w-5 h-5" />
              <span className="font-numeric text-sm font-black text-amber-300">
                {progress.gold}
              </span>
            </div>
            <div className="hud-bar-bevel rounded-xl px-3 py-2 flex items-center gap-2">
              <TechChipIcon className="w-5 h-5" />
              <span className="font-numeric text-sm font-black text-sky-300">
                {progress.chips}
              </span>
            </div>
            <button
              onClick={() => {
                gameAudio.playClick();
                onOpenSettings();
              }}
              className="min-w-[44px] min-h-[44px] rounded-xl game-btn-steel flex items-center justify-center"
              aria-label="打开设置"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* BOTTOM ZONE: Brand Emblem (Left) + Ergonomic Mobile Action Hub (Right) */}
        <div className="flex items-end justify-between gap-4">
          {/* Game Title & Active Frontline Card */}
          <div className="max-w-sm space-y-2.5">
            <div>
              <div className="text-xs font-black tracking-[0.2em] text-amber-400 game-text-outline">
                IRON BASTION · 末日防御战
              </div>
              <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight leading-tight game-text-outline">
                末日防线：铁血堡垒
              </h1>
            </div>

            <button
              onClick={() => {
                gameAudio.playClick();
                onQuickDeploy(nextStage.id);
              }}
              className="group hud-bar-bevel rounded-2xl p-2.5 pr-4 flex items-center gap-3 hover:border-amber-400/80 transition-all text-left max-w-full"
            >
              <img
                src={nextStage.mapImage}
                alt={nextStage.name}
                referrerPolicy="no-referrer"
                className="w-16 h-11 rounded-lg object-cover border border-amber-500/40 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-amber-300">
                  当前前线 · {nextStage.code}
                </div>
                <div className="text-sm font-black text-white truncate">{nextStage.name}</div>
              </div>
            </button>
          </div>

          {/* Right Thumb-Zone Primary & Secondary Actions */}
          <div className="flex flex-col items-end gap-2.5 shrink-0">
            {/* Secondary Mobile Hub Row */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  gameAudio.playClick();
                  onNavigate('ARMORY');
                }}
                className="min-w-[84px] sm:min-w-[96px] min-h-[54px] px-3 rounded-2xl game-btn-steel flex flex-col items-center justify-center gap-0.5"
              >
                <Wrench className="w-5 h-5 text-amber-300" />
                <span className="text-xs font-black whitespace-nowrap">军械升级</span>
              </button>

              <button
                onClick={() => {
                  gameAudio.playClick();
                  onNavigate('MISSIONS');
                }}
                className="relative min-w-[84px] sm:min-w-[96px] min-h-[54px] px-3 rounded-2xl game-btn-steel flex flex-col items-center justify-center gap-0.5"
              >
                <Award className="w-5 h-5 text-emerald-300" />
                <span className="text-xs font-black whitespace-nowrap">战备任务</span>
                {claimableMissions > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-red-500 border-2 border-white text-[10px] font-numeric font-black text-white flex items-center justify-center">
                    {claimableMissions}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  gameAudio.playClick();
                  onNavigate('SHOP');
                }}
                className="min-w-[84px] sm:min-w-[96px] min-h-[54px] px-3 rounded-2xl game-btn-steel flex flex-col items-center justify-center gap-0.5"
              >
                <ShoppingBag className="w-5 h-5 text-sky-300" />
                <span className="text-xs font-black whitespace-nowrap">补给商店</span>
              </button>
            </div>

            {/* Dominant Primary Campaign Battle CTA */}
            <button
              onClick={() => {
                gameAudio.playClick();
                onNavigate('CAMPAIGN');
              }}
              className="w-full min-h-[56px] sm:min-h-[62px] px-7 rounded-2xl game-btn-amber flex items-center justify-center gap-3 text-base sm:text-lg font-black tracking-wide"
            >
              <Crosshair className="w-6 h-6 stroke-[2.6]" />
              <span>出击战役地图</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
