import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './audio/SoundEngine';
import { CustomizeModal, CustomizeTabKey } from './components/CustomizeModal';
import { GameplayHUD } from './components/GameplayHUD';
import { ResultModal } from './components/ResultModal';
import { ShowroomOverlay } from './components/ShowroomOverlay';
import { TopBar } from './components/TopBar';
import { TrackSelectorModal } from './components/TrackSelectorModal';
import { UpgradeModal } from './components/UpgradeModal';
import { BIKES, DEFAULT_UPGRADES } from './data/bikes';
import { TRACKS } from './data/customization';
import { useGameProgress } from './state/useGameProgress';
import { GameEngine, InputState } from './three/GameEngine';
import { CameraMode, GameScreen, GarageSubPanel, PlayStatus, TelemetryState } from './types/game';

const INITIAL_TELEMETRY: TelemetryState = {
  speedKmh: 0,
  rpmRatio: 0.2,
  gear: 1,
  distanceMeters: 0,
  trackLengthMeters: 1600,
  airborne: false,
  inLoop: false,
  wheelie: false,
  surfaceType: 'asphalt',
  isWetSurface: false,
  edgeDanger: 0,
  stuntScore: 0,
  runCoins: 0,
  comboMultiplier: 1,
  latestStunt: null,
  latestStuntPoints: 0,
  stuntsCount: 0,
  crashReason: null,
  nitroRatio: 1,
  elapsedTime: 0,
};

