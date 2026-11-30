import React from 'react';
import { Trophy, RotateCcw, Home, Play, AlertTriangle, Coins, Gem } from 'lucide-react';
import { PlayStatus, TelemetryState, TrackSpec } from '../types/game';

interface ResultModalProps {
  status: PlayStatus;
  telemetry: TelemetryState;
  track: TrackSpec;
  onResume: () => void;
  onRespawn: () => void;
  onRestart: () => void;
  onGarage: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  status,
  telemetry,
  track,
  onResume,
  onRespawn,
  onRestart,
  onGarage,
}) => {
  if (status === 'running') return null;

  const isFinished = status === 'finished';
  const isCrashed = status === 'crashed';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="w-[min(460px,94vw)] rounded-2xl border border-slate-700 bg-slate-950 p-6 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 ring-1 ring-slate-700">
          {isFinished ? (
            <Trophy className="h-8 w-8 text-amber-400" />
          ) : isCrashed ? (
            <AlertTriangle className="h-8 w-8 text-rose-400" />
          ) : (
            <Play className="h-7 w-7 text-orange-400" />
          )}
        </div>

        <h2 className="mt-3 text-2xl font-black tracking-tight text-white uppercase">
          {isFinished ? 'Course Complete!' : isCrashed ? 'Wipeout!' : 'Race Paused'}
        </h2>
        <p className="mt-1 text-xs font-semibold tracking-wide text-slate-400 uppercase">
          {isCrashed
            ? telemetry.crashReason || 'Hard impact on the track'
            : `${track.name} • ${telemetry.distanceMeters}m / ${track.lengthMeters}m`}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2.5 rounded-xl border border-slate-800 bg-slate-900/90 p-3.5">
          <div>
            <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Score</div>
            <div className="mt-0.5 font-mono text-base font-black text-white">
              {telemetry.stuntScore.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Stunts</div>
            <div className="mt-0.5 font-mono text-base font-black text-emerald-400">
              {telemetry.stuntsCount}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Time</div>
            <div className="mt-0.5 font-mono text-base font-black text-sky-400">
              {telemetry.elapsedTime.toFixed(1)}s
            </div>
          </div>
        </div>

        {isFinished && (
          <div className="mt-3 flex items-center justify-center gap-5 rounded-xl border border-amber-500/30 bg-amber-500/10 py-2.5">
            <span className="flex items-center gap-1.5 font-mono text-sm font-black text-amber-300">
              <Coins className="h-4 w-4 text-amber-400" />
              +{track.rewardCoins + telemetry.runCoins} Coins
            </span>
            <span className="flex items-center gap-1.5 font-mono text-sm font-black text-cyan-300">
              <Gem className="h-4 w-4 text-cyan-400" />
              +{track.rewardDiamonds} Diamonds
            </span>
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2.5">
          {status === 'paused' && (
            <button
              onClick={onResume}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 py-3 text-sm font-black tracking-wider text-slate-950 uppercase hover:brightness-110"
            >
              <Play className="h-4 w-4 fill-slate-950" />
              Resume Ride
            </button>
          )}

          {isCrashed && (
            <button
              onClick={onRespawn}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 py-3 text-sm font-black tracking-wider text-slate-950 uppercase hover:brightness-110"
            >
              <RotateCcw className="h-4 w-4" />
              Respawn at Checkpoint
            </button>
          )}

          <button
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 py-3 text-xs font-extrabold tracking-wider text-white uppercase hover:border-slate-500 hover:bg-slate-800"
          >
            <RotateCcw className="h-4 w-4" />
            Restart Track
          </button>

          <button
            onClick={onGarage}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-950 py-3 text-xs font-extrabold tracking-wider text-slate-300 uppercase hover:border-slate-600 hover:text-white"
          >
            <Home className="h-4 w-4" />
            Return to Garage
          </button>
        </div>
      </div>
    </div>
  );
};
