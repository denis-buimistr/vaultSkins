'use client';

import {
  Anchor,
  Biohazard,
  Box,
  Candy,
  Citrus,
  Clover,
  Cog,
  Coins,
  Cpu,
  Crosshair,
  Crown,
  Feather,
  Flame,
  Flower2,
  Gamepad2,
  Gauge,
  Gem,
  Ghost,
  Hand,
  Leaf,
  Lock,
  Moon,
  Mountain,
  Music,
  Orbit,
  Package,
  Pyramid,
  Rocket,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  SprayCan,
  Star,
  Sun,
  Swords,
  Target,
  Trees,
  VenetianMask,
  Waves,
  Wind,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useId } from 'react';
import type { CaseTheme } from '@/lib/theme';

const EMBLEMS: Record<string, LucideIcon> = {
  anchor: Anchor, biohazard: Biohazard, box: Box, candy: Candy, citrus: Citrus, clover: Clover, cog: Cog, coins: Coins, cpu: Cpu,
  crosshair: Crosshair, crown: Crown, feather: Feather, flame: Flame, flower: Flower2, gamepad: Gamepad2, gauge: Gauge, gem: Gem,
  ghost: Ghost, hand: Hand, leaf: Leaf, lock: Lock, moon: Moon, mountain: Mountain, music: Music, orbit: Orbit, package: Package,
  pyramid: Pyramid, rocket: Rocket, shield: Shield, skull: Skull, snowflake: Snowflake, sparkles: Sparkles, spray: SprayCan, star: Star,
  sun: Sun, swords: Swords, target: Target, trees: Trees, mask: VenetianMask, waves: Waves, wind: Wind, wrench: Wrench, zap: Zap,
};

function Pattern({ id, kind, color }: { id: string; kind: string; color: string }) {
  const stroke = { stroke: color, strokeOpacity: 0.35, fill: 'none', strokeWidth: 2 };
  switch (kind) {
    case 'stripes':
      return (
        <pattern id={id} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="6" height="14" fill={color} fillOpacity="0.18" />
        </pattern>
      );
    case 'dots':
      return (
        <pattern id={id} width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="6" r="1.8" fill={color} fillOpacity="0.4" />
        </pattern>
      );
    case 'chevrons':
      return (
        <pattern id={id} width="20" height="14" patternUnits="userSpaceOnUse">
          <path d="M0 10 L10 3 L20 10" {...stroke} />
        </pattern>
      );
    case 'grid':
      return (
        <pattern id={id} width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M12 0 H0 V12" {...stroke} strokeWidth={1} />
        </pattern>
      );
    case 'hex':
      return (
        <pattern id={id} width="18" height="31" patternUnits="userSpaceOnUse" patternTransform="scale(0.7)">
          <path d="M9 0 L18 5 V15 L9 20 L0 15 V5 Z M9 20 V31" {...stroke} strokeWidth={1.5} />
        </pattern>
      );
    case 'waves':
      return (
        <pattern id={id} width="24" height="10" patternUnits="userSpaceOnUse">
          <path d="M0 5 Q6 0 12 5 T24 5" {...stroke} />
        </pattern>
      );
    case 'stars':
      return (
        <pattern id={id} width="22" height="22" patternUnits="userSpaceOnUse">
          <path d="M6 4 l1 2.5 2.5 1 -2.5 1 -1 2.5 -1 -2.5 -2.5 -1 2.5 -1z" fill={color} fillOpacity="0.45" />
          <circle cx="17" cy="16" r="1" fill={color} fillOpacity="0.5" />
        </pattern>
      );
    default:
      return (
        <pattern id={id} width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="8" cy="8" r="2" fill={color} fillOpacity="0.3" />
        </pattern>
      );
  }
}

/**
 * Procedural "vault crate" cover: themed colours, pattern and emblem, with the case's top skin
 * peeking out of the lid. Pure SVG — no image assets to produce per case.
 */
