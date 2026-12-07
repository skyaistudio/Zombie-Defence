import React from 'react';
import { GemEffectKey, RarityTier, SkillFamily, SynergyId, WallModuleId } from './types';

export const Gen2SkillIcon: React.FC<{
  family?: SkillFamily;
  wallModule?: WallModuleId;
  className?: string;
}> = ({ family, wallModule, className = 'w-11 h-11' }) => {
  if (wallModule) {
    switch (wallModule) {
      case 'SHOCK_FENCE':
        return (
          <svg viewBox="0 0 48 48" className={className} fill="none">
            <rect x="6" y="10" width="6" height="30" rx="2" fill="#475569" stroke="#0F172A" strokeWidth="2.5" />
            <rect x="36" y="10" width="6" height="30" rx="2" fill="#475569" stroke="#0F172A" strokeWidth="2.5" />
            <path d="M12 18L20 14L28 21L36 16" stroke="#60A5FA" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M12 30L21 26L27 33L36 28" stroke="#BAE6FD" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="24" cy="23" r="4" fill="#E0F2FE" />
          </svg>
        );
      case 'SENTRY_TURRET':
        return (
          <svg viewBox="0 0 48 48" className={className} fill="none">
            <rect x="11" y="29" width="26" height="12" rx="4" fill="#475569" stroke="#0F172A" strokeWidth="2.5" />
            <circle cx="24" cy="24" r="10" fill="#D97706" stroke="#0F172A" strokeWidth="2.5" />
            <rect x="18" y="6" width="4.5" height="15" rx="2" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
            <rect x="25.5" y="6" width="4.5" height="15" rx="2" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
            <circle cx="24" cy="24" r="4" fill="#FEF08A" />
          </svg>
        );
      case 'WALL_FLAME':
        return (
          <svg viewBox="0 0 48 48" className={className} fill="none">
            <path d="M24 6C30 14 36 19 36 28C36 35 30.6 40 24 40C17.4 40 12 35 12 28C12 21 17 16 20 12C20 16 22 18 24 18C26 14 25 9 24 6Z" fill="#F97316" stroke="#431407" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M24 20C27 24 30 27 30 31C30 34.5 27.3 37 24 37C20.7 37 18 34.5 18 31C18 27 21 24 24 20Z" fill="#FEF08A" />
          </svg>
        );
      case 'REPAIR_DRONE':
        return (
          <svg viewBox="0 0 48 48" className={className} fill="none">
            <rect x="10" y="15" width="28" height="18" rx="9" fill="#15803D" stroke="#052E16" strokeWidth="2.5" />
            <rect x="17" y="19" width="14" height="10" rx="4" fill="#4ADE80" />
            <path d="M24 21V27M21 24H27" stroke="#052E16" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M6 12H16M32 12H42" stroke="#86EFAC" strokeWidth="3" strokeLinecap="round" />
          </svg>
        );
    }
  }

  switch (family) {
    case 'RIFLE':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M8 29L18 19H36L41 23L34 27H25L21 35H14L17 27H8V29Z" fill="#F59E0B" stroke="#1E293B" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M37 18L43 13M39 24L45 24" stroke="#FEF08A" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'CRYO':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="24" cy="24" r="18" fill="#0369A1" stroke="#0F172A" strokeWidth="2.5" />
          <path d="M24 9V39M9 24H39M13.5 13.5L34.5 34.5M34.5 13.5L13.5 34.5" stroke="#BAE6FD" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="24" cy="24" r="5" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2" />
        </svg>
      );
    case 'THERMO':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="24" cy="24" r="17" fill="#DC2626" stroke="#1F120A" strokeWidth="2.5" />
          <circle cx="24" cy="24" r="11" fill="#F97316" />
          <circle cx="24" cy="24" r="5.5" fill="#FEF08A" />
          <path d="M24 4V11M24 37V44M4 24H11M37 24H44" stroke="#FDE047" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'ELECTRO':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="24" cy="24" r="18" fill="#312E81" stroke="#0F172A" strokeWidth="2.5" />
          <path d="M27 7L13 26H23L20 41L35 21H25L27 7Z" fill="#A5B4FC" stroke="#FFFFFF" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'JEEP':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="13" y="9" width="22" height="31" rx="5" fill="#4D7C0F" stroke="#14230A" strokeWidth="2.5" />
          <rect x="16" y="16" width="16" height="10" rx="2" fill="#93C5FD" stroke="#14230A" strokeWidth="2" />
          <rect x="9" y="13" width="4" height="9" rx="1.5" fill="#1E293B" />
          <rect x="35" y="13" width="4" height="9" rx="1.5" fill="#1E293B" />
          <rect x="9" y="28" width="4" height="9" rx="1.5" fill="#1E293B" />
          <rect x="35" y="28" width="4" height="9" rx="1.5" fill="#1E293B" />
          <circle cx="18" cy="11" r="2.2" fill="#FEF08A" />
          <circle cx="30" cy="11" r="2.2" fill="#FEF08A" />
        </svg>
      );
    case 'LASER':
    default:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="24" cy="24" r="18" fill="#0E7490" stroke="#082F49" strokeWidth="2.5" />
          <path d="M12 36L36 12" stroke="#67E8F9" strokeWidth="8" strokeLinecap="round" />
          <path d="M12 36L36 12" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
          <circle cx="34" cy="14" r="4.5" fill="#FFFFFF" />
        </svg>
      );
  }
};

