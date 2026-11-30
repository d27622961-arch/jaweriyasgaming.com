import React from 'react';
import {
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Flame,
  Coins,
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Gamepad2,
  Camera,
} from 'lucide-react';
import { InputState } from '../three/GameEngine';
import { CameraMode, SurfaceMaterialType, TelemetryState, TrackSpec } from '../types/game';

interface GameplayHUDProps {
  telemetry: TelemetryState;
  track: TrackSpec;
  muted: boolean;
  cameraMode: CameraMode;
  showTouchPads: boolean;
  onToggleTouchPads: () => void;
  onToggleCamera: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRespawn: () => void;
  onHop: () => void;
  onInputChange: (partial: Partial<InputState>) => void;
}

const SURFACE_LABELS: Record<SurfaceMaterialType, { label: string; colorClass: string }> = {
  bark: { label: 'TREE STICK', colorClass: 'text-amber-300 border-amber-500/40 bg-amber-500/15' },
  'wet-wood': { label: 'WET BRANCH', colorClass: 'text-cyan-300 border-cyan-500/40 bg-cyan-500/15' },
  wood: { label: 'WOOD PLANK', colorClass: 'text-amber-300 border-amber-500/40 bg-amber-500/15' },
  bamboo: { label: 'BAMBOO POLE', colorClass: 'text-lime-300 border-lime-500/40 bg-lime-500/15' },
  steel: { label: 'STEEL I-BEAM', colorClass: 'text-sky-300 border-sky-500/40 bg-sky-500/15' },
  dirt: { label: 'CANYON DIRT', colorClass: 'text-orange-300 border-orange-500/40 bg-orange-500/15' },
  asphalt: { label: 'ASPHALT', colorClass: 'text-slate-300 border-slate-600/60 bg-slate-800/70' },
};

