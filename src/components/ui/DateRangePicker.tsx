import React from 'react';

export interface DateRange {
  from: string; // YYYY-MM-DD
  to: string;   // YYYY-MM-DD
}

function toISODate(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function todayISO() { return toISODate(new Date()); }

export function daysAgoISO(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toISODate(d);
}

export function startOfMonthISO() {
  const d = new Date();
  return toISODate(new Date(d.getFullYear(), d.getMonth(), 1));
}

type Preset = { label: string; range: () => DateRange };

const PRESETS: Preset[] = [
  { label: 'Today',     range: () => ({ from: todayISO(), to: todayISO() }) },
  { label: '7 days',    range: () => ({ from: daysAgoISO(6), to: todayISO() }) },
  { label: '30 days',   range: () => ({ from: daysAgoISO(29), to: todayISO() }) },
  { label: 'This month',range: () => ({ from: startOfMonthISO(), to: todayISO() }) },
];

interface Props {
  value: DateRange;
  onChange: (range: DateRange) => void;
}

export function DateRangePicker({ value, onChange }: Props) {
  const activePreset = PRESETS.find(p => {
    const r = p.range();
    return r.from === value.from && r.to === value.to;
  });

  return (
    <div className="date-range-picker">
      <div className="date-range-presets">
        {PRESETS.map(p => (
          <button
            key={p.label}
            type="button"
            className={`filter-chip ${activePreset?.label === p.label ? 'active' : ''}`}
            onClick={() => onChange(p.range())}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="date-range-inputs">
        <input
          type="date"
          className="date-range-input"
          value={value.from}
          max={value.to}
          onChange={e => onChange({ ...value, from: e.target.value })}
          aria-label="From date"
        />
        <span className="date-range-sep">→</span>
        <input
          type="date"
          className="date-range-input"
          value={value.to}
          min={value.from}
          max={todayISO()}
          onChange={e => onChange({ ...value, to: e.target.value })}
          aria-label="To date"
        />
      </div>
    </div>
  );
}

/** Build an ordered list of day labels + ISO keys between two dates (inclusive). */
export function eachDay(range: DateRange): { iso: string; label: string }[] {
  const out: { iso: string; label: string }[] = [];
  const start = new Date(range.from + 'T00:00:00');
  const end = new Date(range.to + 'T00:00:00');
  const cursor = new Date(start);
  let guard = 0;
  while (cursor <= end && guard < 400) {
    out.push({
      iso: cursor.toISOString().slice(0, 10),
      label: cursor.toLocaleDateString('fr-CM', { day: '2-digit', month: 'short' }),
    });
    cursor.setDate(cursor.getDate() + 1);
    guard++;
  }
  return out;
}
