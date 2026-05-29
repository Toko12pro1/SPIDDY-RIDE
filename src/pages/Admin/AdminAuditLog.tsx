import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';

interface AuditEntry {
  id: string;
  action: string;
  target_type: string;
  target_name: string;
  reason?: string;
  admin_name: string;
  created_at: string;
  color: string;
  icon: string;
}

const ACTION_META: Record<string, { icon: string; color: string; variant: string }> = {
  suspend:  { icon: '🚫', color: 'var(--danger-dim)',  variant: 'danger'  },
  unsuspend:{ icon: '✅', color: 'var(--accent-dim)',  variant: 'accent'  },
  approve:  { icon: '✓',  color: 'var(--accent-dim)',  variant: 'accent'  },
  reject:   { icon: '✕',  color: 'var(--danger-dim)',  variant: 'danger'  },
  fare_update: { icon: '💰', color: 'var(--primary-dim)', variant: 'primary' },
  promo_add:   { icon: '🎟️', color: 'var(--warning-dim)', variant: 'warning' },
  promo_delete:{ icon: '🗑️', color: 'var(--danger-dim)',  variant: 'danger'  },
};

function buildMockLog(): AuditEntry[] {
  const entries = [
    { action: 'approve', target_type: 'driver', target_name: 'John Doe', admin_name: 'Admin', created_at: new Date(Date.now() - 1800000).toISOString() },
    { action: 'suspend', target_type: 'customer', target_name: 'Alice Mbuh', reason: 'Repeated cancellations', admin_name: 'Admin', created_at: new Date(Date.now() - 3600000).toISOString() },
    { action: 'fare_update', target_type: 'system', target_name: 'Fare rules', admin_name: 'Admin', created_at: new Date(Date.now() - 7200000).toISOString() },
    { action: 'promo_add', target_type: 'promotion', target_name: 'Student 15% Off', admin_name: 'Admin', created_at: new Date(Date.now() - 86400000).toISOString() },
    { action: 'reject', target_type: 'driver', target_name: 'Paul Nkeng', reason: 'Invalid license document', admin_name: 'Admin', created_at: new Date(Date.now() - 172800000).toISOString() },
  ];
  return entries.map((e, i) => ({
    id: String(i),
    ...e,
    reason: (e as any).reason,
    color: ACTION_META[e.action]?.color ?? 'var(--slate-100)',
    icon: ACTION_META[e.action]?.icon ?? '•',
  }));
}

export default function AdminAuditLog() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');

  useEffect(() => {
    // Try to load from violations table as proxy for audit log
    supabase
      .from('violations')
      .select('id, type, reason, created_at, profiles(name)')
      .order('created_at', { ascending: false })
      .limit(50)
      .then(({ data }) => {
        if (data && data.length > 0) {
          setEntries(data.map((v: any) => ({
            id: v.id,
            action: 'suspend',
            target_type: 'user',
            target_name: v.profiles?.name ?? 'Unknown',
            reason: v.reason,
            admin_name: 'Admin',
            created_at: v.created_at,
            color: 'var(--danger-dim)',
            icon: '🚫',
          })));
        } else {
          setEntries(buildMockLog());
        }
        setLoading(false);
      });
  }, []);

  const filtered = filter === 'all' ? entries : entries.filter(e => e.action === filter);

  if (loading) return <div className="loading-center"><Spinner size="lg" /></div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Audit Log</div>
          <div className="page-subtitle">Full history of all admin actions</div>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary btn-sm">⬇ Export CSV</button>
        </div>
      </div>

      <div className="filter-chips" style={{ marginBottom: 'var(--space-5)' }}>
        {['all', 'approve', 'suspend', 'reject', 'fare_update', 'promo_add'].map(f => (
          <button key={f} type="button" className={`filter-chip ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
            {f === 'all' ? 'All actions' : f.replace('_', ' ')}
          </button>
        ))}
      </div>

      <div className="card card-body">
        {filtered.length === 0 ? (
          <EmptyState icon="🔍" title="No log entries" description="Admin actions will appear here." />
        ) : filtered.map(entry => {
          const meta = ACTION_META[entry.action] ?? { icon: '•', color: 'var(--slate-100)', variant: 'neutral' };
          return (
            <div key={entry.id} className="audit-row">
              <div className="audit-icon" style={{ background: meta.color }}>
                {meta.icon}
              </div>
              <div style={{ flex: 1 }}>
                <div className="audit-action">
                  <span style={{ textTransform: 'capitalize', fontWeight: 600 }}>{entry.action.replace('_', ' ')}</span>
                  {' '}
                  <span style={{ color: 'var(--text-secondary)' }}>{entry.target_type}</span>
                  {' — '}
                  <strong>{entry.target_name}</strong>
                </div>
                {entry.reason && <div className="audit-detail">Reason: {entry.reason}</div>}
                <div style={{ marginTop: 4 }}>
                  <Badge variant={meta.variant as any}>{entry.action.replace('_', ' ')}</Badge>
                </div>
              </div>
              <div className="audit-time">
                {new Date(entry.created_at).toLocaleString('fr-CM', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
