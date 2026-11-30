import { useCallback, useEffect, useState } from 'react';
import { BIKES, DEFAULT_UPGRADES, getUpgradeCost } from '../data/bikes';
import { ALL_GEAR, TRACKS } from '../data/customization';
import { BikeUpgradeLevels, PlayerProgress, RiderOutfit, UpgradeKey } from '../types/game';

const STORAGE_KEY = 'apex_moto_3d_progress_v4';

const INITIAL_PROGRESS: PlayerProgress = {
  playerName: 'APEX RIDER',
  level: 1,
  xp: 0,
  coins: 2500,
  diamonds: 15,
  selectedBikeId: BIKES[0].id,
  selectedTrackId: TRACKS[0].id,
  unlockedBikeIds: [BIKES[0].id],
  unlockedTrackIds: [
    TRACKS[0].id,
    TRACKS[1].id,
    TRACKS[2].id,
    TRACKS[3].id,
    TRACKS[4].id,
    TRACKS[5].id,
  ],
  unlockedGearIds: ALL_GEAR.filter((g) => g.priceCoins === 0).map((g) => g.id),
  bikeUpgrades: {
    [BIKES[0].id]: { ...DEFAULT_UPGRADES },
  },
  outfit: {
    helmetId: 'helmet-none',
    jacketId: 'jacket-girl-toon',
    pantsId: 'pants-girl-toon',
    shoesId: 'shoes-girl-toon',
  },
  bestScores: {},
};

function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      ...INITIAL_PROGRESS,
      ...parsed,
      outfit: { ...INITIAL_PROGRESS.outfit, ...(parsed.outfit || {}) },
      bikeUpgrades: { ...INITIAL_PROGRESS.bikeUpgrades, ...(parsed.bikeUpgrades || {}) },
    };
  } catch {
    return INITIAL_PROGRESS;
  }
}

