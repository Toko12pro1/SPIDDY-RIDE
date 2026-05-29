import React, { useState } from 'react';

interface DataPoint { label: string; value: number; color?: string; }

interface BarChartProps {
  data: DataPoint[];
  height?: number;
  color?: string;
  formatValue?: (v: number) => string;
  title?: string;
}

export function BarChart({ data, height = 180, color = 'var(--primary)', formatValue, title }: BarChartProps) {
  const [hover, setHover] = useState<number | null>(null);

  if (!data?.length) return <div className="loading-center" style={{ height }}>No data</div>;

  const values = data.map(d => d.value);
  const max = Math.max(...values) * 1.1 || 1;
  const fmt = formatValue ?? ((v: number) => v.toLocaleString());

  const padL = 40, padR = 8, padT = 12, padB = 32;
  const W = 600, H = height;
  const iW = W - padL - padR;
  const iH = H - padT - padB;
  const barW = Math.max(12, iW / data.length * 0.6);
  const gap   = iW / data.length;

  const toBarX = (i: number) => padL + gap * i + gap / 2 - barW / 2;
  const toBarH = (v: number) => (v / max) * iH;
  const toBarY = (v: number) => padT + iH - toBarH(v);

  return (
    <div style={{ width: '100%' }}>
      {title && <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>{title}</div>}
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height, display: 'block' }}>
        {/* Y grid */}
        {[0.25, 0.5, 0.75, 1].map((pct, i) => (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={padT + iH * (1 - pct)} y2={padT + iH * (1 - pct)}
              stroke="var(--border)" strokeWidth="1" strokeDasharray="4 4" />
            <text x={padL - 4} y={padT + iH * (1 - pct)} textAnchor="end" dominantBaseline="middle"
              fontSize="10" fill="var(--text-muted)">
              {fmt(max * pct * 0.9)}
            </text>
          </g>
        ))}

        {data.map((d, i) => {
          const bH = Math.max(2, toBarH(d.value));
          const bX = toBarX(i);
          const bY = toBarY(d.value);
          const isHover = hover === i;
          const c = d.color ?? color;

          return (
            <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect
                x={bX} y={bY} width={barW} height={bH}
                rx={4} ry={4}
                fill={c}
                opacity={isHover ? 1 : 0.8}
                style={{ transition: 'opacity 0.15s, y 0.3s' }}
              />
              {isHover && (
                <>
                  <rect x={bX - 10} y={bY - 28} width={barW + 20} height={22} rx="5" fill="var(--slate-800)" />
                  <text x={bX + barW / 2} y={bY - 14} textAnchor="middle" fontSize="11" fill="#fff" fontWeight="600">
                    {fmt(d.value)}
                  </text>
                </>
              )}
              <text x={bX + barW / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--text-muted)">
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