export const SynergyBadgeIcon: React.FC<{ id: SynergyId; className?: string }> = ({
  id,
  className = 'w-6 h-6',
}) => {
  const fill =
    id === 'SHATTER_NOVA' ? '#38BDF8' : id === 'SUPERCONDUCT_CHAIN' ? '#A78BFA' : '#F97316';
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none">
      <polygon
        points="16,2 28,9 28,23 16,30 4,23 4,9"
        fill={fill}
        fillOpacity="0.28"
        stroke={fill}
        strokeWidth="2.2"
      />
      <path d="M16 7L21 16L16 25L11 16L16 7Z" fill="#FFFBEB" />
    </svg>
  );
};

export const ElementSymbolIcon: React.FC<{
  element: 'PHYSICAL' | 'ICE' | 'FIRE' | 'ELECTRIC' | 'LASER';
  className?: string;
}> = ({ element, className = 'w-4 h-4' }) => {
  switch (element) {
    case 'FIRE':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path
            d="M12 3C15.5 7 18.5 10 18.5 14.2C18.5 18 15.6 21 12 21C8.4 21 5.5 18 5.5 14.2C5.5 10.6 8 8.2 9.8 6.2C9.8 8.2 10.9 9.3 12 9.3C13.1 7.2 12.6 4.7 12 3Z"
            fill="#F97316"
            stroke="#FED7AA"
            strokeWidth="1.4"
          />
        </svg>
      );
    case 'ICE':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path
            d="M12 3V21M3 12H21M5.8 5.8L18.2 18.2M18.2 5.8L5.8 18.2"
            stroke="#38BDF8"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="12" cy="12" r="2.6" fill="#E0F2FE" />
        </svg>
      );
    case 'ELECTRIC':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path
            d="M13.8 2.5L5.8 13.2H11.6L10.2 21.5L18.4 10.5H12.5L13.8 2.5Z"
            fill="#818CF8"
            stroke="#E0E7FF"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'LASER':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M4 20L20 4" stroke="#22D3EE" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M4 20L20 4" stroke="#ECFEFF" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="18.5" cy="5.5" r="2.5" fill="#FFFFFF" />
        </svg>
      );
    case 'PHYSICAL':
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <circle cx="12" cy="12" r="7.5" stroke="#FBBF24" strokeWidth="2" />
          <path d="M12 2.5V6.5M12 17.5V21.5M2.5 12H6.5M17.5 12H21.5" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2.2" fill="#FBBF24" />
        </svg>
      );
  }
};

