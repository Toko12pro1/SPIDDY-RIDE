import React from 'react';
import { MiniSparkline } from '../charts/MiniSparkline';

interface StatsCardProps {
  label: string;
  value: string | number;
  icon?: string;
  trend?: number;
  trendLabel?: string;
  color?: 'primary' | 'accent' | 'warning' | 'danger' | 'info';
  sparkData?: number[];
  sub?: string;
  onClick?: () => void;
}

const COLOR_MAP = {
  primary: { bg: 'var(--primary-dim)', color: 'var(--primary)', icon: 'var(--primary)' },
  accent:  { bg: 'var(--accent-dim)',  color: 'var(--accent)',  icon: 'var(--accent)' },
  warning: { bg: 'var(--warning-dim)', color: 'var(--warning)', icon: 'var(--warning)' },
  danger:  { bg: 'var(--danger-dim)',  color: 'var(--danger)',  icon: 'var(--danger)' },
  info:    { bg: 'var(--info-dim)',    color: 'var(--info)',    icon: 'var(--info)' },
};

export function StatsCard({ label, value, icon, trend, trendLabel, color = 'primary', sparkData, sub, onClick }: StatsCardProps) {
  const c = COLOR_MAP[color];
  const positive = trend !== undefined && trend >= 0;

  return (
    <div
      className="card card-body"
      style={{ cursor: onClick ? 'pointer' : 'default', transition: 'box-shadow 0.2s, transform 0.2s' }}
      onClick={onClick}
      onMouseEnter={e => { if (onClick) { (e.currentTarget as HTMLElement).style.boxShadow = 'var(--shadow-md)'; (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)'; } }}
      onMouseLeave={e => { if (onClick) { (e.currentTarget as HTMLElement).style.boxShadow = ''; (e.currentTarget as HTMLElement).style.transform = ''; } }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 'var(--space-3)' }}>
        <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', fontWeight: 500 }}>{label}</span>
        {icon && (
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 36,
            height: 36,
            borderRadius: 'var(--radius-lg)',
            background: c.bg,
            fontSize: 18,
          }}>
            {icon}
          </span>
        )}
      </div>

      <div style={{ fontSize: 'var(--text-2xl)', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2, marginBottom: 'var(--space-2)' }}>
        {value}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-2)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
          {trend !== undefined && (
            <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: positive ? 'var(--accent)' : 'var(--danger)' }}>
              {positive ? '↑' : '↓'} {Math.abs(trend)}%
            </span>
          )}
          {trendLabel && (
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>{trendLabel}</span>
          )}
          {sub && !trendLabel && (
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>{sub}</span>
          )}
        </div>
        {sparkData && sparkData.length > 0 && (
          <MiniSparkline data={sparkData} color={c.color} />
        )}
      </div>
    </div>
  );
}