export default function App() {
  const {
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
  } = useGameProgress();

  const [screen, setScreen] = useState<GameScreen>('garage');
  const [subPanel, setSubPanel] = useState<GarageSubPanel>('none');
  const [playStatus, setPlayStatus] = useState<PlayStatus>('running');
  const [telemetry, setTelemetry] = useState<TelemetryState>(INITIAL_TELEMETRY);
  const [muted, setMuted] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>('chase');
  const [customizeInitialTab, setCustomizeInitialTab] = useState<CustomizeTabKey>('helmet');
  const [customModelName, setCustomModelName] = useState<string | null>(null);
  const [customModelLoading, setCustomModelLoading] = useState(false);
  const [customModelError, setCustomModelError] = useState<string | null>(null);
  const [showTouchPads, setShowTouchPads] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768
      : false
  );

  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const selectedBike = useMemo(
    () => BIKES.find((b) => b.id === progress.selectedBikeId) ?? BIKES[0],
    [progress.selectedBikeId]
  );

  const selectedTrack = useMemo(
    () => TRACKS.find((t) => t.id === progress.selectedTrackId) ?? TRACKS[0],
    [progress.selectedTrackId]
  );

  const currentUpgrades = useMemo(
    () => progress.bikeUpgrades[selectedBike.id] ?? DEFAULT_UPGRADES,
    [progress.bikeUpgrades, selectedBike.id]
  );

  const callbacksRef = useRef({
    addCoins,
    recordRunReward,
    selectedTrack,
  });
  callbacksRef.current = { addCoins, recordRunReward, selectedTrack };

  // Mount Three.js WebGL Engine once in isolated container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new GameEngine(
      container,
      selectedBike,
      currentUpgrades,
      progress.outfit,
      selectedTrack,
      {
        onTelemetry: (t) => setTelemetry(t),
        onCrash: (_reason, t) => {
          setTelemetry(t);
          setPlayStatus('crashed');
        },
        onFinish: (t) => {
          setTelemetry(t);
          setPlayStatus('finished');
          const tr = callbacksRef.current.selectedTrack;
          callbacksRef.current.recordRunReward(tr.id, t.stuntScore, tr.rewardCoins, tr.rewardDiamonds);
        },
        onCoinCollected: (amount) => {
          callbacksRef.current.addCoins(amount);
        },
        onCustomRiderChange: (label) => {
          setCustomModelName(label);
        },
      }
    );

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync bike, upgrades, outfit, track, and sub-panel focus to engine
  useEffect(() => {
    engineRef.current?.setSelectedBike(selectedBike, currentUpgrades);
  }, [selectedBike, currentUpgrades]);

  useEffect(() => {
    engineRef.current?.setUpgrades(currentUpgrades);
  }, [currentUpgrades]);

  useEffect(() => {
    engineRef.current?.setOutfit(progress.outfit);
  }, [progress.outfit]);

  useEffect(() => {
    engineRef.current?.setTrack(selectedTrack);
  }, [selectedTrack]);

  useEffect(() => {
    engineRef.current?.setGarageSubPanel(subPanel);
  }, [subPanel]);

  // Keyboard Gameplay Controls + Window Blur Reset
  useEffect(() => {
    if (screen !== 'playing') return;

    const mapKey = (code: string): Partial<InputState> | null => {
      switch (code) {
        case 'KeyW':
        case 'ArrowUp':
          return { throttle: true };
        case 'KeyS':
        case 'ArrowDown':
          return { brake: true };
        case 'KeyA':
        case 'ArrowLeft':
          return { left: true };
        case 'KeyD':
        case 'ArrowRight':
          return { right: true };
        case 'KeyQ':
        case 'Space':
          return { pitchUp: true };
        case 'KeyE':
          return { pitchDown: true };
        case 'ShiftLeft':
        case 'ShiftRight':
          return { nitro: true };
        default:
          return null;
      }
    };

    const unmapKey = (code: string): Partial<InputState> | null => {
      switch (code) {
        case 'KeyW':
        case 'ArrowUp':
          return { throttle: false };
        case 'KeyS':
        case 'ArrowDown':
          return { brake: false };
        case 'KeyA':
        case 'ArrowLeft':
          return { left: false };
        case 'KeyD':
        case 'ArrowRight':
          return { right: false };
        case 'KeyQ':
        case 'Space':
          return { pitchUp: false };
        case 'KeyE':
          return { pitchDown: false };
        case 'ShiftLeft':
        case 'ShiftRight':
          return { nitro: false };
        default:
          return null;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        setPlayStatus((prev) => {
          if (prev === 'running') {
            engineRef.current?.setPlayStatus('paused');
            return 'paused';
          }
          if (prev === 'paused') {
            engineRef.current?.setPlayStatus('running');
            return 'running';
          }
          return prev;
        });
        return;
      }
      if (e.code === 'KeyR') {
        engineRef.current?.respawnAtCheckpoint();
        setPlayStatus('running');
        return;
      }
      if (e.code === 'KeyC') {
        setCameraMode((prev) => {
          const next: CameraMode = prev === 'chase' ? 'first-person' : 'chase';
          engineRef.current?.setCameraMode(next);
          return next;
        });
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        engineRef.current?.triggerHop();
      }
      const mapped = mapKey(e.code);
      if (mapped) {
        e.preventDefault();
        engineRef.current?.setInput(mapped);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const unmapped = unmapKey(e.code);
      if (unmapped) {
        engineRef.current?.setInput(unmapped);
      }
    };

    const clearAll = () => {
      engineRef.current?.setInput({
        throttle: false,
        brake: false,
        left: false,
        right: false,
        pitchUp: false,
        pitchDown: false,
        nitro: false,
      });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearAll);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearAll);
      clearAll();
    };
  }, [screen]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleToggleCamera = useCallback(() => {
    soundEngine.playClick();
    setCameraMode((prev) => {
      const next: CameraMode = prev === 'chase' ? 'first-person' : 'chase';
      engineRef.current?.setCameraMode(next);
      return next;
    });
  }, []);

  const handleUploadCustomModel = useCallback(async (files: FileList | File[]) => {
    if (!engineRef.current) return;
    setCustomModelLoading(true);
    setCustomModelError(null);
    try {
      const label = await engineRef.current.loadCustomRiderFiles(files);
      setCustomModelName(label);
      soundEngine.playClick();
    } catch (err) {
      setCustomModelError(err instanceof Error ? err.message : 'Failed to load 3D model file.');
    } finally {
      setCustomModelLoading(false);
    }
  }, []);

  const handleResetCustomModel = useCallback(() => {
    soundEngine.playClick();
    setCustomModelError(null);
    engineRef.current?.clearCustomRider();
    setCustomModelName(null);
  }, []);

  const handlePlay = useCallback(() => {
    soundEngine.playClick();
    setSubPanel('none');
    setPlayStatus('running');
    setScreen('playing');
    engineRef.current?.setCameraMode(cameraMode);
    engineRef.current?.startRace(selectedTrack, selectedBike, currentUpgrades);
  }, [selectedTrack, selectedBike, currentUpgrades, cameraMode]);

  const handleReturnToGarage = useCallback(() => {
    soundEngine.playClick();
    engineRef.current?.returnToGarage();
    setScreen('garage');
    setPlayStatus('running');
  }, []);

  const handleResume = useCallback(() => {
    soundEngine.playClick();
    engineRef.current?.setPlayStatus('running');
    setPlayStatus('running');
  }, []);

  const handlePause = useCallback(() => {
    soundEngine.playClick();
    engineRef.current?.setPlayStatus('paused');
    setPlayStatus('paused');
  }, []);

  const handleRespawn = useCallback(() => {
    soundEngine.playClick();
    engineRef.current?.respawnAtCheckpoint();
    setPlayStatus('running');
  }, []);

  const handleRestart = useCallback(() => {
    soundEngine.playClick();
    engineRef.current?.restartRun();
    setPlayStatus('running');
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-950 font-sans text-white">
      {/* Isolated 3D WebGL Viewport Container */}
      <div ref={mountRef} className="fixed inset-0 h-full w-full" />

      {screen === 'garage' && (
        <>
          <TopBar
            progress={progress}
            selectedTrack={selectedTrack}
            muted={muted}
            onToggleMute={handleToggleMute}
            onOpenTracks={() => {
              soundEngine.playClick();
              setSubPanel('tracks');
            }}
            onUpdateName={updatePlayerName}
          />

          {subPanel === 'none' && (
            <ShowroomOverlay
              bikes={BIKES}
              selectedBike={selectedBike}
              upgrades={currentUpgrades}
              progress={progress}
              selectedTrack={selectedTrack}
              onSelectBike={(id) => {
                soundEngine.playClick();
                selectBike(id);
              }}
              onUnlockBike={(id) => {
                soundEngine.playClick();
                unlockBike(id);
              }}
              onPlay={handlePlay}
              onOpenUpgrade={() => {
                soundEngine.playClick();
                setSubPanel('upgrade');
              }}
              onOpenCustomize={() => {
                soundEngine.playClick();
                setCustomizeInitialTab('helmet');
                setSubPanel('customize');
              }}
              onOpenModelUpload={() => {
                soundEngine.playClick();
                setCustomizeInitialTab('model');
                setSubPanel('customize');
              }}
            />
          )}

          {subPanel === 'upgrade' && (
            <UpgradeModal
              bike={selectedBike}
              upgrades={currentUpgrades}
              coins={progress.coins}
              onUpgrade={(stat) => {
                soundEngine.playClick();
                upgradeBikeStat(selectedBike.id, stat);
              }}
              onClose={() => {
                soundEngine.playClick();
                setSubPanel('none');
              }}
            />
          )}

          {subPanel === 'customize' && (
            <CustomizeModal
              progress={progress}
              initialTab={customizeInitialTab}
              customModelName={customModelName}
              customModelLoading={customModelLoading}
              customModelError={customModelError}
              onSelectGear={(id) => {
                soundEngine.playClick();
                equipOrUnlockGear(id);
              }}
              onApplyPreset={(outfit) => {
                soundEngine.playClick();
                applyOutfitPreset(outfit);
              }}
              onUploadCustomModel={handleUploadCustomModel}
              onResetCustomModel={handleResetCustomModel}
              onClose={() => {
                soundEngine.playClick();
                setSubPanel('none');
              }}
            />
          )}

          {subPanel === 'tracks' && (
            <TrackSelectorModal
              tracks={TRACKS}
              progress={progress}
              onSelectTrack={(id) => {
                soundEngine.playClick();
                selectTrack(id);
              }}
              onUnlockTrack={(id) => {
                soundEngine.playClick();
                unlockTrack(id);
              }}
              onClose={() => {
                soundEngine.playClick();
                setSubPanel('none');
              }}
            />
          )}
        </>
      )}

      {screen === 'playing' && (
        <>
          <GameplayHUD
            telemetry={telemetry}
            track={selectedTrack}
            muted={muted}
            cameraMode={cameraMode}
            showTouchPads={showTouchPads}
            onToggleTouchPads={() => setShowTouchPads((v) => !v)}
            onToggleCamera={handleToggleCamera}
            onToggleMute={handleToggleMute}
            onPause={handlePause}
            onRespawn={handleRespawn}
            onHop={() => engineRef.current?.triggerHop()}
            onInputChange={(partial) => engineRef.current?.setInput(partial)}
          />

          <ResultModal
            status={playStatus}
            telemetry={telemetry}
            track={selectedTrack}
            onResume={handleResume}
            onRespawn={handleRespawn}
            onRestart={handleRestart}
            onGarage={handleReturnToGarage}
          />
        </>
      )}
    </div>
  );
}
