import React from 'react';
import { SkillId, TowerType, ZombieType } from '../game/types';

export const GoldCoinIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} fill="none">
    <defs>
      <radialGradient id="coinGrad" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="50%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </radialGradient>
    </defs>
    <circle cx="16" cy="17" r="13" fill="#78350F" />
    <circle cx="16" cy="15.5" r="12.5" fill="url(#coinGrad)" stroke="#451A03" strokeWidth="2" />
    <circle cx="16" cy="15.5" r="8.5" stroke="#FEF08A" strokeWidth="1.5" strokeOpacity="0.8" />
    <path d="M16 9.5L17.8 13.5L22 14L18.8 16.8L19.7 21L16 18.8L12.3 21L13.2 16.8L10 14L14.2 13.5L16 9.5Z" fill="#FFFBEB" stroke="#92400E" strokeWidth="1" />
  </svg>
);

export const TechChipIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} fill="none">
    <defs>
      <linearGradient id="chipGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#7DD3FC" />
        <stop offset="55%" stopColor="#0284C7" />
        <stop offset="100%" stopColor="#0C4A6E" />
      </linearGradient>
    </defs>
    <path d="M9 3V7M16 3V7M23 3V7M9 25V29M16 25V29M23 25V29M3 9H7M3 16H7M3 23H7M25 9H29M25 16H29M25 23H29" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" />
    <rect x="6" y="6" width="20" height="20" rx="4" fill="url(#chipGrad)" stroke="#0F172A" strokeWidth="2" />
    <rect x="10.5" y="10.5" width="11" height="11" rx="2" fill="#E0F2FE" stroke="#0369A1" strokeWidth="1.5" />
    <circle cx="16" cy="16" r="2.6" fill="#0284C7" />
  </svg>
);

export const FortressShieldIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} fill="none">
    <defs>
      <linearGradient id="shieldGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#4ADE80" />
        <stop offset="100%" stopColor="#15803D" />
      </linearGradient>
    </defs>
    <path d="M16 3L27 7.2V15.2C27 21.8 22.3 26.8 16 29C9.7 26.8 5 21.8 5 15.2V7.2L16 3Z" fill="url(#shieldGrad)" stroke="#052E16" strokeWidth="2" strokeLinejoin="round" />
    <path d="M16 7.5V24.5M9.5 13.5H22.5" stroke="#DCFCE7" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

export const StarMedalIcon: React.FC<{ filled?: boolean; className?: string }> = ({ filled = true, className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} fill="none">
    <path
      d="M16 3.5L19.7 11.1L28 12.3L22 18.2L23.4 26.5L16 22.6L8.6 26.5L10 18.2L4 12.3L12.3 11.1L16 3.5Z"
      fill={filled ? '#FBBF24' : '#334155'}
      stroke={filled ? '#78350F' : '#1E293B'}
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {filled && (
      <path d="M16 6.8L18.4 12L24 12.8L19.9 16.8L20.8 22.2L16 19.6V6.8Z" fill="#FEF08A" fillOpacity="0.45" />
    )}
  </svg>
);

