import React from 'react';

interface ProgressBarProps {
  value: number;
  max?: number;
  color?: 'primary' | 'accent' | 'warning' | 'danger';
  size?: 'sm' | 'md';
  label?: string;
  showValue?: boolean;
}

const COLOR_MAP = {
  primary: 'var(--primary)',
  accent:  'var(--accent)',
  warning: 'var(--warning)',
  danger:  'var(--danger)',
};

export function ProgressBar({
  value,
  max = 100,
  color = 'primary',
  size = 'md',
  label,
  showValue = false,
}: ProgressBarProps) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  const h = size === 'sm' ? 4 : 8;

  return (
    <div style={{ width: '100%' }}>
      {(label || showValue) && (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
          {label && <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', fontWeight: 500 }}>{label}</span>}
          {showValue && <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>{pct.toFixed(0)}%</span>}
        </div>
      )}
      <div style={{ background: 'var(--slate-100)', borderRadius: 999, height: h, overflow: 'hidden' }}>
        <div
          style={{
            height: '100%',
            width: `${pct}%`,
            background: COLOR_MAP[color],
            borderRadius: 999,
            transition: 'width 0.6s cubic-bezier(0.4,0,0.2,1)',
          }}
        />
      </div>
    </div>
  );
}
