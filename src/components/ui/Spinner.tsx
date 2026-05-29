import React from 'react';

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  white?: boolean;
  className?: string;
}

export function Spinner({ size = 'md', white = false, className = '' }: SpinnerProps) {
  return (
    <span
      className={`spinner spinner-${size} ${white ? 'spinner-white' : ''} ${className}`}
      role="status"
      aria-label="Loading"
    />
  );
}

export function PageLoader() {
  return (
    <div className="app-loading">
      <Spinner size="lg" />
    </div>
  );
}