export const TowerIllustration: React.FC<{ type: TowerType; className?: string }> = ({ type, className = 'w-12 h-12' }) => {
  switch (type) {
    case 'GATLING':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <ellipse cx="32" cy="52" rx="22" ry="8" fill="#0F172A" fillOpacity="0.45" />
          <polygon points="15,44 21,34 43,34 49,44 43,53 21,53" fill="#475569" stroke="#111827" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="19,42 23,35 41,35 45,42 41,49 23,49" fill="#64748B" />
          <rect x="20" y="21" width="24" height="20" rx="6" fill="#D97706" stroke="#111827" strokeWidth="2.5" />
          <rect x="24" y="23" width="16" height="8" rx="3" fill="#FBBF24" />
          {/* Twin Gatling Barrels */}
          <rect x="38" y="23" width="20" height="5" rx="2" fill="#334155" stroke="#111827" strokeWidth="2" />
          <rect x="38" y="30" width="20" height="5" rx="2" fill="#334155" stroke="#111827" strokeWidth="2" />
          <rect x="52" y="22" width="4" height="14" rx="1.5" fill="#F59E0B" stroke="#111827" strokeWidth="1.8" />
          <circle cx="31" cy="31" r="4.5" fill="#1E293B" stroke="#FDE68A" strokeWidth="1.5" />
        </svg>
      );
    case 'MORTAR':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <ellipse cx="32" cy="52" rx="23" ry="8" fill="#0F172A" fillOpacity="0.45" />
          <rect x="13" y="37" width="38" height="16" rx="5" fill="#4B5563" stroke="#111827" strokeWidth="2.5" />
          <path d="M16 45H48" stroke="#F59E0B" strokeWidth="3" strokeDasharray="5 4" />
          <circle cx="32" cy="35" r="14" fill="#991B1B" stroke="#111827" strokeWidth="2.5" />
          <circle cx="32" cy="33" r="10" fill="#DC2626" />
          {/* Thick Mortar Cannon */}
          <g transform="rotate(-32 32 32)">
            <rect x="24" y="8" width="16" height="24" rx="4" fill="#374151" stroke="#111827" strokeWidth="2.5" />
            <rect x="22" y="7" width="20" height="6" rx="2" fill="#EF4444" stroke="#111827" strokeWidth="2" />
            <ellipse cx="32" cy="10" rx="6" ry="2.2" fill="#111827" />
          </g>
        </svg>
      );
    case 'CRYO':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <ellipse cx="32" cy="52" rx="22" ry="8" fill="#0F172A" fillOpacity="0.45" />
          <polygon points="15,45 21,35 43,35 49,45 43,53 21,53" fill="#1E3A5F" stroke="#0F172A" strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="22" y="20" width="20" height="22" rx="8" fill="#0284C7" stroke="#0F172A" strokeWidth="2.5" />
          <rect x="26" y="24" width="12" height="14" rx="5" fill="#7DD3FC" />
          {/* Cryo Emitter Spikes */}
          <path d="M32 7L38 19H26L32 7Z" fill="#BAE6FD" stroke="#0F172A" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="32" cy="19" r="5" fill="#E0F2FE" stroke="#0369A1" strokeWidth="2" />
          <path d="M16 28L23 30M48 28L41 30" stroke="#7DD3FC" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'RAILGUN':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <ellipse cx="32" cy="52" rx="22" ry="8" fill="#0F172A" fillOpacity="0.45" />
          <polygon points="14,45 20,35 44,35 50,45 44,53 20,53" fill="#312E81" stroke="#0F172A" strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="18" y="23" width="22" height="17" rx="5" fill="#4C1D95" stroke="#0F172A" strokeWidth="2.5" />
          {/* Twin Magnetic Rails */}
          <rect x="33" y="21" width="26" height="5" rx="2" fill="#94A3B8" stroke="#0F172A" strokeWidth="2" />
          <rect x="33" y="32" width="26" height="5" rx="2" fill="#94A3B8" stroke="#0F172A" strokeWidth="2" />
          <rect x="36" y="27" width="21" height="4" rx="1.5" fill="#E879F9" />
          <circle cx="28" cy="31" r="5" fill="#C084FC" stroke="#0F172A" strokeWidth="2" />
        </svg>
      );
  }
};

