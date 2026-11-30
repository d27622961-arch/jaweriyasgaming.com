import React, { useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Wrench,
  UserCog,
  Lock,
  Coins,
  Gem,
  Gauge,
  Zap,
  RotateCw,
  Disc,
  Upload,
} from 'lucide-react';
import { getEffectiveBikeStats } from '../data/bikes';
import { BikeSpec, BikeUpgradeLevels, PlayerProgress, TrackSpec } from '../types/game';
import { BikeThumbnail } from './BikeThumbnail';

interface ShowroomOverlayProps {
  bikes: BikeSpec[];
  selectedBike: BikeSpec;
  upgrades: BikeUpgradeLevels;
  progress: PlayerProgress;
  selectedTrack: TrackSpec;
  onSelectBike: (bikeId: string) => void;
  onUnlockBike: (bikeId: string) => void;
  onPlay: () => void;
  onOpenUpgrade: () => void;
  onOpenCustomize: () => void;
  onOpenModelUpload: () => void;
}

export const ShowroomOverlay: React.FC<ShowroomOverlayProps> = ({
  bikes,
  selectedBike,
  upgrades,
  progress,
  selectedTrack,
  onSelectBike,
  onUnlockBike,
  onPlay,
  onOpenUpgrade,
  onOpenCustomize,
  onOpenModelUpload,
}) => {
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const currentIdx = bikes.findIndex((b) => b.id === selectedBike.id);
  const isUnlocked = progress.unlockedBikeIds.includes(selectedBike.id);
  const stats = getEffectiveBikeStats(selectedBike, upgrades);
  const needDiamonds = selectedBike.priceDiamonds ?? 0;
  const canAfford = progress.coins >= selectedBike.priceCoins && progress.diamonds >= needDiamonds;

  const stepBike = (dir: -1 | 1) => {
    const nextIdx = (currentIdx + dir + bikes.length) % bikes.length;
    onSelectBike(bikes[nextIdx].id);
    const el = carouselRef.current?.children[nextIdx] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  };

  const statRows = [
    { label: 'SPEED', value: stats.speed, icon: Gauge, barClass: 'bg-sky-400' },
    { label: 'POWER', value: stats.power, icon: Zap, barClass: 'bg-orange-400' },
    { label: 'ROTATION', value: stats.rotation, icon: RotateCw, barClass: 'bg-emerald-400' },
    { label: 'BRAKES', value: stats.brakes, icon: Disc, barClass: 'bg-rose-400' },
  ];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Upper-Left Compact Bike Title + Stats Panel (Leaves 3D Center Unobstructed) */}
      <div className="mt-16 flex items-start justify-between px-4 sm:px-6">
        <div className="pointer-events-auto w-64 rounded-2xl border border-slate-700/80 bg-slate-950/88 p-3.5 shadow-2xl sm:w-72">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded bg-orange-500/20 px-2 py-0.5 text-[10px] font-extrabold tracking-widest text-orange-400 uppercase">
              {selectedBike.category}
            </span>
            <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              {selectedBike.brand}
            </span>
          </div>

          <h1 className="mt-1.5 text-lg font-black tracking-tight text-white uppercase sm:text-xl">
            {selectedBike.name}
          </h1>
          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-400">
            {selectedBike.description}
          </p>

          <div className="mt-3 space-y-2">
            {statRows.map((row) => {
              const Icon = row.icon;
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold tracking-wider">
                    <span className="flex items-center gap-1.5 text-slate-300">
                      <Icon className="h-3.5 w-3.5 text-slate-400" />
                      {row.label}
                    </span>
                    <span className="font-mono tabular-nums text-white">{row.value}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${row.barClass}`}
                      style={{ width: `${row.value}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Top Quick Track Info on Desktop */}
        <div className="hidden rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 text-right sm:block">
          <div className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">
            Track Best Score
          </div>
          <div className="font-mono text-lg font-black tabular-nums text-amber-400">
            {(progress.bestScores[selectedTrack.id] ?? 0).toLocaleString()}
          </div>
          <div className="text-[10px] font-semibold text-slate-400">Drag 3D view to inspect</div>
        </div>
      </div>

      {/* Left / Right Motorcycle Switcher Arrows */}
      <div className="flex items-center justify-between px-3 sm:px-6">
        <button
          onClick={() => stepBike(-1)}
          className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border border-slate-600/80 bg-slate-950/85 text-white shadow-xl transition hover:scale-105 hover:border-orange-400 hover:text-orange-400 active:scale-95"
          aria-label="Previous Motorcycle"
        >
          <ChevronLeft className="h-7 w-7" />
        </button>

        <button
          onClick={() => stepBike(1)}
          className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border border-slate-600/80 bg-slate-950/85 text-white shadow-xl transition hover:scale-105 hover:border-orange-400 hover:text-orange-400 active:scale-95"
          aria-label="Next Motorcycle"
        >
          <ChevronRight className="h-7 w-7" />
        </button>
      </div>

      {/* Bottom Action Row + Horizontal Bike Selection Carousel */}
      <div className="pointer-events-auto flex flex-col gap-2.5 bg-gradient-to-t from-slate-950 via-slate-950/92 to-transparent px-4 pb-4 pt-3 sm:px-6">
        {/* Action Buttons Row */}
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <button
              onClick={onOpenUpgrade}
              disabled={!isUnlocked}
              className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-extrabold tracking-wider uppercase shadow-lg transition sm:text-sm ${
                isUnlocked
                  ? 'border-sky-500/50 bg-slate-900 text-sky-300 hover:border-sky-400 hover:bg-slate-800'
                  : 'cursor-not-allowed border-slate-800 bg-slate-900/60 text-slate-600'
              }`}
            >
              <Wrench className="h-4 w-4" />
              Bike Upgrade
            </button>

            <button
              onClick={onOpenCustomize}
              className="flex items-center gap-2 rounded-xl border border-amber-500/50 bg-slate-900 px-4 py-3 text-xs font-extrabold tracking-wider text-amber-300 uppercase shadow-lg transition hover:border-amber-400 hover:bg-slate-800 sm:text-sm"
            >
              <UserCog className="h-4 w-4" />
              Customize Character
            </button>

            <button
              onClick={onOpenModelUpload}
              className="flex items-center gap-2 rounded-xl border border-rose-500/50 bg-slate-900 px-3.5 py-3 text-xs font-extrabold tracking-wider text-rose-300 uppercase shadow-lg transition hover:border-rose-400 hover:bg-slate-800 sm:text-sm"
            >
              <Upload className="h-4 w-4" />
              3D Model
            </button>
          </div>

          {isUnlocked ? (
            <button
              onClick={onPlay}
              className="flex min-w-[180px] items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 px-8 py-3.5 text-base font-black tracking-widest text-slate-950 uppercase shadow-xl shadow-orange-500/25 transition hover:brightness-110 active:scale-[0.98] sm:min-w-[230px] sm:text-lg"
            >
              <Play className="h-5 w-5 fill-slate-950" />
              PLAY
            </button>
          ) : (
            <button
              onClick={() => onUnlockBike(selectedBike.id)}
              disabled={!canAfford}
              className={`flex min-w-[210px] items-center justify-center gap-2.5 rounded-xl px-6 py-3.5 text-sm font-black tracking-wider uppercase shadow-xl transition sm:text-base ${
                canAfford
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 hover:brightness-110'
                  : 'cursor-not-allowed border border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              <Lock className="h-4 w-4" />
              <span>Unlock</span>
              <span className="flex items-center gap-1 font-mono text-sm">
                <Coins className="h-4 w-4" />
                {selectedBike.priceCoins.toLocaleString()}
              </span>
              {needDiamonds > 0 && (
                <span className="flex items-center gap-1 font-mono text-sm">
                  <Gem className="h-4 w-4" />
                  {needDiamonds}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Horizontal Bike Selection Carousel */}
        <div
          ref={carouselRef}
          className="mx-auto flex w-full max-w-6xl gap-2.5 overflow-x-auto pb-1 pt-1 scrollbar-thin"
        >
          {bikes.map((bike) => {
            const active = bike.id === selectedBike.id;
            const unlocked = progress.unlockedBikeIds.includes(bike.id);
            return (
              <button
                key={bike.id}
                onClick={() => onSelectBike(bike.id)}
                className={`group relative flex shrink-0 flex-col items-center rounded-xl border px-2.5 py-2 text-left transition ${
                  active
                    ? 'border-orange-400 bg-slate-800/95 ring-2 ring-orange-500/40'
                    : 'border-slate-800 bg-slate-900/90 hover:border-slate-600'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2 text-[9px] font-bold tracking-wider uppercase">
                  <span className="text-slate-400">{bike.category}</span>
                  {!unlocked && <Lock className="h-3 w-3 text-amber-400" />}
                </div>

                <BikeThumbnail bike={bike} />

                <div className="mt-0.5 max-w-[106px] truncate text-[11px] font-extrabold text-white">
                  {bike.name}
                </div>

                <div className="mt-0.5 text-[10px] font-bold">
                  {unlocked ? (
                    <span className={active ? 'text-orange-400' : 'text-emerald-400'}>OWNED</span>
                  ) : (
                    <span className="flex items-center gap-1 font-mono text-amber-300">
                      {bike.priceCoins.toLocaleString()}c
                      {bike.priceDiamonds ? ` · ${bike.priceDiamonds}d` : ''}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
