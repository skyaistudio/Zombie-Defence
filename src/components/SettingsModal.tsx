import React from 'react';
import { MonitorSmartphone, Smartphone, Volume2, VolumeX, X } from 'lucide-react';
import { PlayerProgress, ViewportAspectMode } from '../game/types';
import { gameAudio } from '../game/audio';

interface SettingsModalProps {
  settings: PlayerProgress['settings'];
  onUpdate: (patch: Partial<PlayerProgress['settings']>) => void;
  onClose: () => void;
  onResetProgress?: () => void;
}

const ASPECT_OPTIONS: { mode: ViewportAspectMode; label: string; desc: string }[] = [
  { mode: 'FULL', label: '自适应全屏', desc: '填满当前设备屏幕' },
  { mode: '16:9', label: '16:9 标准', desc: '经典横屏比例' },
  { mode: '19.5:9', label: '19.5:9 刘海屏', desc: 'iPhone / 全面屏安全区' },
  { mode: '20:9', label: '20:9 超宽屏', desc: '旗舰安卓横屏比例' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdate,
  onClose,
  onResetProgress,
}) => {
  const toggleSfx = () => {
    const next = !settings.sfxEnabled;
    gameAudio.enabled = next;
    onUpdate({ sfxEnabled: next });
    if (next) gameAudio.playClick();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3">
      <div className="game-panel w-full max-w-lg rounded-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-b from-[#334155]/90 to-[#1E293B]/90 border-b border-slate-600/60">
          <div className="flex items-center gap-2.5">
            <MonitorSmartphone className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-black tracking-wide text-amber-50 game-text-outline">
              战术系统设置
            </h2>
          </div>
          <button
            onClick={() => {
              gameAudio.playClick();
              onClose();
            }}
            className="min-w-[44px] min-h-[44px] rounded-xl game-btn-steel flex items-center justify-center"
            aria-label="关闭设置"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto game-scroll">
          {/* Audio controls */}
          <div className="bg-slate-900/70 border border-slate-700/70 rounded-xl p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {settings.sfxEnabled ? (
                  <Volume2 className="w-5 h-5 text-emerald-400" />
                ) : (
                  <VolumeX className="w-5 h-5 text-slate-400" />
                )}
                <div>
                  <div className="text-sm font-bold text-slate-100">战斗音效与警报</div>
                  <div className="text-xs text-slate-400">枪炮射击、爆炸反馈与界面按键音效</div>
                </div>
              </div>
              <button
                onClick={toggleSfx}
                className={`min-h-[40px] px-4 rounded-xl text-xs font-black whitespace-nowrap shrink-0 ${
                  settings.sfxEnabled ? 'game-btn-emerald' : 'game-btn-steel'
                }`}
              >
                {settings.sfxEnabled ? '已开启' : '已静音'}
              </button>
            </div>

            {settings.sfxEnabled && (
              <div className="flex items-center gap-3 pt-1">
                <span className="text-xs font-bold text-slate-300 w-16 shrink-0">音效音量</span>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={settings.sfxVolume}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    gameAudio.volume = v;
                    onUpdate({ sfxVolume: v });
                  }}
                  className="flex-1 accent-amber-400 h-2 bg-slate-700 rounded-lg cursor-pointer"
                />
                <span className="font-numeric text-xs font-bold text-amber-300 w-10 text-right">
                  {Math.round(settings.sfxVolume * 100)}%
                </span>
              </div>
            )}
          </div>

          {/* Combat visual toggles */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => {
                gameAudio.playClick();
                onUpdate({ screenShake: !settings.screenShake });
              }}
              className={`min-h-[54px] px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                settings.screenShake
                  ? 'bg-amber-500/15 border-amber-400/70 text-amber-100'
                  : 'bg-slate-900/70 border-slate-700 text-slate-400'
              }`}
            >
              <div className="text-xs font-black">爆炸震屏冲击</div>
              <div className="text-[11px] opacity-80 mt-0.5">
                {settings.screenShake ? '开启 · 榴弹与空袭震动' : '关闭 · 画面平稳'}
              </div>
            </button>

            <button
              onClick={() => {
                gameAudio.playClick();
                onUpdate({ damageNumbers: !settings.damageNumbers });
              }}
              className={`min-h-[54px] px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                settings.damageNumbers
                  ? 'bg-emerald-500/15 border-emerald-400/70 text-emerald-100'
                  : 'bg-slate-900/70 border-slate-700 text-slate-400'
              }`}
            >
              <div className="text-xs font-black">伤害与金币飘字</div>
              <div className="text-[11px] opacity-80 mt-0.5">
                {settings.damageNumbers ? '开启 · 实时伤害数值' : '关闭 · 极简战场'}
              </div>
            </button>
          </div>

          {/* Mobile Landscape Aspect Ratio Preview Switcher */}
          <div className="bg-slate-900/70 border border-slate-700/70 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-sky-400" />
              <span className="text-sm font-bold text-slate-100">手机横屏比例与刘海安全区适配</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {ASPECT_OPTIONS.map((opt) => {
                const active = settings.aspectMode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    onClick={() => {
                      gameAudio.playClick();
                      onUpdate({ aspectMode: opt.mode });
                    }}
                    className={`min-h-[46px] px-3 py-2 rounded-xl border text-left transition-all ${
                      active
                        ? 'bg-sky-500/20 border-sky-400 text-white shadow-inner'
                        : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="text-xs font-black">{opt.label}</div>
                    <div className="text-[11px] text-slate-400">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {onResetProgress && (
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-slate-400">如需重新体验初始流程可重置本地存档</span>
              <button
                onClick={() => {
                  gameAudio.playClick();
                  onResetProgress();
                }}
                className="min-h-[38px] px-3.5 rounded-lg bg-red-950/70 border border-red-700/70 text-red-300 text-xs font-bold hover:bg-red-900/70 whitespace-nowrap"
              >
                重置战绩存档
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
