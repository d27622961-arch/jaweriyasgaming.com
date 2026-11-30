import React, { useEffect, useRef, useState } from 'react';
import { X, Check, Coins, Shield, Shirt, Footprints, Sparkles, Upload, RotateCcw } from 'lucide-react';
import { HELMETS, JACKETS, OUTFIT_PRESETS, PANTS, SHOES } from '../data/customization';
import { GearItem, PlayerProgress, RiderOutfit } from '../types/game';

export type CustomizeTabKey = 'presets' | 'helmet' | 'jacket' | 'pants' | 'shoes' | 'model';

interface CustomizeModalProps {
  progress: PlayerProgress;
  initialTab?: CustomizeTabKey;
  customModelName: string | null;
  customModelLoading: boolean;
  customModelError: string | null;
  onSelectGear: (gearId: string) => void;
  onApplyPreset: (outfit: RiderOutfit) => void;
  onUploadCustomModel: (files: FileList | File[]) => void;
  onResetCustomModel: () => void;
  onClose: () => void;
}

export const CustomizeModal: React.FC<CustomizeModalProps> = ({
  progress,
  initialTab = 'helmet',
  customModelName,
  customModelLoading,
  customModelError,
  onSelectGear,
  onApplyPreset,
  onUploadCustomModel,
  onResetCustomModel,
  onClose,
}) => {
  const [tab, setTab] = useState<CustomizeTabKey>(initialTab);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const tabs: { key: CustomizeTabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'model', label: '3D Model', icon: Upload },
    { key: 'presets', label: 'Outfits', icon: Sparkles },
    { key: 'helmet', label: 'Hair/Helmet', icon: Shield },
    { key: 'jacket', label: 'Jackets', icon: Shirt },
    { key: 'pants', label: 'Pants', icon: Shirt },
    { key: 'shoes', label: 'Shoes', icon: Footprints },
  ];

  const itemsForTab: GearItem[] =
    tab === 'helmet'
      ? HELMETS
      : tab === 'jacket'
      ? JACKETS
      : tab === 'pants'
      ? PANTS
      : tab === 'shoes'
      ? SHOES
      : [];

  const equippedForSlot = (item: GearItem) => {
    if (item.slot === 'helmet') return progress.outfit.helmetId === item.id;
    if (item.slot === 'jacket') return progress.outfit.jacketId === item.id;
    if (item.slot === 'pants') return progress.outfit.pantsId === item.id;
    return progress.outfit.shoesId === item.id;
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-end">
      <div className="pointer-events-auto mx-auto mb-4 w-[min(920px,95vw)] rounded-2xl border border-slate-700 bg-slate-950/94 p-4 shadow-2xl sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <div className="text-[11px] font-bold tracking-widest text-amber-400 uppercase">
              Rider Gear & Outfits
            </div>
            <h2 className="text-lg font-black tracking-tight text-white uppercase">
              Customize Character
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold tracking-wider uppercase transition ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
            <button
              onClick={onClose}
              className="ml-2 rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:border-slate-500 hover:text-white"
              aria-label="Close Character Customization"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {tab === 'model' ? (
          <div className="mt-3.5 flex flex-col gap-3 sm:flex-row sm:items-stretch">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                if (e.dataTransfer.files?.length) {
                  onUploadCustomModel(e.dataTransfer.files);
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`flex flex-1 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
                dragging
                  ? 'border-amber-400 bg-amber-500/15'
                  : 'border-slate-700 bg-slate-900/75 hover:border-amber-400/70 hover:bg-slate-900'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".obj,.mtl,.glb,.gltf,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    onUploadCustomModel(e.target.files);
                  }
                  e.target.value = '';
                }}
              />
              <Upload className="h-7 w-7 text-amber-400" />
              <div className="mt-2 text-sm font-black tracking-wide text-white uppercase">
                {customModelLoading
                  ? 'Loading 3D Model...'
                  : 'Drop or Upload .OBJ / .GLB / .GLTF Rider Model'}
              </div>
              <p className="mt-1 max-w-md text-xs text-slate-400">
                Select your <span className="text-slate-200 font-semibold">girl-blind.obj</span> (along with optional{' '}
                <span className="text-slate-200 font-semibold">.mtl</span> and texture images) or a{' '}
                <span className="text-slate-200 font-semibold">.glb / .gltf</span> file to test immediately on the bike.
              </p>
              {customModelError && (
                <div className="mt-2 rounded-lg border border-rose-500/50 bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-300">
                  {customModelError}
                </div>
              )}
            </div>

            <div className="flex w-full flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/80 p-4 sm:w-64">
              <div>
                <div className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                  Active 3D Rider
                </div>
                <div className="mt-1 text-sm font-black text-white">
                  {customModelName ?? 'Girl Toon (Built-In)'}
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  {customModelName
                    ? 'External model scaled & seated automatically with lean & crash physics.'
                    : 'Short dark layered hair, red wrapped scarf & dark outfit.'}
                </div>
              </div>

              {customModelName && (
                <button
                  onClick={onResetCustomModel}
                  className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 py-2 text-xs font-black tracking-wider text-white uppercase hover:border-amber-400"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset to Girl Toon
                </button>
              )}
            </div>
          </div>
        ) : tab === 'presets' ? (
          <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {OUTFIT_PRESETS.map((preset) => {
              const isActive =
                progress.outfit.helmetId === preset.outfit.helmetId &&
                progress.outfit.jacketId === preset.outfit.jacketId &&
                progress.outfit.pantsId === preset.outfit.pantsId &&
                progress.outfit.shoesId === preset.outfit.shoesId;
              return (
                <button
                  key={preset.id}
                  onClick={() => onApplyPreset(preset.outfit)}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                    isActive
                      ? 'border-amber-400 bg-slate-800/90'
                      : 'border-slate-800 bg-slate-900/90 hover:border-slate-600'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-xs font-black tracking-wide text-white uppercase">
                      {preset.name}
                    </span>
                    {isActive && <Check className="h-4 w-4 text-amber-400" />}
                  </div>
                  <div className="mt-2 text-[11px] text-slate-400">
                    Full coordinated helmet, jacket, pants & boots set
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {itemsForTab.map((item) => {
              const owned = progress.unlockedGearIds.includes(item.id);
              const equipped = equippedForSlot(item);
              const affordable = progress.coins >= item.priceCoins;

              return (
                <button
                  key={item.id}
                  onClick={() => onSelectGear(item.id)}
                  disabled={!owned && !affordable}
                  className={`flex flex-col justify-between rounded-xl border p-3 text-left transition ${
                    equipped
                      ? 'border-amber-400 bg-slate-800/95 ring-1 ring-amber-400/50'
                      : owned || affordable
                      ? 'border-slate-800 bg-slate-900/90 hover:border-slate-600'
                      : 'cursor-not-allowed border-slate-800/60 bg-slate-900/50 opacity-60'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-4 w-4 rounded-full border border-white/25"
                          style={{ backgroundColor: item.primaryColor }}
                        />
                        <span
                          className="h-4 w-4 rounded-full border border-white/25"
                          style={{ backgroundColor: item.secondaryColor }}
                        />
                      </div>
                      {equipped && <Check className="h-4 w-4 text-amber-400" />}
                    </div>
                    <div className="mt-2 text-xs font-extrabold text-white">{item.name}</div>
                  </div>

                  <div className="mt-2.5 text-[11px] font-bold">
                    {equipped ? (
                      <span className="text-amber-400">EQUIPPED</span>
                    ) : owned ? (
                      <span className="text-emerald-400">EQUIP</span>
                    ) : (
                      <span className="flex items-center gap-1 font-mono text-amber-300">
                        <Coins className="h-3.5 w-3.5" />
                        {item.priceCoins}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
