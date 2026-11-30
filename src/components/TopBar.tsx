import React, { useState } from 'react';
import { Volume2, VolumeX, MapPin, Gem, Coins, User, Check } from 'lucide-react';
import { PlayerProgress, TrackSpec } from '../types/game';

interface TopBarProps {
  progress: PlayerProgress;
  selectedTrack: TrackSpec;
  muted: boolean;
  onToggleMute: () => void;
  onOpenTracks: () => void;
  onUpdateName: (name: string) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  progress,
  selectedTrack,
  muted,
  onToggleMute,
  onOpenTracks,
  onUpdateName,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(progress.playerName);

  const commitName = () => {
    onUpdateName(draftName);
    setEditingName(false);
  };

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
      {/* Player Profile Card */}
      <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-2 shadow-lg">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-orange-500 to-amber-600 text-white shadow-inner">
          <User className="h-5 w-5" />
        </div>
        <div className="leading-tight">
          {editingName ? (
            <div className="flex items-center gap-1">
              <input
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && commitName()}
                maxLength={14}
                autoFocus
                className="w-28 rounded bg-slate-800 px-1.5 py-0.5 text-xs font-bold tracking-wider text-white uppercase outline-none ring-1 ring-orange-500"
              />
              <button
                onClick={commitName}
                className="rounded bg-orange-500 p-1 text-white hover:bg-orange-400"
                title="Save Name"
              >
                <Check className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                setDraftName(progress.playerName);
                setEditingName(true);
              }}
              className="text-left text-xs font-extrabold tracking-wider text-white uppercase hover:text-orange-400"
              title="Click to edit rider name"
            >
              {progress.playerName}
            </button>
          )}
          <div className="mt-0.5 flex items-center gap-2 text-[11px] font-semibold text-slate-400">
            <span className="text-amber-400">LVL {progress.level}</span>
            <span className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-800">
              <span
                className="block h-full bg-amber-400"
                style={{ width: `${(progress.xp % 1000) / 10}%` }}
              />
            </span>
          </div>
        </div>
      </div>

      {/* Center Track Pill Selector */}
      <button
        onClick={onOpenTracks}
        className="pointer-events-auto hidden items-center gap-2.5 rounded-xl border border-slate-700/80 bg-slate-950/90 px-4 py-2 text-left shadow-lg transition hover:border-orange-500/70 md:flex"
      >
        <MapPin className="h-4 w-4 text-orange-400" />
        <div>
          <div className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">
            Selected Track • {selectedTrack.difficulty}
          </div>
          <div className="text-xs font-extrabold tracking-wide text-white uppercase">
            {selectedTrack.name} ({selectedTrack.lengthMeters}m)
          </div>
        </div>
        <span className="ml-2 rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-orange-400 uppercase">
          Change
        </span>
      </button>

      {/* Right Currency + Audio Cluster */}
      <div className="pointer-events-auto flex items-center gap-2 sm:gap-2.5">
        <div className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-slate-950/90 px-3 py-2 shadow-lg">
          <Coins className="h-4 w-4 text-amber-400" />
          <span className="font-mono text-sm font-extrabold tabular-nums text-amber-300">
            {progress.coins.toLocaleString()}
          </span>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-slate-950/90 px-3 py-2 shadow-lg">
          <Gem className="h-4 w-4 text-cyan-400" />
          <span className="font-mono text-sm font-extrabold tabular-nums text-cyan-300">
            {progress.diamonds.toLocaleString()}
          </span>
        </div>

        <button
          onClick={onOpenTracks}
          className="flex h-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/90 px-2.5 text-orange-400 shadow-lg hover:border-orange-500 md:hidden"
          title="Select Track"
        >
          <MapPin className="h-4 w-4" />
        </button>

        <button
          onClick={onToggleMute}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/90 text-slate-200 shadow-lg transition hover:border-slate-500 hover:text-white"
          title={muted ? 'Unmute Audio' : 'Mute Audio'}
        >
          {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
        </button>
      </div>
    </header>
  );
};
