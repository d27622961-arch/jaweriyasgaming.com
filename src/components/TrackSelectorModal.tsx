import React from 'react';
import { X, MapPin, Lock, Coins, Gem, Check } from 'lucide-react';
import { PlayerProgress, TrackSpec } from '../types/game';

interface TrackSelectorModalProps {
  tracks: TrackSpec[];
  progress: PlayerProgress;
  onSelectTrack: (trackId: string) => void;
  onUnlockTrack: (trackId: string) => void;
  onClose: () => void;
}

export const TrackSelectorModal: React.FC<TrackSelectorModalProps> = ({
  tracks,
  progress,
  onSelectTrack,
  onUnlockTrack,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="max-h-[88vh] w-[min(860px,95vw)] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-950 p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <div className="text-[11px] font-bold tracking-widest text-orange-400 uppercase">
              Suspended Plank Challenges & Stunt Circuits
            </div>
            <h2 className="text-xl font-black tracking-tight text-white uppercase">
              Select Racing Level
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tracks.map((track) => {
            const unlocked = progress.unlockedTrackIds.includes(track.id);
            const selected = progress.selectedTrackId === track.id;
            const affordable = progress.coins >= track.unlockCoins;

            return (
              <div
                key={track.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                  selected
                    ? 'border-orange-400 bg-slate-900 ring-2 ring-orange-500/30'
                    : 'border-slate-800 bg-slate-900/70'
                }`}
              >
                <div>
                  <div
                    className="h-20 w-full rounded-lg border border-white/10 p-3 flex flex-col justify-between"
                    style={{
                      background: `linear-gradient(135deg, ${track.skyColor}, ${track.roadColor})`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-slate-950/75 px-2 py-0.5 text-[10px] font-extrabold tracking-widest text-white uppercase">
                        {track.difficulty}
                      </span>
                      {track.isJungleStick ? (
                        <span className="rounded bg-lime-400 px-2 py-0.5 text-[9px] font-black tracking-wider text-slate-950 uppercase">
                          Jungle Sticks
                        </span>
                      ) : track.isPlankChallenge ? (
                        <span className="rounded bg-amber-500 px-2 py-0.5 text-[9px] font-black tracking-wider text-slate-950 uppercase">
                          Plank Track
                        </span>
                      ) : null}
                    </div>
                    <span className="font-mono text-xs font-bold text-white drop-shadow">
                      {track.lengthMeters}m Course
                    </span>
                  </div>

                  <h3 className="mt-3 flex items-center gap-1.5 text-base font-black text-white uppercase">
                    <MapPin className="h-4 w-4 text-orange-400" />
                    {track.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">{track.subtitle}</p>

                  <div className="mt-3 flex items-center gap-3 text-[11px] font-bold text-slate-300">
                    <span className="flex items-center gap-1 text-amber-400">
                      <Coins className="h-3.5 w-3.5" />+{track.rewardCoins}
                    </span>
                    <span className="flex items-center gap-1 text-cyan-400">
                      <Gem className="h-3.5 w-3.5" />+{track.rewardDiamonds}
                    </span>
                    <span className="ml-auto text-slate-400">
                      Best: {(progress.bestScores[track.id] ?? 0).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="mt-4">
                  {unlocked ? (
                    <button
                      onClick={() => {
                        onSelectTrack(track.id);
                        onClose();
                      }}
                      className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-black tracking-wider uppercase ${
                        selected
                          ? 'bg-orange-500 text-slate-950'
                          : 'bg-slate-800 text-white hover:bg-slate-700'
                      }`}
                    >
                      {selected ? (
                        <>
                          <Check className="h-4 w-4" />
                          Selected
                        </>
                      ) : (
                        'Select Level'
                      )}
                    </button>
                  ) : (
                    <button
                      onClick={() => onUnlockTrack(track.id)}
                      disabled={!affordable}
                      className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-black tracking-wider uppercase ${
                        affordable
                          ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                          : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Unlock {track.unlockCoins}c
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
