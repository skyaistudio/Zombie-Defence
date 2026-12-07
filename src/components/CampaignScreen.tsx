import React, { useState } from 'react';
import { ArrowLeft, Play, ShieldAlert } from 'lucide-react';
import { ASSETS, STAGES, ZOMBIE_BLUEPRINTS } from '../game/data';
import { PlayerProgress } from '../game/types';
import { gameAudio } from '../game/audio';
import { GoldCoinIcon, StarMedalIcon, TechChipIcon, ZombieIllustration } from './GameIcons';

interface CampaignScreenProps {
  progress: PlayerProgress;
  onBack: () => void;
  onDeployStage: (stageId: number) => void;
}

export const CampaignScreen: React.FC<CampaignScreenProps> = ({
  progress,
  onBack,
  onDeployStage,
}) => {
  const [selectedStageId, setSelectedStageId] = useState<number>(1);
  const selectedStage = STAGES.find((s) => s.id === selectedStageId) ?? STAGES[0];
  const selectedStars = progress.stageStars[selectedStage.id] ?? 0;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#12161B]">
      {/* 3D Diorama Tactical Relief Map Backdrop */}
      <img
        src={ASSETS.campaignWorldMap}
        alt="战役战术沙盘地图"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-black/45 via-black/15 to-black/80" />

      {/* Top Navigation Bar */}
      <div className="relative z-20 flex items-center justify-between px-3 sm:px-5 py-2.5 pl-[max(12px,var(--safe-left))] pr-[max(12px,var(--safe-right))] pt-[max(10px,var(--safe-top))]">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              gameAudio.playClick();
              onBack();
            }}
            className="min-w-[44px] min-h-[44px] px-3.5 rounded-xl game-btn-steel flex items-center gap-1.5 text-xs font-black"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>返回基地</span>
          </button>
          <div>
            <h2 className="text-base sm:text-lg font-black text-amber-50 game-text-outline">
              战区战役部署
            </h2>
            <p className="text-[11px] text-amber-200/80 hidden sm:block">
              点击沙盘防区据点查看尸潮情报并部署作战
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

      {/* Main Split: Left Interactive 3D Map Pins + Right Tactical Stage Briefing */}
      <div className="relative z-10 flex h-[calc(100%-64px)] px-3 sm:px-5 pb-3 pl-[max(12px,var(--safe-left))] pr-[max(12px,var(--safe-right))] pb-[max(10px,var(--safe-bottom))] gap-3">
        {/* Interactive Map Pin Field */}
        <div className="relative flex-1 min-w-0">
          {/* Dashed route line connecting stage pins */}
          <svg className="pointer-events-none absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            <polyline
              points={STAGES.map((s) => `${s.mapPin.x * 100},${s.mapPin.y * 100}`).join(' ')}
              fill="none"
              stroke="rgba(251, 191, 36, 0.55)"
              strokeWidth="0.7"
              strokeDasharray="2 1.8"
            />
          </svg>

          {STAGES.map((stage) => {
            const isSelected = stage.id === selectedStageId;
            const stars = progress.stageStars[stage.id] ?? 0;

            return (
              <button
                key={stage.id}
                onClick={() => {
                  gameAudio.playClick();
                  setSelectedStageId(stage.id);
                }}
                style={{
                  left: `${stage.mapPin.x * 100}%`,
                  top: `${stage.mapPin.y * 100}%`,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 group transition-transform ${
                  isSelected ? 'scale-110 z-20' : 'hover:scale-105 z-10'
                }`}
              >
                <div
                  className={`rounded-2xl px-3 py-2 border-2 flex flex-col items-center shadow-xl ${
                    isSelected
                      ? 'bg-gradient-to-b from-amber-500 to-amber-700 border-amber-200 text-[#1F1404]'
                      : 'bg-slate-900/90 border-slate-500 text-white'
                  }`}
                >
                  <div className="flex items-center gap-0.5 mb-0.5">
                    {[1, 2, 3].map((idx) => (
                      <StarMedalIcon
                        key={idx}
                        filled={stars >= idx}
                        className="w-3.5 h-3.5"
                      />
                    ))}
                  </div>
                  <span className="font-numeric text-[10px] font-black leading-none opacity-85">
                    {stage.code}
                  </span>
                  <span className="text-xs font-black whitespace-nowrap mt-0.5">{stage.name}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Stage Briefing Panel */}
        <div className="w-[290px] sm:w-[340px] shrink-0 game-panel-warm rounded-2xl p-3.5 flex flex-col justify-between overflow-y-auto game-scroll">
          <div className="space-y-3">
            {/* Stage Thumbnail Preview */}
            <div className="relative h-28 sm:h-32 rounded-xl overflow-hidden border border-amber-500/40">
              <img
                src={selectedStage.mapImage}
                alt={selectedStage.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
              <div className="absolute bottom-2 left-2.5 right-2.5 flex items-end justify-between">
                <div>
                  <div className="text-[11px] font-bold text-amber-300">
                    {selectedStage.code} · {selectedStage.environmentTag}
                  </div>
                  <div className="text-base font-black text-white game-text-outline">
                    {selectedStage.name}
                  </div>
                </div>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3].map((idx) => (
                    <StarMedalIcon key={idx} filled={selectedStars >= idx} className="w-4 h-4" />
                  ))}
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">{selectedStage.subtitle}</p>

            {/* Stage Tactical Specs */}
            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="bg-slate-900/75 border border-slate-700/70 rounded-xl py-1.5 px-1">
                <div className="text-[10px] text-slate-400">进攻波次</div>
                <div className="font-numeric text-xs font-black text-white">
                  {selectedStage.waves.length} 波
                </div>
              </div>
              <div className="bg-slate-900/75 border border-slate-700/70 rounded-xl py-1.5 px-1">
                <div className="text-[10px] text-slate-400">初始资金</div>
                <div className="font-numeric text-xs font-black text-amber-300">
                  ${selectedStage.startingFunds + progress.bonusStartingFunds}
                </div>
              </div>
              <div className="bg-slate-900/75 border border-slate-700/70 rounded-xl py-1.5 px-1">
                <div className="text-[10px] text-slate-400">通关奖励</div>
                <div className="font-numeric text-xs font-black text-emerald-300">
                  +{selectedStage.rewardGold}
                </div>
              </div>
            </div>

            {/* Enemy Intel Roster */}
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-black text-red-300 mb-1.5">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>侦测到敌军变异体</span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {selectedStage.enemyPreview.map((zType) => (
                  <div
                    key={zType}
                    className="bg-slate-900/80 border border-slate-700/80 rounded-xl px-2 py-1 flex items-center gap-1.5"
                  >
                    <ZombieIllustration type={zType} className="w-6 h-6" />
                    <span className="text-[11px] font-bold text-slate-200">
                      {ZOMBIE_BLUEPRINTS[zType].name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <button
            onClick={() => {
              gameAudio.playClick();
              onDeployStage(selectedStage.id);
            }}
            className="mt-3 w-full min-h-[48px] rounded-xl game-btn-amber font-black text-sm flex items-center justify-center gap-2 shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>开始部署防线</span>
          </button>
        </div>
      </div>
    </div>
  );
};
