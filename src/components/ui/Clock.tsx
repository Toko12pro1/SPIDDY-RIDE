import React, { useEffect, useState } from 'react';

interface ClockProps {
  /** compact = single line, time only (good for tight mobile headers) */
  compact?: boolean;
  className?: string;
}

/** Live-updating real date + time, localized to Cameroon (fr-CM). */
export function Clock({ compact = false, className = '' }: ClockProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const time = now.toLocaleTimeString('fr-CM', { hour: '2-digit', minute: '2-digit', ...(compact ? {} : { second: '2-digit' }), hour12: false });
  const date = now.toLocaleDateString('fr-CM', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });

  if (compact) {
    return (
      <span className={`clock-compact ${className}`} title={now.toString()}>
        🕒 {time}
      </span>
    );
  }

  return (
    <div className={`clock ${className}`} title={now.toString()}>
      <span className="clock-time">🕒 {time}</span>
      <span className="clock-date">{date}</span>
    </div>
  );
}