export function useGameProgress() {
  const [progress, setProgress] = useState<PlayerProgress>(loadProgress);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage quota
    }
  }, [progress]);

  const selectBike = useCallback((bikeId: string) => {
    setProgress((p) => ({ ...p, selectedBikeId: bikeId }));
  }, []);

  const selectTrack = useCallback((trackId: string) => {
    setProgress((p) => ({ ...p, selectedTrackId: trackId }));
  }, []);

  const unlockBike = useCallback((bikeId: string): boolean => {
    const bike = BIKES.find((b) => b.id === bikeId);
    if (!bike) return false;
    let success = false;
    setProgress((p) => {
      if (p.unlockedBikeIds.includes(bikeId)) {
        success = true;
        return p;
      }
      const needDiamonds = bike.priceDiamonds ?? 0;
      if (p.coins < bike.priceCoins || p.diamonds < needDiamonds) {
        return p;
      }
      success = true;
      return {
        ...p,
        coins: p.coins - bike.priceCoins,
        diamonds: p.diamonds - needDiamonds,
        unlockedBikeIds: [...p.unlockedBikeIds, bikeId],
        selectedBikeId: bikeId,
        bikeUpgrades: {
          ...p.bikeUpgrades,
          [bikeId]: p.bikeUpgrades[bikeId] ?? { ...DEFAULT_UPGRADES },
        },
      };
    });
    return success;
  }, []);

  const unlockTrack = useCallback((trackId: string): boolean => {
    const track = TRACKS.find((t) => t.id === trackId);
    if (!track) return false;
    let success = false;
    setProgress((p) => {
      if (p.unlockedTrackIds.includes(trackId)) {
        success = true;
        return p;
      }
      if (p.coins < track.unlockCoins) return p;
      success = true;
      return {
        ...p,
        coins: p.coins - track.unlockCoins,
        unlockedTrackIds: [...p.unlockedTrackIds, trackId],
        selectedTrackId: trackId,
      };
    });
    return success;
  }, []);

  const upgradeBikeStat = useCallback((bikeId: string, stat: UpgradeKey): boolean => {
    let success = false;
    setProgress((p) => {
      const current: BikeUpgradeLevels = p.bikeUpgrades[bikeId] ?? { ...DEFAULT_UPGRADES };
      const level = current[stat];
      if (level >= 5) return p;
      const cost = getUpgradeCost(level);
      if (p.coins < cost) return p;
      success = true;
      return {
        ...p,
        coins: p.coins - cost,
        bikeUpgrades: {
          ...p.bikeUpgrades,
          [bikeId]: { ...current, [stat]: level + 1 },
        },
      };
    });
    return success;
  }, []);

  const equipOrUnlockGear = useCallback((gearId: string): boolean => {
    const item = ALL_GEAR.find((g) => g.id === gearId);
    if (!item) return false;
    let success = false;
    setProgress((p) => {
      const isUnlocked = p.unlockedGearIds.includes(gearId);
      if (!isUnlocked && p.coins < item.priceCoins) {
        return p;
      }
      success = true;
      const slotKey: keyof RiderOutfit =
        item.slot === 'helmet'
          ? 'helmetId'
          : item.slot === 'jacket'
          ? 'jacketId'
          : item.slot === 'pants'
          ? 'pantsId'
          : 'shoesId';

      return {
        ...p,
        coins: isUnlocked ? p.coins : p.coins - item.priceCoins,
        unlockedGearIds: isUnlocked ? p.unlockedGearIds : [...p.unlockedGearIds, gearId],
        outfit: {
          ...p.outfit,
          [slotKey]: gearId,
        },
      };
    });
    return success;
  }, []);

  const applyOutfitPreset = useCallback((outfit: RiderOutfit) => {
    setProgress((p) => {
      // Unlock any affordable items or equip unlocked ones, and auto-unlock preset items if player has coins?
      // Better: unlock any free or owned items; if all owned or affordable, unlock & equip!
      const ids = [outfit.helmetId, outfit.jacketId, outfit.pantsId, outfit.shoesId];
      let totalCost = 0;
      const toUnlock: string[] = [];
      for (const id of ids) {
        if (!p.unlockedGearIds.includes(id)) {
          const item = ALL_GEAR.find((g) => g.id === id);
          if (item) {
            totalCost += item.priceCoins;
            toUnlock.push(id);
          }
        }
      }
      if (p.coins < totalCost) return p;
      return {
        ...p,
        coins: p.coins - totalCost,
        unlockedGearIds: [...p.unlockedGearIds, ...toUnlock],
        outfit,
      };
    });
  }, []);

  const addCoins = useCallback((amount: number) => {
    if (amount <= 0) return;
    setProgress((p) => ({ ...p, coins: p.coins + amount }));
  }, []);

  const recordRunReward = useCallback((trackId: string, score: number, bonusCoins: number, bonusDiamonds: number) => {
    setProgress((p) => {
      const newXp = p.xp + Math.round(score * 0.25) + 120;
      const newLevel = 1 + Math.floor(newXp / 1000);
      const prevBest = p.bestScores[trackId] ?? 0;
      return {
        ...p,
        xp: newXp,
        level: newLevel,
        coins: p.coins + bonusCoins,
        diamonds: p.diamonds + bonusDiamonds,
        bestScores: {
          ...p.bestScores,
          [trackId]: Math.max(prevBest, score),
        },
      };
    });
  }, []);

  const updatePlayerName = useCallback((name: string) => {
    const clean = name.trim().slice(0, 14) || 'APEX RIDER';
    setProgress((p) => ({ ...p, playerName: clean }));
  }, []);

  return {
    progress,
    selectBike,
    selectTrack,
    unlockBike,
    unlockTrack,
    upgradeBikeStat,
    equipOrUnlockGear,
    applyOutfitPreset,
    addCoins,
    recordRunReward,
    updatePlayerName,
  };
}