export const GameplayHUD: React.FC<GameplayHUDProps> = ({
  telemetry,
  track,
  muted,
  cameraMode,
  showTouchPads,
  onToggleTouchPads,
  onToggleCamera,
  onToggleMute,
  onPause,
  onRespawn,
  onHop,
  onInputChange,
}) => {
  const progressPct = Math.min(100, (telemetry.distanceMeters / Math.max(1, telemetry.trackLengthMeters)) * 100);
  const surfaceInfo = SURFACE_LABELS[telemetry.surfaceType] ?? SURFACE_LABELS.asphalt;
  const edgePct = Math.round(Math.min(1, Math.max(0, telemetry.edgeDanger)) * 100);

  const bindHold = (key: keyof InputState) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onInputChange({ [key]: true });
    },
    onPointerUp: () => onInputChange({ [key]: false }),
    onPointerLeave: () => onInputChange({ [key]: false }),
    onPointerCancel: () => onInputChange({ [key]: false }),
  });

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Perimeter Cluster */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Score, Combo & Run Coins */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-3 rounded-xl border border-slate-700/80 bg-slate-950/88 px-3.5 py-2 shadow-lg">
            <div>
              <div className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                Stunt Score
              </div>
              <div className="font-mono text-lg font-black tabular-nums text-white">
                {telemetry.stuntScore.toLocaleString()}
              </div>
            </div>

            {telemetry.comboMultiplier > 1 && (
              <div className="rounded-lg bg-orange-500/20 px-2 py-1 font-mono text-xs font-black text-orange-400">
                x{telemetry.comboMultiplier}
              </div>
            )}

            <div className="h-7 w-px bg-slate-800" />

            <div className="flex items-center gap-1.5">
              <Coins className="h-4 w-4 text-amber-400" />
              <span className="font-mono text-sm font-black tabular-nums text-amber-300">
                +{telemetry.runCoins}
              </span>
            </div>
          </div>

          <div className="hidden text-[11px] font-semibold tracking-wide text-slate-200/85 drop-shadow sm:block">
            W/↑ Gas · S/↓ Brake · A/D Micro-Steer · Space Hop · Q/E Flip · C Camera · R Respawn
          </div>
        </div>

        {/* Top-Center: Track Progress Bar */}
        <div className="hidden w-64 flex-col items-center rounded-xl border border-slate-700/80 bg-slate-950/88 px-3.5 py-2 shadow-lg md:flex">
          <div className="flex w-full items-center justify-between text-[10px] font-bold tracking-widest text-slate-300 uppercase">
            <span>{track.name}</span>
            <span className="font-mono tabular-nums text-orange-400">
              {telemetry.distanceMeters} / {telemetry.trackLengthMeters}m
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-100"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Top-Right: Utility Action Buttons */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={onToggleCamera}
            className={`flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold uppercase shadow-lg transition ${
              cameraMode === 'first-person'
                ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                : 'border-slate-700/80 bg-slate-950/88 text-slate-200 hover:border-slate-500 hover:text-white'
            }`}
            title="Switch Camera: Chase / Handlebar View (C)"
          >
            <Camera className="h-4 w-4" />
            <span className="hidden sm:inline">
              {cameraMode === 'first-person' ? 'Handlebar' : 'Chase Cam'}
            </span>
          </button>

          <button
            onClick={onToggleTouchPads}
            className={`flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold uppercase shadow-lg transition ${
              showTouchPads
                ? 'border-orange-400 bg-orange-500/20 text-orange-300'
                : 'border-slate-700/80 bg-slate-950/88 text-slate-300 hover:text-white'
            }`}
            title="Toggle On-Screen Controls"
          >
            <Gamepad2 className="h-4 w-4" />
            <span className="hidden sm:inline">Touch/Mouse</span>
          </button>

          <button
            onClick={onRespawn}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/88 text-slate-200 shadow-lg hover:border-slate-500 hover:text-white"
            title="Respawn at Checkpoint (R)"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            onClick={onToggleMute}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/88 text-slate-200 shadow-lg hover:border-slate-500"
            title={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
          </button>

          <button
            onClick={onPause}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/88 text-white shadow-lg hover:border-orange-400"
            title="Pause (Esc)"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Center-Top Stunt Callout Banner (Non-blocking) */}
      {telemetry.latestStunt && !telemetry.crashReason && (
        <div className="mx-auto mt-3 flex flex-col items-center">
          <div className="rounded-xl border border-amber-400/60 bg-slate-950/90 px-5 py-2 text-center shadow-2xl">
            <div className="text-base font-black tracking-widest text-amber-400 uppercase sm:text-xl">
              {telemetry.latestStunt}!
            </div>
            {telemetry.latestStuntPoints > 0 && (
              <div className="font-mono text-xs font-extrabold text-emerald-400">
                +{telemetry.latestStuntPoints} PTS
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bottom Perimeter Cluster: Touch Controls + Speedometer */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left: Touch/Mouse Steer & Flip Pad OR Airborne Hint */}
        <div className="flex items-end gap-2">
          {showTouchPads && (
            <div className="pointer-events-auto flex flex-col gap-2 select-none">
              <div className="flex gap-2">
                <button
                  {...bindHold('pitchUp')}
                  className="flex h-12 w-16 items-center justify-center rounded-xl border border-slate-600 bg-slate-950/90 text-[11px] font-black text-amber-300 shadow-lg active:bg-amber-500 active:text-slate-950"
                >
                  <RotateCw className="mr-1 h-3.5 w-3.5 -scale-x-100" />
                  BACK
                </button>
                <button
                  {...bindHold('pitchDown')}
                  className="flex h-12 w-16 items-center justify-center rounded-xl border border-slate-600 bg-slate-950/90 text-[11px] font-black text-sky-300 shadow-lg active:bg-sky-500 active:text-slate-950"
                >
                  <RotateCw className="mr-1 h-3.5 w-3.5" />
                  FRONT
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  {...bindHold('left')}
                  className="flex h-14 w-16 items-center justify-center rounded-xl border border-slate-600 bg-slate-950/90 text-white shadow-lg active:bg-orange-500 active:text-slate-950"
                  aria-label="Steer Left"
                >
                  <ArrowLeft className="h-6 w-6" />
                </button>
                <button
                  {...bindHold('right')}
                  className="flex h-14 w-16 items-center justify-center rounded-xl border border-slate-600 bg-slate-950/90 text-white shadow-lg active:bg-orange-500 active:text-slate-950"
                  aria-label="Steer Right"
                >
                  <ArrowRight className="h-6 w-6" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom-Center: Compact Telemetry + Plank Balance Gauge */}
        <div className="flex flex-col items-center gap-1.5">
          {track.isPlankChallenge && (
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-700/85 bg-slate-950/90 px-3 py-1.5 shadow-xl">
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-black tracking-wider uppercase ${surfaceInfo.colorClass}`}
              >
                {telemetry.airborne ? 'AIRBORNE' : surfaceInfo.label}
              </span>
              {telemetry.isWetSurface && !telemetry.airborne && (
                <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[9px] font-black tracking-wider text-cyan-300 uppercase">
                  SLIPPERY
                </span>
              )}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Balance
                </span>
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full transition-all duration-75 ${
                      edgePct > 75
                        ? 'bg-rose-500'
                        : edgePct > 45
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                    }`}
                    style={{ width: `${Math.max(8, edgePct)}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center gap-4 rounded-2xl border border-slate-700/85 bg-slate-950/90 px-4 py-2.5 shadow-2xl">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-3xl font-black tabular-nums text-white sm:text-4xl">
                {telemetry.speedKmh}
              </span>
              <span className="text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
                KM/H
              </span>
            </div>

            <div className="h-8 w-px bg-slate-800" />

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-3 text-[10px] font-bold tracking-wider uppercase">
                <span className="text-slate-400">
                  GEAR <strong className="font-mono text-orange-400">{telemetry.gear}</strong>
                </span>
                <span className="flex items-center gap-1 text-cyan-400">
                  <Flame className="h-3 w-3" />
                  NITRO
                </span>
              </div>
              {/* RPM Bar */}
              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full transition-all duration-75 ${
                    telemetry.rpmRatio > 0.88 ? 'bg-rose-500' : 'bg-emerald-400'
                  }`}
                  style={{ width: `${Math.min(100, telemetry.rpmRatio * 100)}%` }}
                />
              </div>
              {/* Nitro Bar */}
              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-cyan-400 transition-all duration-75"
                  style={{ width: `${Math.round(telemetry.nitroRatio * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Bottom-Right: Throttle / Brake / Nitro Pads */}
        <div className="flex items-end gap-2">
          {showTouchPads && (
            <div className="pointer-events-auto flex items-end gap-2 select-none">
                <button
                  {...bindHold('brake')}
                  className="flex h-14 w-16 items-center justify-center rounded-xl border border-rose-500/50 bg-slate-950/90 text-xs font-black tracking-wider text-rose-400 uppercase shadow-lg active:bg-rose-500 active:text-slate-950"
                >
                  BRAKE
                </button>
                <div className="flex flex-col gap-2">
                  {track.isPlankChallenge ? (
                    <button
                      onPointerDown={(e) => {
                        e.preventDefault();
                        onHop();
                      }}
                      className="flex h-11 w-20 items-center justify-center rounded-xl border border-lime-500/55 bg-slate-950/90 text-xs font-black tracking-wider text-lime-300 uppercase shadow-lg active:bg-lime-400 active:text-slate-950"
                    >
                      HOP
                    </button>
                  ) : (
                    <button
                      {...bindHold('nitro')}
                      className="flex h-11 w-20 items-center justify-center gap-1 rounded-xl border border-cyan-500/50 bg-slate-950/90 text-xs font-black tracking-wider text-cyan-300 uppercase shadow-lg active:bg-cyan-400 active:text-slate-950"
                    >
                      <Flame className="h-3.5 w-3.5" />
                      NITRO
                    </button>
                  )}
                  <button
                    {...bindHold('throttle')}
                    className="flex h-16 w-20 items-center justify-center rounded-xl border border-emerald-500/60 bg-emerald-500/20 text-sm font-black tracking-wider text-emerald-300 uppercase shadow-lg active:bg-emerald-500 active:text-slate-950"
                  >
                    GAS
                  </button>
                </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
