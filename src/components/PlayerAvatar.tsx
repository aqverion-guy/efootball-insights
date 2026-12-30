import { useState } from 'react';
import { resolveLeagueImage } from '../assets/images/index.ts';

interface PlayerAvatarProps {
  username: string;
  teamTag?: string;
  avatarUrl?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  rank?: number;
}

const sizeMap = {
  sm: 'w-8 h-8 text-[11px]',
  md: 'w-10 h-10 text-xs',
  lg: 'w-14 h-14 text-sm',
  xl: 'w-20 h-20 text-lg',
};

const gradients = [
  'from-[#132a1e] via-[#0e1729] to-[#08101c]',
  'from-[#10253f] via-[#0e1729] to-[#091522]',
  'from-[#1e2612] via-[#0f172a] to-[#070b14]',
  'from-[#132336] via-[#0b1525] to-[#0a1d19]',
];

function getInitials(name: string, tag?: string): string {
  if (tag && tag.length >= 2) return tag.slice(0, 2).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function PlayerAvatar({
  username,
  teamTag,
  avatarUrl,
  size = 'md',
  rank,
}: PlayerAvatarProps) {
  const [imgError, setImgError] = useState(false);

  const ringClass =
    rank === 1
      ? 'ring-2 ring-amber-400/80'
      : rank === 2
        ? 'ring-2 ring-slate-300/70'
        : rank === 3
          ? 'ring-2 ring-amber-700/80'
          : 'ring-1 ring-white/15';

  const grad = gradients[username.charCodeAt(0) % gradients.length];

  const resolvedAvatar = resolveLeagueImage(avatarUrl);
  if (resolvedAvatar && !imgError) {
    return (
      <img
        src={resolvedAvatar}
        alt={`${username} avatar`}
        referrerPolicy="no-referrer"
        decoding="async"
        onError={() => setImgError(true)}
        className={`${sizeMap[size]} rounded-xl object-cover shrink-0 bg-[#0e1729] ${ringClass}`}
      />
    );
  }

  return (
    <div
      className={`${sizeMap[size]} rounded-xl shrink-0 bg-gradient-to-br ${grad} ${ringClass} flex items-center justify-center font-display font-bold tracking-wider text-[#a3ff12] select-none`}
      aria-label={`${username} crest`}
    >
      {getInitials(username, teamTag)}
    </div>
  );
}
