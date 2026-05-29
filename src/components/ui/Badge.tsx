import React from 'react';

type Variant = 'primary' | 'accent' | 'danger' | 'warning' | 'info' | 'neutral';

const DOT_MAP: Record<string, string> = {
  active: 'accent', online: 'accent', open: 'accent',
  pending: 'warning', busy: 'warning',
  suspended: 'danger', rejected: 'danger', closed: 'danger',
  offline: 'neutral', regular: 'neutral',
  student: 'primary', worker: 'info',
};

interface BadgeProps {
  variant?: Variant;
  status?: string;
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function Badge({ variant, status, dot = false, children, className = '' }: BadgeProps) {
  const v = variant ?? (status ? DOT_MAP[status] ?? 'neutral' : 'neutral') as Variant;
  return (
    <span className={`badge badge-${v} ${className}`}>
      {dot && <span className={`status-dot ${v === 'accent' ? 'online' : v === 'warning' ? 'busy' : 'offline'}`} />}
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const labels: Record<string, string> = {
    active: 'Active', online: 'Online', open: 'Open',
    pending: 'Pending', busy: 'Busy',
    suspended: 'Suspended', rejected: 'Rejected', closed: 'Closed',
    offline: 'Offline', completed: 'Completed', cancelled: 'Cancelled',
    assigned: 'Assigned', in_progress: 'In Progress', searching: 'Searching',
  };
  return <Badge status={status} dot>{labels[status] ?? status}</Badge>;
}
