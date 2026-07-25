import React, { useEffect, useState } from 'react';
import { getAllRides, getAllOrders, getDeliveryProofUrl } from '../../services/admin.service';
import { StatusBadge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';

type Mode = 'rides' | 'orders';

const RIDE_STEPS = ['requested', 'assigned', 'on_way', 'arrived', 'in_progress', 'completed'];
const ORDER_STEPS = ['pending', 'accepted', 'preparing', 'ready', 'assigned', 'in_delivery', 'completed'];

function fmtTime(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('fr-CM', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function AdminRides() {
  const [mode, setMode] = useState<Mode>('rides');
  const [rides, setRides] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<any | null>(null);
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [readyProofUrl, setReadyProofUrl] = useState<string | null>(null);

  useEffect(() => {
    if (mode === 'orders' && selected?.pickup_photo_url) {
      getDeliveryProofUrl(selected.pickup_photo_url).then(({ url }) => setProofUrl(url));
    } else {
      setProofUrl(null);
    }
    if (mode === 'orders' && selected?.ready_photo_url) {
      getDeliveryProofUrl(selected.ready_photo_url).then(({ url }) => setReadyProofUrl(url));
    } else {
      setReadyProofUrl(null);
    }
  }, [selected, mode]);

  async function load() {
    setLoading(true);
    const [{ rides: r }, { orders: o }] = await Promise.all([getAllRides(), getAllOrders()]);
    setRides(r); setOrders(o);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const list = mode === 'rides' ? rides : orders;
  const filtered = statusFilter === 'all' ? list : list.filter((x: any) => x.status === statusFilter);

  const statusOptions = mode === 'rides'
    ? ['all', 'requested', 'searching', 'assigned', 'in_progress', 'completed', 'cancelled']
    : ['all', 'pending', 'preparing', 'in_delivery', 'completed', 'cancelled'];

  const steps = mode === 'rides' ? RIDE_STEPS : ORDER_STEPS;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Rides &amp; Orders</div>
          <div className="page-subtitle">Track and manage all operations</div>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={load}>↻ Refresh</button>
      </div>

      <div className="admin-tabs">
        <button type="button" className={`admin-tab ${mode === 'rides' ? 'active' : ''}`} onClick={() => { setMode('rides'); setStatusFilter('all'); }}>🏍️ Rides ({rides.length})</button>
        <button type="button" className={`admin-tab ${mode === 'orders' ? 'active' : ''}`} onClick={() => { setMode('orders'); setStatusFilter('all'); }}>🛒 Orders ({orders.length})</button>
      </div>

      <div className="filter-bar">
        <div className="filter-chips">
          {statusOptions.map(s => (
            <button key={s} type="button" className={`filter-chip ${statusFilter === s ? 'active' : ''}`} onClick={() => setStatusFilter(s)}>
              {s === 'all' ? 'All' : s.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="loading-center"><Spinner size="lg" /></div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={mode === 'rides' ? '🏍️' : '🛒'} title={`No ${mode}`} description={`${mode === 'rides' ? 'Rides' : 'Orders'} will appear here as they come in.`} />
      ) : (
        <div className="chart-card">
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                {mode === 'rides' ? (
                  <tr><th>Route</th><th>Customer</th><th>Status</th><th>Fare</th><th>Created</th></tr>
                ) : (
                  <tr><th>Order</th><th>Shop</th><th>Customer</th><th>Status</th><th>Total</th></tr>
                )}
              </thead>
              <tbody>
                {filtered.map((x: any) => (
                  <tr key={x.id} onClick={() => setSelected(x)} className="clickable-row">
                    {mode === 'rides' ? (
                      <>
                        <td className="td-ellipsis">{x.pickup_location} → {x.dropoff_location}</td>
                        <td>{x.profiles?.name ?? '—'}</td>
                        <td><StatusBadge status={x.status} /></td>
                        <td className="td-bold">{x.fare?.toLocaleString()} CFA</td>
                        <td className="td-muted-sm">{fmtTime(x.created_at)}</td>
                      </>
                    ) : (
                      <>
                        <td className="td-bold">#{x.id.slice(0, 8).toUpperCase()}</td>
                        <td>{x.shops?.name ?? '—'}</td>
                        <td>{x.profiles?.name ?? '—'}</td>
                        <td><StatusBadge status={x.status} /></td>
                        <td className="td-bold">{x.total?.toLocaleString()} CFA</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail drawer */}
      {selected && (
        <>
          <div className="sidebar-overlay visible" onClick={() => setSelected(null)} />
          <div className="detail-drawer">
            <div className="detail-header">
              <div className="detail-title">
                {mode === 'rides' ? 'Ride detail' : `Order #${selected.id.slice(0, 8).toUpperCase()}`}
              </div>
              <button type="button" className="detail-close" onClick={() => setSelected(null)}>×</button>
            </div>
            <div className="detail-body">
              <div className="detail-section">
                <div className="detail-section-title">Summary</div>
                {mode === 'rides' ? (
                  <>
                    <div className="detail-row"><span className="detail-row-label">Pickup</span><span className="detail-row-val">{selected.pickup_location}</span></div>
                    <div className="detail-row"><span className="detail-row-label">Dropoff</span><span className="detail-row-val">{selected.dropoff_location}</span></div>
                    <div className="detail-row"><span className="detail-row-label">Type</span><span className="detail-row-val">{selected.type}</span></div>
                    <div className="detail-row"><span className="detail-row-label">Fare</span><span className="detail-row-val">{selected.fare?.toLocaleString()} CFA</span></div>
                    <div className="detail-row"><span className="detail-row-label">Customer</span><span className="detail-row-val">{selected.profiles?.name ?? '—'}</span></div>
                  </>
                ) : (
                  <>
                    <div className="detail-row"><span className="detail-row-label">Shop</span><span className="detail-row-val">{selected.shops?.name ?? '—'}</span></div>
                    <div className="detail-row"><span className="detail-row-label">Customer</span><span className="detail-row-val">{selected.profiles?.name ?? '—'}</span></div>
                    <div className="detail-row"><span className="detail-row-label">Total</span><span className="detail-row-val">{selected.total?.toLocaleString()} CFA</span></div>
                    <div className="detail-row"><span className="detail-row-label">Payment</span><span className="detail-row-val">{selected.payment_method}</span></div>
                    <div className="detail-row"><span className="detail-row-label">Address</span><span className="detail-row-val">{selected.delivery_address}</span></div>
                    {selected.notes && (
                      <div className="detail-row"><span className="detail-row-label">Notes</span><span className="detail-row-val">{selected.notes}</span></div>
                    )}
                  </>
                )}
              </div>

              {mode === 'orders' && ['ready', 'assigned', 'in_delivery', 'completed'].includes(selected.status) && (
                <div className="detail-section">
                  <div className="detail-section-title">Delivery Verification</div>
                  <div className="detail-row">
                    <span className="detail-row-label">Delivery code</span>
                    <span className="detail-row-val">{selected.delivery_code}</span>
                  </div>
                  {selected.verification_method && (
                    <div className="detail-row">
                      <span className="detail-row-label">Verified via</span>
                      <span className="detail-row-val">{selected.verification_method === 'qr' ? 'QR scan' : '4-digit code'}</span>
                    </div>
                  )}
                  <div className="detail-row">
                    <span className="detail-row-label">Shop handoff photo</span>
                    <span className="detail-row-val">
                      {readyProofUrl ? (
                        <a href={readyProofUrl} target="_blank" rel="noreferrer">View photo →</a>
                      ) : selected.ready_photo_url ? 'Loading…' : 'Not uploaded'}
                    </span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-row-label">Driver pickup photo</span>
                    <span className="detail-row-val">
                      {proofUrl ? (
                        <a href={proofUrl} target="_blank" rel="noreferrer">View photo →</a>
                      ) : selected.pickup_photo_url ? 'Loading…' : 'Not uploaded'}
                    </span>
                  </div>
                </div>
              )}

              <div className="detail-section">
                <div className="detail-section-title">Progress</div>
                <div className="timeline">
                  {steps.map((step) => {
                    const currentIdx = steps.indexOf(selected.status);
                    const stepIdx = steps.indexOf(step);
                    const done = currentIdx >= 0 && stepIdx < currentIdx;
                    const active = step === selected.status;
                    return (
                      <div key={step} className="timeline-item">
                        <div className={`timeline-dot ${done ? 'done' : active ? 'active' : ''}`}>{done ? '✓' : ''}</div>
                        <div className="timeline-content">
                          <div className="timeline-label">{step.replace('_', ' ')}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
