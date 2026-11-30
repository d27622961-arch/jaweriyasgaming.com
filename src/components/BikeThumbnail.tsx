import React from 'react';
import { BikeCategory, BikeSpec } from '../types/game';

interface BikeThumbnailProps {
  bike: BikeSpec;
}

export const BikeThumbnail: React.FC<BikeThumbnailProps> = ({ bike }) => {
  const isSport = bike.category === BikeCategory.SPORTS || bike.category === BikeCategory.SUPERBIKE || bike.category === BikeCategory.RACING;
  const isHeavy = bike.category === BikeCategory.HEAVY;

  return (
    <svg viewBox="0 0 120 64" className="h-12 w-24 drop-shadow-md" aria-hidden="true">
      {/* Ground shadow */}
      <ellipse cx="60" cy="56" rx="44" ry="4" fill="rgba(0,0,0,0.45)" />

      {/* Rear Wheel */}
      <circle cx="28" cy="42" r={isHeavy ? 14 : 13} fill="#14161b" stroke="#2d323c" strokeWidth="2" />
      <circle cx="28" cy="42" r="8" fill="none" stroke={bike.rimColor} strokeWidth="2.5" />
      <circle cx="28" cy="42" r="2.5" fill="#94a3b8" />

      {/* Front Wheel */}
      <circle cx={isHeavy ? 96 : 92} cy="42" r={isSport ? 12.5 : 13.5} fill="#14161b" stroke="#2d323c" strokeWidth="2" />
      <circle cx={isHeavy ? 96 : 92} cy="42" r="8" fill="none" stroke={bike.rimColor} strokeWidth="2.5" />
      <circle cx={isHeavy ? 96 : 92} cy="42" r="2.5" fill="#94a3b8" />

      {/* Swingarm & Engine */}
      <path d="M28 42 L54 38 L66 32 L52 44 Z" fill={bike.frameColor} />
      <rect x="48" y="30" width="18" height="13" rx="3" fill="#2c323d" />

      {/* Exhaust */}
      <path
        d={isHeavy ? 'M48 40 L20 43 L16 40 L48 37 Z' : 'M48 40 L22 31 L20 27 L52 37 Z'}
        fill={isHeavy ? '#cbd5e1' : '#475569'}
      />

      {/* Front Fork */}
      <line
        x1={isHeavy ? 96 : 92}
        y1="42"
        x2={isHeavy ? 78 : 76}
        y2="14"
        stroke={bike.forkColor}
        strokeWidth="3.5"
        strokeLinecap="round"
      />

      {/* Bodywork / Fairing / Tank */}
      {isSport ? (
        <path
          d="M22 26 L44 25 L62 19 L84 22 L88 33 L64 38 L46 31 L26 28 Z"
          fill={bike.primaryColor}
          stroke={bike.secondaryColor}
          strokeWidth="1"
        />
      ) : isHeavy ? (
        <path
          d="M24 31 L48 30 L64 20 L78 23 L76 31 L48 34 L24 34 Z"
          fill={bike.primaryColor}
        />
      ) : (
        <path
          d="M18 22 L42 23 L60 18 L82 20 L74 28 L52 29 L24 26 Z"
          fill={bike.primaryColor}
        />
      )}

      {/* Seat */}
      <path d="M30 25 Q43 27 52 24 L48 21 L32 22 Z" fill="#18181b" />

      {/* Accent Stripe */}
      <path d="M54 22 L72 22 L68 27 L52 26 Z" fill={bike.accentColor} />

      {/* High MX Fender or Sport Windshield */}
      {isSport ? (
        <path d="M74 17 L83 13 L85 20 Z" fill="#38bdf8" opacity="0.6" />
      ) : !isHeavy ? (
        <path d="M77 24 Q90 22 98 25" fill="none" stroke={bike.primaryColor} strokeWidth="3" strokeLinecap="round" />
      ) : null}
    </svg>
  );
};
