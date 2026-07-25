import React, { useEffect, useState } from 'react';
import {
  getAllProfiles, getAllDrivers, getAllShops,
  suspendProfile, unsuspendProfile,
  approveDriver, rejectDriver,
  suspendShop, unsuspendShop,
  adjustWallet, getWalletTransactionsFor, getViolations,
} from '../../services/admin.service';
import { Profile, DriverRecord, Shop } from '../../types/database.types';
import { Avatar } from '../../components/ui/Avatar';
import { Badge, StatusBadge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { useToast } from '../../components/ui/Toast';

type Tab = 'customers' | 'drivers' | 'shops';

export default function AdminUsers() {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('customers');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [customers, setCustomers] = useState<Profile[]>([]);
  const [drivers, setDrivers] = useState<DriverRecord[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [driverNames, setDriverNames] = useState<Record<string, { name: string; email: string; status: string }>>({});

  const [selected, setSelected] = useState<{ type: Tab; id: string } | null>(null);
  const [reason, setReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const [walletTx, setWalletTx] = useState<any[]>([]);
  const [violations, setViolations] = useState<any[]>([]);
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustLoading, setAdjustLoading] = useState(false);

  useEffect(() => {
    if (!selected) { setWalletTx([]); setViolations([]); return; }
    getViolations(selected.id).then(({ violations: v }) => setViolations(v));
    if (selected.type === 'customers') {
      getWalletTransactionsFor(selected.id).then(({ transactions }) => setWalletTx(transactions));
    } else {
      setWalletTx([]);
    }
  }, [selected]);

  async function doAdjustWallet(profileId: string, sign: 1 | -1) {
    const amt = Number(adjustAmount);
    if (!amt || amt <= 0) { toast('Enter a valid amount.', 'warning'); return; }
    setAdjustLoading(true);
    const { error } = await adjustWallet(profileId, amt * sign, adjustNote.trim());
    setAdjustLoading(false);
    if (error) { toast(error, 'error'); return; }
    toast(sign > 0 ? 'Wallet credited.' : 'Wallet debited.', 'success');
    setAdjustAmount(''); setAdjustNote('');
    await loadAll();
    const { transactions } = await getWalletTransactionsFor(profileId);
    setWalletTx(transactions);
  }

  async function loadAll() {
    setLoading(true);
    const [{ profiles }, { drivers: drv }, { shops: shp }, { profiles: driverProfiles }] = await Promise.all([
      getAllProfiles('customer'),
      getAllDrivers(),
      getAllShops(),
      getAllProfiles('driver'),
    ]);
    setCustomers(profiles);
    setShops(shp);
    const nameMap: Record<string, { name: string; email: string; status: string }> = {};
    driverProfiles.forEach(p => { nameMap[p.id] = { name: p.name, email: p.email, status: p.status }; });
    setDriverNames(nameMap);
    setDrivers(drv);
    setLoading(false);
  }

  useEffect(() => { loadAll(); }, []);

  const STATUS_OPTIONS = ['all', 'active', 'pending', 'suspended', 'rejected'];

  async function doSuspend(id: string) {
    if (tab !== 'shops' && !reason.trim()) { toast('Enter a suspension reason.', 'warning'); return; }
    setActionLoading(true);
    if (tab === 'shops') await suspendShop(id);
    else await suspendProfile(id, reason.trim());
    toast('Suspended.', 'success');
    setReason(''); setSelected(null); await loadAll(); setActionLoading(false);
  }
  async function doUnsuspend(id: string) {
    setActionLoading(true);
    if (tab === 'shops') await unsuspendShop(id);
    else await unsuspendProfile(id);
    toast('Reactivated.', 'success');
    setSelected(null); await loadAll(); setActionLoading(false);
  }
  async function doApproveDriver(id: string) {
    setActionLoading(true);
    await approveDriver(id);
    toast('Driver approved.', 'success');
    setSelected(null); await loadAll(); setActionLoading(false);
  }
  async function doRejectDriver(id: string) {
    if (!reason.trim()) { toast('Enter a rejection reason.', 'warning'); return; }
    setActionLoading(true);
    await rejectDriver(id, reason.trim());
    toast('Driver rejected.', 'success');
    setReason(''); setSelected(null); await loadAll(); setActionLoading(false);
  }

  const filteredCustomers = customers.filter(c =>
    (statusFilter === 'all' || c.status === statusFilter) &&
    (c.name.toLowerCase().includes(search.toLowerCase()) || c.email.toLowerCase().includes(search.toLowerCase()))
  );
  const filteredShops = shops.filter(s =>
    (statusFilter === 'all' || s.status === statusFilter) &&
    s.name.toLowerCase().includes(search.toLowerCase())
  );
  const filteredDrivers = drivers.filter(d => {
    const st = driverNames[d.id]?.status ?? 'active';
    return (statusFilter === 'all' || st === statusFilter) &&
      (driverNames[d.id]?.name ?? '').toLowerCase().includes(search.toLowerCase());
  });

  const pendingDrivers = drivers.filter(d => !d.approved);

  function renderDetail() {
    if (!selected) return null;
    let title = ''; let body: React.ReactNode = null; let footer: React.ReactNode = null;

    if (selected.type === 'customers') {
      const c = customers.find(x => x.id === selected.id);
      if (!c) return null;
      title = c.name;
      body = (
        <>
          <div className="detail-section">
            <div className="detail-section-title">Profile</div>
            <div className="detail-row"><span className="detail-row-label">Email</span><span className="detail-row-val">{c.email}</span></div>
            <div className="detail-row"><span className="detail-row-label">Phone</span><span className="detail-row-val">{c.phone ?? '—'}</span></div>
            <div className="detail-row"><span className="detail-row-label">Type</span><span className="detail-row-val">{c.profileType}</span></div>
            <div className="detail-row"><span className="detail-row-label">Status</span><span className="detail-row-val"><StatusBadge status={c.status} /></span></div>
            <div className="detail-row"><span className="detail-row-label">Wallet</span><span className="detail-row-val">{c.walletBalance.toLocaleString()} CFA</span></div>
            <div className="detail-row"><span className="detail-row-label">Total rides</span><span className="detail-row-val">{c.totalRides}</span></div>
            <div className="detail-row"><span className="detail-row-label">Rating</span><span className="detail-row-val">⭐ {Number(c.rating).toFixed(1)}</span></div>
          </div>
          <div className="detail-section">
            <div className="detail-section-title">Wallet</div>
            <div className="wallet-adjust-form">
              <input
                type="number"
                min="1"
                className="admin-input"
                placeholder="Amount (CFA)"
                value={adjustAmount}
                onChange={e => setAdjustAmount(e.target.value)}
              />
              <input
                type="text"
                className="admin-input"
                placeholder="Note (e.g. MoMo transfer ref)"
                value={adjustNote}
                onChange={e => setAdjustNote(e.target.value)}
              />
              <div className="wallet-adjust-actions">
                <button type="button" className="btn btn-accent btn-sm" disabled={adjustLoading} onClick={() => doAdjustWallet(c.id, 1)}>+ Credit</button>
                <button type="button" className="btn btn-danger btn-sm" disabled={adjustLoading} onClick={() => doAdjustWallet(c.id, -1)}>− Debit</button>
              </div>
            </div>
            {walletTx.length > 0 && (
              <div className="wallet-tx-list">
                {walletTx.slice(0, 8).map((t: any) => (
                  <div key={t.id} className="wallet-tx-row">
                    <span className="wallet-tx-note">{t.note || t.type}</span>
                    <span className={t.amount >= 0 ? 'wallet-tx-amount-credit' : 'wallet-tx-amount-debit'}>
                      {t.amount >= 0 ? '+' : ''}{Number(t.amount).toLocaleString()} CFA
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          {violations.length > 0 && (
            <div className="detail-section">
              <div className="detail-section-title">Violation History</div>
              {violations.map((v: any) => (
                <div key={v.id} className="violation-item">
                  <div>
                    <div className="violation-reason">[{v.type}] {v.reason}</div>
                    <div className="violation-date">{new Date(v.created_at).toLocaleDateString('fr-CM')}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {c.status !== 'suspended' && (
            <div className="detail-section">
              <div className="detail-section-title">Suspend customer</div>
              <textarea className="admin-textarea" value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason for suspension" rows={2} />
            </div>
          )}
        </>
      );
      footer = c.status === 'suspended'
        ? <button type="button" className="btn btn-accent" disabled={actionLoading} onClick={() => doUnsuspend(c.id)}>{actionLoading ? <Spinner size="sm" white /> : '✓ Reactivate'}</button>
        : <button type="button" className="btn btn-danger" disabled={actionLoading} onClick={() => doSuspend(c.id)}>{actionLoading ? <Spinner size="sm" white /> : '🚫 Suspend'}</button>;
    }

    if (selected.type === 'drivers') {
      const d = drivers.find(x => x.id === selected.id);
      const p = driverNames[selected.id];
      if (!d) return null;
      const st = p?.status ?? 'active';
      title = p?.name ?? 'Driver';
      body = (
        <>
          <div className="detail-section">
            <div className="detail-section-title">Driver</div>
            <div className="detail-row"><span className="detail-row-label">Email</span><span className="detail-row-val">{p?.email ?? '—'}</span></div>
            <div className="detail-row"><span className="detail-row-label">Bike</span><span className="detail-row-val">{d.bikeType ?? '—'}</span></div>
            <div className="detail-row"><span className="detail-row-label">Plate</span><span className="detail-row-val">{d.plateNumber ?? '—'}</span></div>
            <div className="detail-row"><span className="detail-row-label">Approved</span><span className="detail-row-val">{d.approved ? <Badge variant="accent">Yes</Badge> : <Badge variant="warning">Pending</Badge>}</span></div>
            <div className="detail-row"><span className="detail-row-label">Status</span><span className="detail-row-val"><StatusBadge status={st} /></span></div>
            <div className="detail-row"><span className="detail-row-label">Total trips</span><span className="detail-row-val">{d.totalTrips}</span></div>
            <div className="detail-row"><span className="detail-row-label">Earnings</span><span className="detail-row-val">{d.earningsTotal.toLocaleString()} CFA</span></div>
            <div className="detail-row"><span className="detail-row-label">Rating</span><span className="detail-row-val">⭐ {Number(d.rating).toFixed(1)}</span></div>
          </div>
          {violations.length > 0 && (
            <div className="detail-section">
              <div className="detail-section-title">Violation History</div>
              {violations.map((v: any) => (
                <div key={v.id} className="violation-item">
                  <div>
                    <div className="violation-reason">[{v.type}] {v.reason}</div>
                    <div className="violation-date">{new Date(v.created_at).toLocaleDateString('fr-CM')}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {(!d.approved || st !== 'suspended') && (
            <div className="detail-section">
              <div className="detail-section-title">{!d.approved ? 'Rejection reason' : 'Suspension reason'}</div>
              <textarea className="admin-textarea" value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason" rows={2} />
            </div>
          )}
        </>
      );
      footer = (
        <>
          {!d.approved && <button type="button" className="btn btn-accent" disabled={actionLoading} onClick={() => doApproveDriver(d.id)}>{actionLoading ? <Spinner size="sm" white /> : '✓ Approve'}</button>}
          {!d.approved && <button type="button" className="btn btn-danger" disabled={actionLoading} onClick={() => doRejectDriver(d.id)}>✕ Reject</button>}
          {d.approved && st !== 'suspended' && <button type="button" className="btn btn-danger" disabled={actionLoading} onClick={() => doSuspend(d.id)}>🚫 Suspend</button>}
          {st === 'suspended' && <button type="button" className="btn btn-accent" disabled={actionLoading} onClick={() => doUnsuspend(d.id)}>✓ Reactivate</button>}
        </>
      );
    }

    if (selected.type === 'shops') {
      const s = shops.find(x => x.id === selected.id);
      if (!s) return null;
      title = s.name;
      body = (
        <div className="detail-section">
          <div className="detail-section-title">Shop</div>
          <div className="detail-row"><span className="detail-row-label">Category</span><span className="detail-row-val">{s.category}</span></div>
          <div className="detail-row"><span className="detail-row-label">Zone</span><span className="detail-row-val">{s.zone}</span></div>
          <div className="detail-row"><span className="detail-row-label">Status</span><span className="detail-row-val"><StatusBadge status={s.status} /></span></div>
          <div className="detail-row"><span className="detail-row-label">Rating</span><span className="detail-row-val">⭐ {Number(s.rating).toFixed(1)}</span></div>
        </div>
      );
      footer = s.status === 'suspended'
        ? <button type="button" className="btn btn-accent" disabled={actionLoading} onClick={() => doUnsuspend(s.id)}>✓ Reactivate</button>
        : <button type="button" className="btn btn-danger" disabled={actionLoading} onClick={() => doSuspend(s.id)}>🚫 Suspend</button>;
    }

    return (
      <>
        <div className="sidebar-overlay visible" onClick={() => { setSelected(null); setReason(''); }} />
        <div className="detail-drawer">
          <div className="detail-header">
            <Avatar name={title} size="md" />
            <div className="detail-title">{title}</div>
            <button type="button" className="detail-close" onClick={() => { setSelected(null); setReason(''); }}>×</button>
          </div>
          <div className="detail-body">{body}</div>
          <div className="detail-footer">{footer}</div>
        </div>
      </>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Users &amp; Drivers</div>
          <div className="page-subtitle">Manage customers, drivers and shops</div>
        </div>
        {pendingDrivers.length > 0 && <Badge variant="warning">{pendingDrivers.length} drivers pending</Badge>}
      </div>

      <div className="admin-tabs">
        <button type="button" className={`admin-tab ${tab === 'customers' ? 'active' : ''}`} onClick={() => { setTab('customers'); setStatusFilter('all'); }}>👥 Customers ({customers.length})</button>
        <button type="button" className={`admin-tab ${tab === 'drivers' ? 'active' : ''}`} onClick={() => { setTab('drivers'); setStatusFilter('all'); }}>🏍️ Drivers ({drivers.length})</button>
        <button type="button" className={`admin-tab ${tab === 'shops' ? 'active' : ''}`} onClick={() => { setTab('shops'); setStatusFilter('all'); }}>🏪 Shops ({shops.length})</button>
      </div>

      <div className="filter-bar">
        <div className="filter-search">
          <span>🔍</span>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder={`Search ${tab}…`} aria-label="Search" />
        </div>
        <div className="filter-chips">
          {STATUS_OPTIONS.map(s => (
            <button key={s} type="button" className={`filter-chip ${statusFilter === s ? 'active' : ''}`} onClick={() => setStatusFilter(s)}>
              {s === 'all' ? 'All' : s}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="loading-center"><Spinner size="lg" /></div>
      ) : (
        <>
          {tab === 'customers' && (
            filteredCustomers.length === 0
              ? <EmptyState icon="👥" title="No customers" description="Customer accounts will appear here once people sign up." />
              : <div className="entity-grid">
                  {filteredCustomers.map(c => (
                    <div key={c.id} className={`entity-card ${selected?.id === c.id ? 'selected' : ''}`} onClick={() => setSelected({ type: 'customers', id: c.id })}>
                      <div className="entity-header">
                        <Avatar name={c.name} size="md" />
                        <div className="entity-info">
                          <div className="entity-name">{c.name}</div>
                          <div className="entity-sub">{c.email}</div>
                        </div>
                        <StatusBadge status={c.status} />
                      </div>
                      <div className="entity-stats">
                        <div className="entity-stat"><div className="entity-stat-val">{c.totalRides}</div><div className="entity-stat-label">Rides</div></div>
                        <div className="entity-stat"><div className="entity-stat-val">⭐{Number(c.rating).toFixed(1)}</div><div className="entity-stat-label">Rating</div></div>
                        <div className="entity-stat"><div className="entity-stat-val">{(c.walletBalance/1000).toFixed(0)}k</div><div className="entity-stat-label">Wallet</div></div>
                      </div>
                    </div>
                  ))}
                </div>
          )}

          {tab === 'drivers' && (
            filteredDrivers.length === 0
              ? <EmptyState icon="🏍️" title="No drivers" description="Driver applications will appear here." />
              : <div className="entity-grid">
                  {filteredDrivers.map(d => (
                    <div key={d.id} className={`entity-card ${selected?.id === d.id ? 'selected' : ''}`} onClick={() => setSelected({ type: 'drivers', id: d.id })}>
                      <div className="entity-header">
                        <Avatar name={driverNames[d.id]?.name ?? 'D'} size="md" />
                        <div className="entity-info">
                          <div className="entity-name">{driverNames[d.id]?.name ?? 'Driver'}</div>
                          <div className="entity-sub">{d.bikeType ?? 'No bike info'}</div>
                        </div>
                        {d.approved ? <StatusBadge status={driverNames[d.id]?.status ?? 'active'} /> : <Badge variant="warning">Pending</Badge>}
                      </div>
                      <div className="entity-stats">
                        <div className="entity-stat"><div className="entity-stat-val">{d.totalTrips}</div><div className="entity-stat-label">Trips</div></div>
                        <div className="entity-stat"><div className="entity-stat-val">⭐{Number(d.rating).toFixed(1)}</div><div className="entity-stat-label">Rating</div></div>
                        <div className="entity-stat"><div className="entity-stat-val">{(d.earningsTotal/1000).toFixed(0)}k</div><div className="entity-stat-label">Earned</div></div>
                      </div>
                    </div>
                  ))}
                </div>
          )}

          {tab === 'shops' && (
            filteredShops.length === 0
              ? <EmptyState icon="🏪" title="No shops" description="Affiliated shops will appear here." />
              : <div className="entity-grid">
                  {filteredShops.map(s => (
                    <div key={s.id} className={`entity-card ${selected?.id === s.id ? 'selected' : ''}`} onClick={() => setSelected({ type: 'shops', id: s.id })}>
                      <div className="entity-header">
                        <div className="shop-logo-sm">{s.logo}</div>
                        <div className="entity-info">
                          <div className="entity-name">{s.name}</div>
                          <div className="entity-sub">{s.category} · {s.zone}</div>
                        </div>
                        <StatusBadge status={s.status} />
                      </div>
                      <div className="entity-stats">
                        <div className="entity-stat"><div className="entity-stat-val">⭐{Number(s.rating).toFixed(1)}</div><div className="entity-stat-label">Rating</div></div>
                      </div>
                    </div>
                  ))}
                </div>
          )}
        </>
      )}

      {renderDetail()}
    </div>
  );
}
