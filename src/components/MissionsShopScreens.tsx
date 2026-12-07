import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Gift, Package } from 'lucide-react';
import { ASSETS, MISSIONS, SHOP_ITEMS } from '../game/data';
import { PlayerProgress, ShopItem } from '../game/types';
import { gameAudio } from '../game/audio';
import { GoldCoinIcon, TechChipIcon } from './GameIcons';

interface MissionsScreenProps {
  progress: PlayerProgress;
  onBack: () => void;
  onClaimMission: (missionId: string, gold: number, chips: number) => void;
}

export const MissionsScreen: React.FC<MissionsScreenProps> = ({
  progress,
  onBack,
  onClaimMission,
}) => {
  return (
    <div className="relative w-full h-full overflow-hidden bg-[#12171D] flex flex-col">
      <img
        src={ASSETS.lobbyBg}
        alt="战备任务背景"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-20 blur-[2px]"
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
              前线战备任务
            </h2>
            <p className="text-[11px] text-slate-400 hidden sm:block">
              完成战役与清剿指标领取军费金币与科技芯片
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

      {/* Mission Grid */}
      <div className="relative z-10 flex-1 overflow-y-auto game-scroll p-3 sm:p-5 pl-[max(12px,var(--safe-left))] pr-[max(12px,var(--safe-right))] pb-[max(12px,var(--safe-bottom))]">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-5xl mx-auto">
          {MISSIONS.map((m) => {
            const current = Math.min(m.target, progress.stats[m.statKey]);
            const pct = Math.round((current / m.target) * 100);
            const claimed = progress.claimedMissions.includes(m.id);
            const ready = !claimed && current >= m.target;

            return (
              <div
                key={m.id}
                className={`rounded-2xl p-3.5 border-2 flex items-center justify-between gap-3 ${
                  ready
                    ? 'game-panel-warm border-amber-400/80'
                    : 'bg-slate-900/85 border-slate-700/80'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-black text-white truncate">{m.title}</span>
                    <span className="font-numeric text-xs font-black text-amber-300 shrink-0">
                      {current} / {m.target}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">{m.desc}</p>
                  <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        claimed || ready
                          ? 'bg-gradient-to-r from-emerald-400 to-emerald-500'
                          : 'bg-gradient-to-r from-amber-500 to-orange-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center gap-3 pt-0.5 text-xs font-numeric font-bold">
                    <span className="flex items-center gap-1 text-amber-300">
                      <GoldCoinIcon className="w-4 h-4" />+{m.rewardGold}
                    </span>
                    <span className="flex items-center gap-1 text-sky-300">
                      <TechChipIcon className="w-4 h-4" />+{m.rewardChips}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => {
                    if (!ready) return;
                    gameAudio.playVictory();
                    onClaimMission(m.id, m.rewardGold, m.rewardChips);
                  }}
                  disabled={!ready}
                  className={`min-w-[88px] min-h-[46px] px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1 shrink-0 ${
                    claimed
                      ? 'bg-slate-800/70 text-emerald-400 border border-emerald-700/50 cursor-default'
                      : ready
                      ? 'game-btn-amber'
                      : 'bg-slate-800/80 text-slate-400 border border-slate-700 cursor-not-allowed'
                  }`}
                >
                  {claimed ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>已领取</span>
                    </>
                  ) : ready ? (
                    <>
                      <Gift className="w-4 h-4" />
                      <span>领取</span>
                    </>
                  ) : (
                    <span>进行中</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface ShopScreenProps {
  progress: PlayerProgress;
  onBack: () => void;
  onPurchase: (item: ShopItem) => void;
}

export const ShopScreen: React.FC<ShopScreenProps> = ({ progress, onBack, onPurchase }) => {
  const [toast, setToast] = useState<string | null>(null);

  const handleBuy = (item: ShopItem) => {
    const balance = item.currency === 'GOLD' ? progress.gold : progress.chips;
    if (balance < item.price) return;
    gameAudio.playCoin();
    onPurchase(item);
    setToast(`补给已签收：${item.name}`);
    window.setTimeout(() => setToast(null), 2200);
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#12171D] flex flex-col">
      <img
        src={ASSETS.lobbyBg}
        alt="补给商店背景"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-20 blur-[2px]"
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
              战略后勤补给站
            </h2>
            <p className="text-[11px] text-slate-400 hidden sm:block">
              当前永久开局附加资金：+${progress.bonusStartingFunds} · 堡垒装甲 Lv.{progress.fortressArmorLevel}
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

      {/* Toast Feedback */}
      {toast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 hud-bar-bevel border-emerald-400/80 rounded-xl px-4 py-2 text-xs font-black text-emerald-300">
          {toast}
        </div>
      )}

      {/* Supply Crates Grid */}
      <div className="relative z-10 flex-1 overflow-y-auto game-scroll p-3 sm:p-5 pl-[max(12px,var(--safe-left))] pr-[max(12px,var(--safe-right))] pb-[max(12px,var(--safe-bottom))]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 max-w-6xl mx-auto">
          {SHOP_ITEMS.map((item) => {
            const balance = item.currency === 'GOLD' ? progress.gold : progress.chips;
            const affordable = balance >= item.price;

            return (
              <div
                key={item.id}
                className="game-panel-warm rounded-2xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black text-amber-300">{item.tag}</span>
                    <Package className="w-5 h-5 text-amber-400/80" />
                  </div>
                  <div className="h-16 rounded-xl bg-slate-900/80 border border-slate-700/70 flex items-center justify-center gap-2">
                    {item.grantType === 'CHIPS' ? (
                      <TechChipIcon className="w-9 h-9" />
                    ) : (
                      <GoldCoinIcon className="w-9 h-9" />
                    )}
                    <span className="font-numeric text-xl font-black text-white">
                      +{item.amount}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white">{item.name}</h3>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">{item.desc}</p>
                  </div>
                </div>

                <button
                  onClick={() => handleBuy(item)}
                  disabled={!affordable}
                  className={`w-full min-h-[44px] rounded-xl font-black text-xs flex items-center justify-center gap-1.5 ${
                    affordable
                      ? 'game-btn-amber'
                      : 'bg-slate-800/80 text-slate-400 border border-slate-700 cursor-not-allowed'
                  }`}
                >
                  {item.currency === 'GOLD' ? (
                    <GoldCoinIcon className="w-4 h-4" />
                  ) : (
                    <TechChipIcon className="w-4 h-4" />
                  )}
                  <span className="font-numeric">{item.price}</span>
                  <span>兑换补给</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
