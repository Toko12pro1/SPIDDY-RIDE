import React, { useRef, useState } from 'react';

interface DataPoint { label: string; value: number; }

interface LineChartProps {
  data: DataPoint[];
  color?: string;
  height?: number;
  formatValue?: (v: number) => string;
  title?: string;
}

export function LineChart({ data, color = 'var(--primary)', height = 200, formatValue, title }: LineChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  if (!data || data.length < 2) return <div className="loading-center" style={{ height }}>No data</div>;

  const values = data.map(d => d.value);
  const min = Math.min(...values) * 0.9;
  const max = Math.max(...values) * 1.05 || 1;
  const range = max - min;

  const padL = 48, padR = 16, padT = 16, padB = 36;
  const W = 600, H = height;
  const iW = W - padL - padR;
  const iH = H - padT - padB;

  const toX = (i: number) => padL + (i / (data.length - 1)) * iW;
  const toY = (v: number) => padT + iH - ((v - min) / range) * iH;

  const pathPoints = data.map((d, i) => ({ x: toX(i), y: toY(d.value) }));
  const pathD = pathPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaD = [
    pathD,
    `L ${pathPoints[pathPoints.length - 1].x.toFixed(1)} ${(padT + iH).toFixed(1)}`,
    `L ${padL.toFixed(1)} ${(padT + iH).toFixed(1)}`,
    'Z',
  ].join(' ');

  const fmt = formatValue ?? ((v: number) => v.toLocaleString());
  const gradId = `lg-${title ?? 'chart'}`.replace(/\s/g, '');

  const tickCount = 4;
  const yTicks = Array.from({ length: tickCount + 1 }, (_, i) => min + (range * i) / tickCount);

  const step = Math.max(1, Math.floor(data.length / 7));
  const xLabels = data.filter((_, i) => i % step === 0 || i === data.length - 1);

  return (
    <div style={{ width: '100%' }}>
      {title && <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>{title}</div>}
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: '100%', height, display: 'block', overflow: 'visible' }}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.2" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Y grid lines */}
        {yTicks.map((tick, i) => (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={toY(tick)} y2={toY(tick)}
              stroke="var(--border)" strokeWidth="1" strokeDasharray="4 4" />
            <text x={padL - 6} y={toY(tick)} textAnchor="end" dominantBaseline="middle"
              fontSize="11" fill="var(--text-muted)">
              {fmt(tick)}
            </text>
          </g>
        ))}

        {/* X labels */}
        {xLabels.map((d, i) => {
          const idx = data.indexOf(d);
          return (
            <text key={i} x={toX(idx)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--text-muted)">
              {d.label}
            </text>
          );
        })}

        {/* Area fill */}
        <path d={areaD} fill={`url(#${gradId})`} />

        {/* Line */}
        <path d={pathD} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

        {/* Hover points */}
        {pathPoints.map((p, i) => (
          <g key={i}>
            <rect
              x={p.x - 20} y={padT} width={40} height={iH}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
            />
            {hover === i && (
              <>
                <line x1={p.x} x2={p.x} y1={padT} y2={padT + iH} stroke={color} strokeWidth="1" strokeDasharray="4 4" opacity="0.5" />
                <circle cx={p.x} cy={p.y} r="5" fill={color} stroke="#fff" strokeWidth="2" />
                <rect x={p.x - 50} y={p.y - 32} width={100} height={24} rx="6" fill="var(--slate-800)" />
                <text x={p.x} y={p.y - 16} textAnchor="middle" fontSize="12" fill="#fff" fontWeight="600">
                  {fmt(data[i].value)}
                </text>
              </>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}
