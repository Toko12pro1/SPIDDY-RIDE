import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { approveDriver, rejectDriver } from '../../services/admin.service';
import { getDriverDocUrl } from '../../services/auth.service';

interface PendingDriver {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  bike_type: string | null;
  plate_number: string | null;
  license_url: string | null;
  id_doc_url: string | null;
  status: string;
  created_at: string;
}

export default function AdminDriverDocs() {
  const [drivers, setDrivers] = useState<PendingDriver[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<PendingDriver | null>(null);
  const [rejReason, setRejReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [msg, setMsg] = useState('');

  async function load() {
    const { data } = await supabase
      .from('drivers')
      .select('id, bike_type, plate_number, license_url, id_doc_url, approved, profiles(id, name, email, phone, status, created_at)')
      .eq('approved', false)
      .order('id');

    const list: PendingDriver[] = (data ?? []).map((d: any) => ({
      id: d.id,
      name: d.profiles?.name ?? 'Unknown',
      email: d.profiles?.email ?? '',
      phone: d.profiles?.phone ?? null,
      bike_type: d.bike_type,
      plate_number: d.plate_number,
      license_url: d.license_url,
      id_doc_url: d.id_doc_url,
      status: d.profiles?.status ?? 'pending',
      created_at: d.profiles?.created_at ?? '',
    }));
    setDrivers(list);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function handleApprove(driver: PendingDriver) {
    setActionLoading(true);
    await approveDriver(driver.id);
    setMsg(`✓ ${driver.name} approved`);
    setSelected(null);
    await load();
    setActionLoading(false);
  }

  async function handleReject(driver: PendingDriver) {
    if (!rejReason.trim()) { setMsg('Please enter a rejection reason.'); return; }
    setActionLoading(true);
    await rejectDriver(driver.id, rejReason.trim());
    setMsg(`${driver.name} rejected`);
    setRejReason('');
    setSelected(null);
    await load();
    setActionLoading(false);
  }

  async function viewDoc(path: string | null) {
    if (!path) return;
    const { url, error } = await getDriverDocUrl(path);
    if (error || !url) { setMsg(error ?? 'Could not open document.'); return; }
    window.open(url, '_blank', 'noopener');
  }

  if (loading) return <div className="loading-center"><Spinner size="lg" /></div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Driver Documents</div>
          <div className="page-subtitle">Review and approve pending driver applications</div>
        </div>
        <Badge variant={drivers.length ? 'warning' : 'accent'}>
          {drivers.length} pending
        </Badge>
      </div>

      {msg && (
        <div className="form-success-msg" style={{ marginBottom: 'var(--space-4)' }}>
          {msg}
          <button type="button" className="btn btn-ghost btn-sm" style={{ marginLeft: 'auto' }} onClick={() => setMsg('')}>✕</button>
        </div>
      )}

      {drivers.length === 0 ? (
        <EmptyState icon="✅" title="All caught up" description="No pending driver applications to review right now." />
      ) : (
        <div className="entity-grid">
          {drivers.map(d => (
            <div
              key={d.id}
              className={`doc-card pending ${selected?.id === d.id ? 'selected' : ''}`}
              onClick={() => setSelected(s => s?.id === d.id ? null : d)}
            >
              <div className="entity-header">
                <Avatar name={d.name} size="md" />
                <div className="entity-info">
                  <div className="entity-name">{d.name}</div>
                  <div className="entity-sub">{d.email}</div>
                </div>
                <Badge variant="warning">Pending</Badge>
              </div>

              <div className="doc-driver-meta">
                <div>🏍️ {d.bike_type ?? 'Not specified'}</div>
                {d.plate_number && <div>🔖 {d.plate_number}</div>}
                <div>📅 Applied {d.created_at ? new Date(d.created_at).toLocaleDateString('fr-CM') : '—'}</div>
              </div>

              <div className="doc-images-row">
                <button
                  type="button"
                  className="doc-image-cell"
                  disabled={!d.license_url}
                  onClick={(e) => { e.stopPropagation(); viewDoc(d.license_url); }}
                  title={d.license_url ? 'View license' : 'Not uploaded'}
                >
                  {d.license_url ? '📄' : '❓'}
                </button>
                <button
                  type="button"
                  className="doc-image-cell"
                  disabled={!d.id_doc_url}
                  onClick={(e) => { e.stopPropagation(); viewDoc(d.id_doc_url); }}
                  title={d.id_doc_url ? 'View ID' : 'Not uploaded'}
                >
                  {d.id_doc_url ? '🪪' : '❓'}
                </button>
              </div>
              <div className="doc-image-labels">
                <span>License</span><span>ID Doc</span>
              </div>

              {selected?.id === d.id && (
                <div className="doc-reject-form">
                  <div className="doc-reject-field">
                    <label className="form-label" htmlFor={`rej-${d.id}`}>Rejection reason (if rejecting)</label>
                    <textarea
                      id={`rej-${d.id}`}
                      className="admin-textarea"
                      value={rejReason}
                      onChange={e => setRejReason(e.target.value)}
                      placeholder="e.g. License photo unclear"
                      rows={2}
                    />
                  </div>
                  <div className="doc-actions">
                    <button type="button" className="btn btn-accent" disabled={actionLoading} onClick={() => handleApprove(d)}>
                      {actionLoading ? <Spinner size="sm" white /> : '✓ Approve'}
                    </button>
                    <button type="button" className="btn btn-danger" disabled={actionLoading} onClick={() => handleReject(d)}>
                      {actionLoading ? <Spinner size="sm" white /> : '✕ Reject'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