export function CaseArt({ theme, itemImage, className }: { theme: CaseTheme; itemImage?: string; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const Icon = EMBLEMS[theme.emblem] ?? Box;
  const { primary: p, secondary: s } = theme;
  return (
    <svg viewBox="0 0 220 180" className={className} role="img" aria-hidden>
      <defs>
        <linearGradient id={`f${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p} />
          <stop offset="1" stopColor={s} />
        </linearGradient>
        <linearGradient id={`l${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.4" stopColor={p} />
          <stop offset="1" stopColor={s} />
        </linearGradient>
        <linearGradient id={`m${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f8fafc" />
          <stop offset="1" stopColor="#64748b" />
        </linearGradient>
        <radialGradient id={`g${uid}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={p} stopOpacity="0.9" />
          <stop offset="1" stopColor={p} stopOpacity="0" />
        </radialGradient>
        <Pattern id={`p${uid}`} kind={theme.pattern} color="#ffffff" />
        <clipPath id={`c${uid}`}>
          <rect x="38" y="86" width="144" height="70" rx="10" />
        </clipPath>
      </defs>

      {/* floor shadow + glow */}
      <ellipse cx="110" cy="166" rx="78" ry="9" fill="#000" opacity="0.45" />
      <circle cx="110" cy="62" r="62" fill={`url(#g${uid})`} opacity="0.45" />

      {/* open lid (back) */}
      <path d="M44 66 L60 30 L160 30 L176 66 Z" fill={s} stroke="#000" strokeOpacity="0.25" />
      <path d="M52 62 L64 36 L156 36 L168 62 Z" fill="#000" opacity="0.35" />

      {/* loot peeking out */}
      {itemImage && (
        // eslint-disable-next-line jsx-a11y/alt-text
        <image href={itemImage} x="52" y="22" width="116" height="68" preserveAspectRatio="xMidYMid meet" style={{ filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.6))' }} />
      )}

      {/* body */}
      <rect x="38" y="86" width="144" height="70" rx="10" fill={`url(#f${uid})`} />
      <rect x="38" y="86" width="144" height="70" rx="10" fill={`url(#p${uid})`} clipPath={`url(#c${uid})`} />
      <rect x="38" y="86" width="144" height="70" rx="10" fill="none" stroke="#000" strokeOpacity="0.3" strokeWidth="2" />
      {/* side shade */}
      <rect x="160" y="86" width="22" height="70" rx="10" fill="#000" opacity="0.18" clipPath={`url(#c${uid})`} />

      {/* lid front band */}
      <rect x="32" y="66" width="156" height="26" rx="8" fill={`url(#l${uid})`} stroke="#000" strokeOpacity="0.3" strokeWidth="2" />
      <rect x="36" y="69" width="148" height="4" rx="2" fill="#fff" opacity="0.35" />

      {/* metal corners */}
      {[
        [32, 66],
        [172, 66],
      ].map(([x, y]) => (
        <rect key={`t${x}`} x={x} y={y} width="16" height="26" rx="5" fill={`url(#m${uid})`} opacity="0.9" />
      ))}
      {[
        [38, 140],
        [166, 140],
      ].map(([x, y]) => (
        <rect key={`b${x}`} x={x} y={y} width="16" height="16" rx="5" fill={`url(#m${uid})`} opacity="0.9" />
      ))}
      {[46, 174].map((x) => (
        <g key={x}>
          <circle cx={x} cy="100" r="2.4" fill="#e2e8f0" />
          <circle cx={x} cy="128" r="2.4" fill="#e2e8f0" />
        </g>
      ))}

      {/* latch */}
      <rect x="99" y="82" width="22" height="16" rx="4" fill={`url(#m${uid})`} stroke="#000" strokeOpacity="0.3" />
      <rect x="107" y="88" width="6" height="6" rx="1.5" fill="#1e293b" />

      {/* emblem plate */}
      <circle cx="110" cy="124" r="22" fill={s} stroke={p} strokeWidth="3" />
      <circle cx="110" cy="124" r="22" fill="none" stroke="#fff" strokeOpacity="0.25" strokeWidth="1" />
      <Icon x={96} y={110} width={28} height={28} color="#ffffff" strokeWidth={2.2} />
    </svg>
  );
}
