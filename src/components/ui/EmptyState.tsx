import React from 'react';

interface EmptyStateProps {
  icon?: string;
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
}

export function EmptyState({ icon = '📭', title, description, action }: EmptyStateProps) {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 'var(--space-4)',
      padding: 'var(--space-12) var(--space-6)',
      textAlign: 'center',
    }}>
      <div style={{ fontSize: 48, lineHeight: 1 }}>{icon}</div>
      <div>
        <p style={{
          fontSize: 'var(--text-base)',
          fontWeight: 'var(--weight-semibold)',
          color: 'var(--text-primary)',
          marginBottom: 'var(--space-2)',
        }}>{title}</p>
        {description && (
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)', maxWidth: 320 }}>
            {description}
          </p>
        )}
      </div>
      {action && (
        <button type="button" className="btn btn-primary" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
}
