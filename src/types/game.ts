export enum BikeCategory {
  MOTOCROSS = 'Motocross',
  MOUNTAIN = 'Mountain Stunt',
  SPORTS = 'Sports',
  HEAVY = 'Heavy Cruiser',
  SUPERBIKE = 'Superbike',
  RACING = 'GP Racing',
}

export type EngineSoundType = 'thumper' | 'twin' | 'inline4' | 'v4' | 'gp';
export type SurfaceMaterialType = 'asphalt' | 'wood' | 'bamboo' | 'steel' | 'dirt' | 'bark' | 'wet-wood';
export type CameraMode = 'chase' | 'first-person';

export interface BikeStats {
  speed: number;    // 0 - 100 display & physics scaling
  power: number;    // 0 - 100 acceleration
  rotation: number; // 0 - 100 air stunt agility & lean rate
  brakes: number;   // 0 - 100 stopping power
}

export interface BikeGeometryProfile {
  wheelRadiusFront: number;
  wheelRadiusRear: number;
  tireWidthFront: number;
  tireWidthRear: number;
  wheelbase: number;
  seatHeight: number;
  forkAngle: number;       // radians rake
  forkLength: number;
  tankLength: number;
  tankHeight: number;
  handlebarWidth: number;
  handlebarHeight: number;
  hasFullFairing: boolean;
  hasHighFender: boolean;
  hasWindshield: boolean;
  hasDualExhaust: boolean;
  isKnobbyTire: boolean;
  rimSpokes: number;
  frameStyle: 'trellis' | 'perimeter' | 'cradle' | 'cruiser';
}

export interface BikeSpec {
  id: string;
  name: string;
  brand: string;
  category: BikeCategory;
  description: string;
  priceCoins: number;
  priceDiamonds?: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  frameColor: string;
  forkColor: string;
  rimColor: string;
  soundType: EngineSoundType;
  baseStats: BikeStats;
  geometry: BikeGeometryProfile;
}

export interface BikeUpgradeLevels {
  engine: number;     // 1 - 5
  maxSpeed: number;   // 1 - 5
  brakes: number;     // 1 - 5
  suspension: number; // 1 - 5
  rotation: number;   // 1 - 5
  tires: number;      // 1 - 5
}

export type UpgradeKey = keyof BikeUpgradeLevels;

export interface GearItem {
  id: string;
  name: string;
  slot: 'helmet' | 'jacket' | 'pants' | 'shoes';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  visorColor?: string;
  hasMxPeak?: boolean;
  metalness?: number;
  roughness?: number;
  priceCoins: number;
}

export interface RiderOutfit {
  helmetId: string;
  jacketId: string;
  pantsId: string;
  shoesId: string;
}

export interface OutfitPreset {
  id: string;
  name: string;
  outfit: RiderOutfit;
}

export interface TrackSpec {
  id: string;
  name: string;
  biome: 'canyon' | 'alpine' | 'metro' | 'plank-canyon' | 'plank-sky' | 'jungle-stick' | 'jungle-waterfall';
  subtitle: string;
  lengthMeters: number;
  difficulty: 'Pro' | 'Extreme' | 'Insane';
  isPlankChallenge?: boolean;
  isJungleStick?: boolean;
  unlockCoins: number;
  rewardCoins: number;
  rewardDiamonds: number;
  skyColor: string;
  fogColor: string;
  roadColor: string;
  accentColor: string;
}

export type GameScreen = 'garage' | 'playing';
export type GarageSubPanel = 'none' | 'upgrade' | 'customize' | 'tracks';
export type PlayStatus = 'running' | 'paused' | 'crashed' | 'finished';

export interface TelemetryState {
  speedKmh: number;
  rpmRatio: number;
  gear: number;
  distanceMeters: number;
  trackLengthMeters: number;
  airborne: boolean;
  inLoop: boolean;
  wheelie: boolean;
  surfaceType: SurfaceMaterialType;
  isWetSurface: boolean;
  edgeDanger: number; // 0 (centered) to 1 (on the edge of plank/stick)
  stuntScore: number;
  runCoins: number;
  comboMultiplier: number;
  latestStunt: string | null;
  latestStuntPoints: number;
  stuntsCount: number;
  crashReason: string | null;
  nitroRatio: number;
  elapsedTime: number;
}

export interface PlayerProgress {
  playerName: string;
  level: number;
  xp: number;
  coins: number;
  diamonds: number;
  selectedBikeId: string;
  selectedTrackId: string;
  unlockedBikeIds: string[];
  unlockedTrackIds: string[];
  unlockedGearIds: string[];
  bikeUpgrades: Record<string, BikeUpgradeLevels>;
  outfit: RiderOutfit;
  bestScores: Record<string, number>;
}
