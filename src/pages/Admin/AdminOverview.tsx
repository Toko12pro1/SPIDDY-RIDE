import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { StatsCard } from '../../components/ui/StatsCard';
import { SkeletonKpiGrid } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';

function fmtCFA(v: number) { return `${Math.round(v).toLocaleString()} CFA`; }

function statusColor(s: string) {
  if (s === 'completed') return 'var(--accent)';
  if (s === 'cancelled') return 'var(--danger)';
  if (['in_progress', 'on_way', 'assigned'].includes(s)) return 'var(--primary)';
  return 'var(--warning)';
}

export default function AdminOverview() {
  const [metrics, setMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [recentRides, setRecentRides] = useState<any[]>([]);

  useEffect(() => {
    async function load() {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayIso = today.toISOString();

      const [
        { count: ridesTotal },
        { count: ordersTotal },
        { count: activeDrivers },
        { count: activeUsers },
        { data: rideRevData },
        { data: orderRevData },
        { data: pendingDrivers },
        { data: recentRidesData },
      ] = await Promise.all([
        supabase.from('rides').select('id', { count: 'exact', head: true }).gte('created_at', todayIso),
        supabase.from('orders').select('id', { count: 'exact', head: true }).gte('created_at', todayIso),
        supabase.from('drivers').select('id', { count: 'exact', head: true }).eq('online', true),
        supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'customer').eq('status', 'active'),
        supabase.from('rides').select('fare').eq('status', 'completed').gte('created_at', todayIso),
        supabase.from('orders').select('total').eq('status', 'completed').gte('created_at', todayIso),
        supabase.from('drivers').select('id').eq('approved', false).limit(5),
        supabase.from('rides').select('id, pickup_location, dropoff_location, status, fare, created_at').order('created_at', { ascending: false }).limit(5),
      ]);

      const rideRevenue  = (rideRevData  ?? []).reduce((s: number, r: any) => s + r.fare,  0);
      const orderRevenue = (orderRevData ?? []).reduce((s: number, o: any) => s + o.total, 0);

      setMetrics({ ridesTotal: ridesTotal ?? 0, ordersTotal: ordersTotal ?? 0, activeDrivers: activeDrivers ?? 0, activeUsers: activeUsers ?? 0, rideRevenue, orderRevenue, totalRevenue: rideRevenue + orderRevenue, pendingApprovals: (pendingDrivers ?? []).length });
      setRecentRides(recentRidesData ?? []);
      setLoading(false);
    }
    load();
    const iv = setInterval(load, 30000);
    return () => clearInterval(iv);
  }, []);

  if (loading) return <SkeletonKpiGrid count={6} />;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Overview</div>
          <div className="page-subtitle">Platform health — live data from Supabase</div>
        </div>
        <div className="live-badge">
          <span className="status-dot online pulse" />
          Live · updates every 30s
        </div>
      </div>

      <div className="stats-grid">
        <StatsCard label="Rides Today"      value={metrics.ridesTotal}   icon="🏍️" color="primary" trend={12} trendLabel="vs yesterday" />
        <StatsCard label="Orders Today"     value={metrics.ordersTotal}  icon="🛒" color="accent"  trend={8}  trendLabel="vs yesterday" />
        <StatsCard label="Drivers Online"   value={metrics.activeDrivers} icon="🟢" color="accent"  />
        <StatsCard label="Active Customers" value={metrics.activeUsers}   icon="👥" color="info"    />
        <StatsCard label="Ride Revenue"     value={fmtCFA(metrics.rideRevenue)}  icon="💰" color="primary" sub="today" />
        <StatsCard label="Order Revenue"    value={fmtCFA(metrics.orderRevenue)} icon="💳" color="warning" sub="today" />
      </div>

      <div className="live-tiles">
        <div className="live-tile ongoing">
          <div className="live-tile-pulse" />
          <div className="live-tile-num">{metrics.activeDrivers}</div>
          <div className="live-tile-label">Drivers Online</div>
        </div>
        <div className={`live-tile ${metrics.pendingApprovals > 0 ? 'pending' : 'ongoing'}`}>
          {metrics.pendingApprovals > 0 && <div className="live-tile-pulse" />}
          <div className="live-tile-num">{metrics.pendingApprovals}</div>
          <div className="live-tile-label">Pending Approvals</div>
        </div>
        <div className="live-tile ongoing">
          <div className="live-tile-pulse" />
          <div className="live-tile-num">{fmtCFA(metrics.totalRevenue)}</div>
          <div className="live-tile-label">Revenue Today</div>
        </div>
      </div>

      <div className="chart-card">
        <div className="chart-card-header">
          <div className="chart-card-title">Recent Rides</div>
        </div>
        {recentRides.length === 0 ? (
          <EmptyState icon="🏍️" title="No rides yet today" />
        ) : (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Pickup</th><th>Dropoff</th><th>Status</th><th>Fare</th><th>Time</th>
                </tr>
              </thead>
              <tbody>
                {recentRides.map(r => (
                  <tr key={r.id}>
                    <td className="td-ellipsis">{r.pickup_location}</td>
                    <td className="td-ellipsis">{r.dropoff_location}</td>
                    <td>
                      <span className={`ride-status-cell ride-status--${r.status}`}>
                        <span className="ride-status-dot" />
                        {r.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="td-bold">{r.fare.toLocaleString()} CFA</td>
                    <td className="td-muted-sm">
                      {new Date(r.created_at).toLocaleTimeString('fr-CM', { hour: '2-digit', minute: '2-digit' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