export const TacticalGemIcon: React.FC<{
  effectKey: GemEffectKey;
  rarity: RarityTier;
  color: string;
  className?: string;
}> = ({ effectKey, rarity, color, className = 'w-10 h-10' }) => {
  const rimColor =
    rarity === 'LEGENDARY' ? '#FBBF24' : rarity === 'EPIC' ? '#C084FC' : '#38BDF8';
  const facetDark =
    rarity === 'LEGENDARY' ? '#451A03' : rarity === 'EPIC' ? '#2E1065' : '#0C4A6E';

  return (
    <svg viewBox="0 0 48 48" className={className} fill="none">
      {/* Faceted hexagonal jewel base */}
      <polygon
        points="24,3 42,13.5 42,34.5 24,45 6,34.5 6,13.5"
        fill={facetDark}
        stroke={rimColor}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <polygon
        points="24,7 38,15.5 38,32.5 24,41 10,32.5 10,15.5"
        fill={color}
        fillOpacity="0.32"
      />
      {/* Top specular facet highlight */}
      <polygon
        points="24,7 38,15.5 24,20 10,15.5"
        fill="#FFFFFF"
        fillOpacity="0.18"
      />

      {/* Distinct pure-symbol emblem inside the jewel */}
      {effectKey === 'START_CRYO' && (
        <g>
          <path
            d="M24 13V35M13 24H35M16.5 16.5L31.5 31.5M31.5 16.5L16.5 31.5"
            stroke="#E0F2FE"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="24" cy="24" r="3.5" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="1.5" />
          {/* Starter star pip */}
          <path d="M35 10L36.3 12.7L39 14L36.3 15.3L35 18L33.7 15.3L31 14L33.7 12.7Z" fill="#FEF08A" />
        </g>
      )}

      {effectKey === 'CRIT_BOOST' && (
        <g>
          <circle cx="24" cy="24" r="9.5" stroke="#FDE68A" strokeWidth="2.4" />
          <path
            d="M24 11V17M24 31V37M11 24H17M31 24H37"
            stroke="#FEF08A"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="24" cy="24" r="3.2" fill="#F59E0B" stroke="#FFFBEB" strokeWidth="1.4" />
        </g>
      )}

      {effectKey === 'ELECTRO_SHIELD_BREAK' && (
        <g>
          <path
            d="M24 12L34 16V24C34 30.2 29.5 34.4 24 36.5C18.5 34.4 14 30.2 14 24V16L24 12Z"
            fill="#6D28D9"
            fillOpacity="0.55"
            stroke="#DDD6FE"
            strokeWidth="2"
          />
          {/* Piercing lightning crack */}
          <path
            d="M26 11L19 23H24.5L21.5 36.5L30.5 22H25L26 11Z"
            fill="#FEF08A"
            stroke="#4C1D95"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </g>
      )}

      {effectKey === 'WALL_DAMAGE_REDUCE' && (
        <g>
          <path
            d="M24 11.5L34.5 15.8V24.2C34.5 30.5 29.8 34.8 24 37C18.2 34.8 13.5 30.5 13.5 24.2V15.8L24 11.5Z"
            fill="#16A34A"
            fillOpacity="0.6"
            stroke="#BBF7D0"
            strokeWidth="2.3"
          />
          <path d="M19 24.5L22.5 28L29.5 20" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {effectKey === 'START_THERMO' && (
        <g>
          <path
            d="M24 12C28 17 32 20.5 32 26C32 30.6 28.4 34.5 24 34.5C19.6 34.5 16 30.6 16 26C16 21.5 19 18.2 21.2 15.8C21.2 18.4 22.5 19.8 24 19.8C25.5 17.2 24.8 14 24 12Z"
            fill="#F97316"
            stroke="#FEF08A"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="24" cy="27.5" r="3.4" fill="#FEF08A" />
          <path d="M35 10L36.3 12.7L39 14L36.3 15.3L35 18L33.7 15.3L31 14L33.7 12.7Z" fill="#FEF08A" />
        </g>
      )}

      {effectKey === 'ULT_CHARGE_SPEED' && (
        <g>
          <circle cx="24" cy="24" r="10" stroke="#FECDD3" strokeWidth="2" strokeDasharray="4 2.5" />
          <path
            d="M26 12L17 25H23.5L21.5 36L31.5 22.5H25L26 12Z"
            fill="#FB7185"
            stroke="#FFF1F2"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </g>
      )}
    </svg>
  );
};
