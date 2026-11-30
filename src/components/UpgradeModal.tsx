import React from 'react';
import { X, Coins, ArrowUpCircle, Zap, Gauge, Disc, Activity, RotateCw, CircleDot } from 'lucide-react';
import { getEffectiveBikeStats, getUpgradeCost } from '../data/bikes';
import { BikeSpec, BikeUpgradeLevels, UpgradeKey } from '../types/game';

interface UpgradeModalProps {
  bike: BikeSpec;
  upgrades: BikeUpgradeLevels;
  coins: number;
  onUpgrade: (stat: UpgradeKey) => void;
  onClose: () => void;
}

const UPGRADE_ITEMS: { key: UpgradeKey; label: string; desc: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'engine', label: 'Engine Power', desc: 'Boosts acceleration & launch torque', icon: Zap },
  { key: 'maxSpeed', label: 'Maximum Speed', desc: 'Raises top km/h for loops & jumps', icon: Gauge },
  { key: 'brakes', label: 'Brakes', desc: 'Sharpens stopping power & control', icon: Disc },
  { key: 'suspension', label: 'Suspension', desc: 'Absorbs heavy ramp landings safely', icon: Activity },
  { key: 'rotation', label: 'Rotation', desc: 'Faster flips & 360° aerial spins', icon: RotateCw },
  { key: 'tires', label: 'Tires', desc: 'High-grip compound for turns & loops', icon: CircleDot },
];

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  bike,
  upgrades,
  coins,
  onUpgrade,
  onClose,
}) => {
  const stats = getEffectiveBikeStats(bike, upgrades);

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-end">
      <div className="pointer-events-auto mx-auto mb-4 w-[min(940px,95vw)] rounded-2xl border border-slate-700 bg-slate-950/94 p-4 shadow-2xl sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <div className="text-[11px] font-bold tracking-widest text-sky-400 uppercase">
              Performance Workshop
            </div>
            <h2 className="text-lg font-black tracking-tight text-white uppercase">
              Upgrade {bike.name}
            </h2>
          </div>

          <div className="flex items-center gap-4 text-xs font-bold">
            <span className="text-slate-400">
              SPD <strong className="font-mono text-sky-400">{stats.speed}</strong>
            </span>
            <span className="text-slate-400">
              PWR <strong className="font-mono text-orange-400">{stats.power}</strong>
            </span>
            <span className="text-slate-400">
              ROT <strong className="font-mono text-emerald-400">{stats.rotation}</strong>
            </span>
            <span className="text-slate-400">
              BRK <strong className="font-mono text-rose-400">{stats.brakes}</strong>
            </span>
            <button
              onClick={onClose}
              className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:border-slate-500 hover:text-white"
              aria-label="Close Upgrade Panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {UPGRADE_ITEMS.map((item) => {
            const Icon = item.icon;
            const lvl = upgrades[item.key];
            const isMax = lvl >= 5;
            const cost = getUpgradeCost(lvl);
            const affordable = coins >= cost;

            return (
              <div
                key={item.key}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/90 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-sky-400">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-extrabold tracking-wide text-white uppercase">
                        {item.label}
                      </div>
                      <div className="text-[10px] text-slate-400">{item.desc}</div>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-slate-300">
                    LV {lvl}/5
                  </span>
                </div>

                {/* Level pips */}
                <div className="mt-2.5 flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <div
                      key={n}
                      className={`h-1.5 flex-1 rounded-full ${
                        n <= lvl ? 'bg-sky-400' : 'bg-slate-800'
                      }`}
                    />
                  ))}
                </div>

                <button
                  onClick={() => onUpgrade(item.key)}
                  disabled={isMax || !affordable}
                  className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold tracking-wider uppercase transition ${
                    isMax
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : affordable
                      ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                      : 'cursor-not-allowed bg-slate-800 text-slate-500'
                  }`}
                >
                  {isMax ? (
                    'MAXED'
                  ) : (
                    <>
                      <ArrowUpCircle className="h-3.5 w-3.5" />
                      <span>Upgrade</span>
                      <span className="ml-1 flex items-center gap-1 font-mono">
                        <Coins className="h-3.5 w-3.5" />
                        {cost}
                      </span>
                    </>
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
