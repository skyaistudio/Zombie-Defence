import React, { useCallback, useEffect, useState } from 'react';
import {
  EQUIP_SLOTS,
  GEN2_STAGES,
  loadGen2Progress,
  saveGen2Progress,
} from './gen2/data';
import {
  BattleResult,
  EquipSlotId,
  Gen2Progress,
  Gen2Screen,
  SkillFamily,
  WallModuleId,
} from './gen2/types';
import { BattleStage } from './gen2/BattleStage';
import { LobbyHub } from './gen2/LobbyHub';
import { gameAudio } from './game/audio';

export default function App() {
  const [progress, setProgress] = useState<Gen2Progress>(() => loadGen2Progress());
  const [screen, setScreen] = useState<Gen2Screen>('LOBBY');
  const [selectedStageId, setSelectedStageId] = useState<number>(1);

  useEffect(() => {
    gameAudio.enabled = progress.sfxEnabled;
    gameAudio.volume = 0.6;
  }, [progress.sfxEnabled]);

  useEffect(() => {
    saveGen2Progress(progress);
  }, [progress]);

  const activeStageIdx = Math.max(
    0,
    GEN2_STAGES.findIndex((s) => s.id === selectedStageId)
  );
  const activeStage = GEN2_STAGES[activeStageIdx] ?? GEN2_STAGES[0];
  const hasNextStage = activeStageIdx + 1 < GEN2_STAGES.length;

  const toggleSfx = useCallback(() => {
    setProgress((prev) => {
      const next = !prev.sfxEnabled;
      gameAudio.enabled = next;
      if (next) gameAudio.playClick();
      return { ...prev, sfxEnabled: next };
    });
  }, []);

  const handleStartBattle = useCallback(() => {
    setProgress((prev) => ({ ...prev, stamina: Math.max(0, prev.stamina - 5) }));
    setScreen('BATTLE');
  }, []);

  const handleNextStage = useCallback(() => {
    const nextStage = GEN2_STAGES[activeStageIdx + 1];
    if (!nextStage) {
      setScreen('LOBBY');
      return;
    }
    setSelectedStageId(nextStage.id);
  }, [activeStageIdx]);

  const handleLiveStat = useCallback((patch: Partial<Gen2Progress['stats']>) => {
    setProgress((prev) => ({
      ...prev,
      stats: {
        totalKills: prev.stats.totalKills + (patch.totalKills ?? 0),
        synergiesActivated: prev.stats.synergiesActivated + (patch.synergiesActivated ?? 0),
        barrelsDetonated: prev.stats.barrelsDetonated + (patch.barrelsDetonated ?? 0),
        wallModulesBuilt: prev.stats.wallModulesBuilt + (patch.wallModulesBuilt ?? 0),
        stagesCleared: prev.stats.stagesCleared + (patch.stagesCleared ?? 0),
        gearUpgrades: prev.stats.gearUpgrades + (patch.gearUpgrades ?? 0),
        skillUpgrades: prev.stats.skillUpgrades + (patch.skillUpgrades ?? 0),
      },
    }));
  }, []);

  const handleBattleComplete = useCallback((stageId: number, res: BattleResult) => {
    setProgress((prev) => {
      const prevStars = prev.stageStars[stageId] ?? 0;
      const nextXp = prev.xp + (res.victory ? 220 : 80);
      const nextOwnedGems =
        res.droppedGemId && !prev.ownedGemIds.includes(res.droppedGemId)
          ? [...prev.ownedGemIds, res.droppedGemId]
          : prev.ownedGemIds;

      return {
        ...prev,
        heroLevel: prev.heroLevel + Math.floor(nextXp / 400),
        xp: nextXp % 400,
        gold: prev.gold + res.earnedGold,
        blueprints: prev.blueprints + res.earnedBlueprints,
        manuals: prev.manuals + res.earnedManuals,
        gems: prev.gems + res.earnedGems,
        ownedGemIds: nextOwnedGems,
        stageStars: {
          ...prev.stageStars,
          [stageId]: Math.max(prevStars, res.stars),
        },
        stats: {
          ...prev.stats,
          totalKills: prev.stats.totalKills + res.kills,
          stagesCleared: prev.stats.stagesCleared + (res.victory ? 1 : 0),
        },
      };
    });
  }, []);

  const handleDoubleClaim = useCallback(
    (gold: number, blueprints: number, manuals: number, gems: number) => {
      setProgress((prev) => ({
        ...prev,
        gold: prev.gold + gold,
        blueprints: prev.blueprints + blueprints,
        manuals: prev.manuals + manuals,
        gems: prev.gems + gems,
      }));
    },
    []
  );

  const handleUpgradeEquip = useCallback(
    (slotId: EquipSlotId, goldCost: number, bpCost: number) => {
      setProgress((prev) => {
        const curLvl = prev.equipmentLevels[slotId] ?? 1;
        if (curLvl >= 15 || prev.gold < goldCost || prev.blueprints < bpCost) return prev;
        return {
          ...prev,
          gold: prev.gold - goldCost,
          blueprints: prev.blueprints - bpCost,
          equipmentLevels: {
            ...prev.equipmentLevels,
            [slotId]: curLvl + 1,
          },
          stats: {
            ...prev.stats,
            gearUpgrades: prev.stats.gearUpgrades + 1,
          },
        };
      });
    },
    []
  );

  const handleUpgradeAllEquip = useCallback(() => {
    setProgress((prev) => {
      let gold = prev.gold;
      let blueprints = prev.blueprints;
      const levels = { ...prev.equipmentLevels };
      let upgradesDone = 0;

      let changed = true;
      while (changed) {
        changed = false;
        const sortedSlots = [...EQUIP_SLOTS].sort((a, b) => (levels[a.id] ?? 1) - (levels[b.id] ?? 1));
        for (const slot of sortedSlots) {
          const curLvl = levels[slot.id] ?? 1;
          if (curLvl >= 15) continue;
          const gCost = Math.round(180 * Math.pow(1.42, curLvl - 1));
          const bCost = 3 + curLvl * 2;
          if (gold >= gCost && blueprints >= bCost) {
            gold -= gCost;
            blueprints -= bCost;
            levels[slot.id] = curLvl + 1;
            upgradesDone += 1;
            changed = true;
            break;
          }
        }
      }

      if (upgradesDone === 0) return prev;
      return {
        ...prev,
        gold,
        blueprints,
        equipmentLevels: levels,
        stats: {
          ...prev.stats,
          gearUpgrades: prev.stats.gearUpgrades + upgradesDone,
        },
      };
    });
  }, []);

  const handlePromoteHeroRank = useCallback((goldCost: number, gemCost: number) => {
    setProgress((prev) => {
      if (prev.heroRank >= 5 || prev.gold < goldCost || prev.gems < gemCost) return prev;
      return {
        ...prev,
        gold: prev.gold - goldCost,
        gems: prev.gems - gemCost,
        heroRank: prev.heroRank + 1,
      };
    });
  }, []);

  const handleToggleGem = useCallback((gemId: string) => {
    setProgress((prev) => {
      if (!prev.ownedGemIds.includes(gemId)) return prev;
      if (prev.equippedGemIds.includes(gemId)) {
        return {
          ...prev,
          equippedGemIds: prev.equippedGemIds.filter((id) => id !== gemId),
        };
      }
      if (prev.equippedGemIds.length >= 3) return prev;
      return {
        ...prev,
        equippedGemIds: [...prev.equippedGemIds, gemId],
      };
    });
  }, []);

  const handleUpgradeSkill = useCallback(
    (fam: SkillFamily, goldCost: number, manualCost: number) => {
      setProgress((prev) => {
        const curLvl = prev.skillLevels[fam] ?? 1;
        if (curLvl >= 10 || prev.gold < goldCost || prev.manuals < manualCost) return prev;
        return {
          ...prev,
          gold: prev.gold - goldCost,
          manuals: prev.manuals - manualCost,
          skillLevels: {
            ...prev.skillLevels,
            [fam]: curLvl + 1,
          },
          stats: {
            ...prev.stats,
            skillUpgrades: prev.stats.skillUpgrades + 1,
          },
        };
      });
    },
    []
  );

  const handleUpgradeWallMeta = useCallback(
    (modId: WallModuleId, goldCost: number, gemCost: number) => {
      setProgress((prev) => {
        const curLvl = prev.wallMetaLevels[modId] ?? 0;
        if (curLvl >= 5 || prev.gold < goldCost || prev.gems < gemCost) return prev;
        return {
          ...prev,
          gold: prev.gold - goldCost,
          gems: prev.gems - gemCost,
          wallMetaLevels: {
            ...prev.wallMetaLevels,
            [modId]: curLvl + 1,
          },
        };
      });
    },
    []
  );

  const handleClaimMission = useCallback(
    (id: string, gold: number, blueprints: number, manuals: number) => {
      setProgress((prev) => {
        if (prev.claimedMissions.includes(id)) return prev;
        return {
          ...prev,
          gold: prev.gold + gold,
          blueprints: prev.blueprints + blueprints,
          manuals: prev.manuals + manuals,
          claimedMissions: [...prev.claimedMissions, id],
        };
      });
    },
    []
  );

  const handlePatrolLoot = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      gold: prev.gold + 160,
      blueprints: prev.blueprints + 3,
      manuals: prev.manuals + 2,
    }));
  }, []);

  return (
    <div className="w-screen h-[100dvh] bg-[#090D12] text-slate-100 overflow-hidden flex items-center justify-center">
      {/* SINGLE MAIN 9:16 VERTICAL MOBILE GAME STAGE */}
      <div className="relative w-full h-full sm:w-auto sm:h-[min(96dvh,920px)] sm:aspect-[9/16] sm:rounded-[28px] sm:border-[3px] sm:border-slate-700/90 sm:shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden bg-[#0E1318] shrink-0">
        {screen === 'BATTLE' ? (
          <BattleStage
            stage={activeStage}
            progress={progress}
            hasNextStage={hasNextStage}
            onNextStage={handleNextStage}
            onExit={() => setScreen('LOBBY')}
            onToggleSfx={toggleSfx}
            onComplete={handleBattleComplete}
            onDoubleClaim={handleDoubleClaim}
            onLiveStat={handleLiveStat}
          />
        ) : (
          <LobbyHub
            screen={screen}
            progress={progress}
            selectedStageId={selectedStageId}
            onSelectStage={setSelectedStageId}
            onChangeTab={setScreen}
            onStartBattle={handleStartBattle}
            onToggleSfx={toggleSfx}
            onUpgradeEquip={handleUpgradeEquip}
            onUpgradeAllEquip={handleUpgradeAllEquip}
            onPromoteHeroRank={handlePromoteHeroRank}
            onToggleGem={handleToggleGem}
            onUpgradeSkill={handleUpgradeSkill}
            onUpgradeWallMeta={handleUpgradeWallMeta}
            onClaimMission={handleClaimMission}
            onPatrolLoot={handlePatrolLoot}
          />
        )}
      </div>
    </div>
  );
}