export const ZombieIllustration: React.FC<{ type: ZombieType; className?: string }> = ({ type, className = 'w-10 h-10' }) => {
  switch (type) {
    case 'WALKER':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="24" cy="18" r="10" fill="#84CC16" stroke="#171311" strokeWidth="2.5" />
          <rect x="14" y="28" width="20" height="14" rx="5" fill="#4D5D3B" stroke="#171311" strokeWidth="2.5" />
          <circle cx="20" cy="17" r="2.2" fill="#FEF08A" />
          <circle cx="28" cy="17" r="2.2" fill="#FEF08A" />
          <path d="M19 23H29" stroke="#171311" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'RUNNER':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M12 18L19 10L25 14L31 9L34 17" stroke="#EA580C" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx="25" cy="21" rx="9" ry="8" fill="#A3B18A" stroke="#171311" strokeWidth="2.5" />
          <path d="M15 30L33 27L36 41H16L15 30Z" fill="#9A3412" stroke="#171311" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="22" cy="20" r="2.2" fill="#FF4500" />
          <circle cx="29" cy="20" r="2.2" fill="#FF4500" />
        </svg>
      );
    case 'BRUTE':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="8" y="20" width="32" height="22" rx="7" fill="#475569" stroke="#171311" strokeWidth="2.5" />
          <path d="M15 16C15 10 33 10 33 16V22H15V16Z" fill="#334155" stroke="#171311" strokeWidth="2.5" />
          <rect x="18" y="16" width="12" height="4" rx="1" fill="#F87171" />
          {/* Riot Shield */}
          <rect x="28" y="18" width="14" height="24" rx="3" fill="#64748B" stroke="#171311" strokeWidth="2.5" />
          <rect x="31" y="22" width="8" height="5" rx="1" fill="#94A3B8" />
        </svg>
      );
    case 'SPITTER':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="15" cy="22" r="8" fill="#22C55E" stroke="#171311" strokeWidth="2.3" />
          <circle cx="33" cy="20" r="7" fill="#4ADE80" stroke="#171311" strokeWidth="2.3" />
          <circle cx="24" cy="22" r="10" fill="#65A30D" stroke="#171311" strokeWidth="2.5" />
          <circle cx="21" cy="21" r="2.2" fill="#BBF7D0" />
          <circle cx="28" cy="21" r="2.2" fill="#BBF7D0" />
          <ellipse cx="24" cy="28" rx="4" ry="2.5" fill="#4ADE80" />
        </svg>
      );
    case 'BOMBER':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="27" y="12" width="13" height="22" rx="4" fill="#DC2626" stroke="#171311" strokeWidth="2.5" />
          <path d="M27 20H40M27 27H40" stroke="#FBBF24" strokeWidth="2" />
          <circle cx="20" cy="18" r="9.5" fill="#EAB308" stroke="#171311" strokeWidth="2.5" />
          <rect x="14" y="15" width="12" height="6" rx="2.5" fill="#1E293B" />
          <rect x="11" y="28" width="19" height="14" rx="5" fill="#CA8A04" stroke="#171311" strokeWidth="2.5" />
        </svg>
      );
    case 'BOSS':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M6 22L14 14H34L42 22L38 42H10L6 22Z" fill="#7F1D1D" stroke="#171311" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M9 19L16 14L19 23H9V19Z" fill="#475569" stroke="#171311" strokeWidth="2" />
          <path d="M39 19L32 14L29 23H39V19Z" fill="#475569" stroke="#171311" strokeWidth="2" />
          <circle cx="24" cy="19" r="9" fill="#991B1B" stroke="#171311" strokeWidth="2.5" />
          <path d="M18 18H30" stroke="#FDE047" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
  }
};

export const SkillIcon: React.FC<{ id: SkillId; className?: string }> = ({ id, className = 'w-7 h-7' }) => {
  switch (id) {
    case 'AIRSTRIKE':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none">
          <path d="M18 4L22 14L33 17L22 20L20 31L18 27L16 31L14 20L3 17L14 14L18 4Z" fill="#FEF08A" stroke="#7C2D12" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="18" cy="17" r="3" fill="#EF4444" />
        </svg>
      );
    case 'CRYO_NOVA':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none">
          <path d="M18 4V32M4 18H32M8 8L28 28M28 8L8 28" stroke="#E0F2FE" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="18" cy="18" r="5" fill="#38BDF8" stroke="#0C4A6E" strokeWidth="2" />
        </svg>
      );
    case 'OVERDRIVE':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none">
          <path d="M20 3L8 20H17L15 33L28 15H19L20 3Z" fill="#FEF08A" stroke="#78350F" strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      );
  }
};
