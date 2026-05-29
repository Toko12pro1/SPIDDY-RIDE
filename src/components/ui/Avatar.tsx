import React from 'react';

const COLORS = [
  '#6366F1', '#8B5CF6', '#EC4899', '#EF4444',
  '#F59E0B', '#10B981', '#3B82F6', '#06B6D4',
];

function colorFromName(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return COLORS[Math.abs(hash) % COLORS.length];
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2
    ? parts[0][0].toUpperCase() + parts[1][0].toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

interface AvatarProps {
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  src?: string;
}

const SIZES = { sm: 32, md: 40, lg: 48, xl: 64 };
const FONT  = { sm: 12, md: 14, lg: 16, xl: 20 };

export function Avatar({ name, size = 'md', src }: AvatarProps) {
  const px = SIZES[size];
  const fs = FONT[size];
  const bg = colorFromName(name);

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        style={{ width: px, height: px, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
      />
    );
  }

  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: px,
      height: px,
      borderRadius: '50%',
      background: bg,
      color: '#fff',
      fontSize: fs,
      fontWeight: 700,
      flexShrink: 0,
      userSelect: 'none',
      letterSpacing: '-0.5px',
    }}>
      {initials(name)}
    </span>
  );
}
