import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { StatsCard } from '../../components/ui/StatsCard';
import { LineChart } from '../../components/charts/LineChart';
import { BarChart } from '../../components/charts/BarChart';
import { SkeletonKpiGrid, SkeletonCard } from '../../components/ui/Skeleton';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { DateRangePicker, DateRange, daysAgoISO, todayISO, eachDay } from '../../components/ui/DateRangePicker';

function fmtCFA(v: number) { return `${Math.round(v).toLocaleString()} CFA`; }

export default function AdminFinance() {
  const [tab, setTab] = useState<'overview' | 'drivers' | 'reports'>('overview');
  const [range, setRange] = useState<DateRange>({ from: daysAgoISO(13), to: todayISO() });
  const [summary, setSummary] = useState<any>(null);
  const [revenueSeries, setRevenueSeries] = useState<{ label: string; value: number }[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      // Range bounds (inclusive of the whole "to" day)
      const fromIso = range.from + 'T00:00:00';
      const toIso = range.to + 'T23:59:59';

      const [
        { data: rides },
        { data: orders },
        { data: wallets },
        { data: driverList },
      ] = await Promise.all([
        supabase.from('rides').select('fare, status, created_at').eq('status', 'completed').gte('created_at', fromIso).lte('created_at', toIso),
        supabase.from('orders').select('total, status, created_at').eq('status', 'completed').gte('created_at', fromIso).lte('created_at', toIso),
        supabase.from('profiles').select('wallet_balance').eq('role', 'customer'),
        supabase.from('drivers').select('id, earnings_total, total_trips, cancel_rate, rating, profiles(name, status)').order('earnings_total', { ascending: false }).limit(10),
      ]);

      const rideRevenue  = (rides  ?? []).reduce((s: number, r: any) => s + r.fare,  0);
      const orderRevenue = (orders ?? []).reduce((s: number, o: any) => s + o.total, 0);
      const walletTotal  = (wallets ?? []).reduce((s: number, p: any) => s + p.wallet_balance, 0);
      const driverPayouts = (driverList ?? []).reduce((s: number, d: any) => s + d.earnings_total * 0.85, 0);

      // Per-day revenue aggregation across the selected range
      const days = eachDay(range);
      const byDay: Record<string, number> = {};
      days.forEach(d => { byDay[d.iso] = 0; });
      [...(rides ?? []).map((r: any) => ({ amt: r.fare, at: r.created_at })),
       ...(orders ?? []).map((o: any) => ({ amt: o.total, at: o.created_at }))]
        .forEach(({ amt, at }) => {
          const key = (at as string).slice(0, 10);
          if (key in byDay) byDay[key] += amt;
        });
      setRevenueSeries(days.map(d => ({ label: d.label, value: byDay[d.iso] })));

      setSummary({ rideRevenue, orderRevenue, totalRevenue: rideRevenue + orderRevenue, walletTotal, driverPayouts });
      setDrivers(driverList ?? []);
      setLoading(false);
    }
    load();
  }, [range]);

  const driverChartData = drivers.slice(0, 6).map(d => ({ label: (d.profiles?.name ?? 'Driver').split(' ')[0], value: d.earnings_total }));

  function exportCSV() {
    const rows = [['Driver', 'Trips', 'Earnings', 'Cancel Rate', 'Rating']];
    drivers.forEach(d => rows.push([d.profiles?.name ?? '', d.total_trips, fmtCFA(d.earnings_total), `${d.cancel_rate}%`, d.rating]));
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `motorush-finance-${range.from}_${range.to}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Finance &amp; Reports</div>
          <div className="page-subtitle">Revenue, payouts and reports for the selected period</div>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={exportCSV}>⬇ Export CSV</button>
        </div>
      </div>

      {/* Date range filter */}
      <div className="finance-range-bar">
        <DateRangePicker value={range} onChange={setRange} />
      </div>

      <div className="admin-tabs">
        {(['overview', 'drivers', 'reports'] as const).map(t => (
          <button key={t} type="button" className={`admin-tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {t === 'overview' ? '📊 Overview' : t === 'drivers' ? '🏍️ Driver Earnings' : '📋 Reports'}
          </button>
        ))}
      </div>

      {loading ? (
        <div>
          <SkeletonKpiGrid count={4} />
          <div className="finance-tab-chart"><SkeletonCard height={220} /></div>
        </div>
      ) : tab === 'overview' ? (
        <div>
          <div className="stats-grid">
            <StatsCard label="Total Revenue"      value={fmtCFA(summary.totalRevenue)}  icon="💰" color="primary" sub={`${range.from} → ${range.to}`} />
            <StatsCard label="Ride Revenue"       value={fmtCFA(summary.rideRevenue)}   icon="🏍️" color="accent"  />
            <StatsCard label="Order Revenue"      value={fmtCFA(summary.orderRevenue)}  icon="🛒" color="warning" />
            <StatsCard label="User Wallets"       value={fmtCFA(summary.walletTotal)}   icon="💳" color="info"    />
            <StatsCard label="Driver Payouts Due" value={fmtCFA(summary.driverPayouts)} icon="💸" color="danger"  />
          </div>
          <div className="chart-card">
            <div className="chart-card-header">
              <div className="chart-card-title">Revenue per day</div>
            </div>
            {revenueSeries.length >= 2
              ? <LineChart data={revenueSeries} color="var(--primary)" height={240} formatValue={fmtCFA} />
              : <BarChart data={revenueSeries} color="var(--primary)" height={240} formatValue={fmtCFA} />}
          </div>
        </div>
      ) : tab === 'drivers' ? (
        <div>
          <div className="chart-card finance-tab-chart">
            <div className="chart-card-header"><div className="chart-card-title">Top driver earnings (all-time)</div></div>
            <BarChart data={driverChartData} color="var(--primary)" height={200} formatValue={fmtCFA} />
          </div>
          <div className="chart-card">
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Driver</th><th>Trips</th><th>Total Earnings</th><th>Cancel %</th><th>Rating</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {drivers.map(d => (
                    <tr key={d.id}>
                      <td>
                        <div className="driver-name-cell">
                          <Avatar name={d.profiles?.name ?? 'D'} size="sm" />
                          <strong>{d.profiles?.name ?? '—'}</strong>
                        </div>
                      </td>
                      <td>{d.total_trips}</td>
                      <td className="td-bold">{fmtCFA(d.earnings_total)}</td>
                      <td>{d.cancel_rate}%</td>
                      <td>⭐ {Number(d.rating).toFixed(1)}</td>
                      <td><Badge status={d.profiles?.status ?? 'active'}>{d.profiles?.status ?? 'active'}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="card card-body">
          <div className="reports-list">
            {[
              { label: `Period`,             val: `${range.from} → ${range.to}` },
              { label: 'Revenue by type',    val: `Rides: ${fmtCFA(summary.rideRevenue)} · Orders: ${fmtCFA(summary.orderRevenue)}` },
              { label: 'Total revenue',      val: fmtCFA(summary.totalRevenue) },
              { label: 'Driver payouts due', val: fmtCFA(summary.driverPayouts) },
              { label: 'Platform net',       val: fmtCFA(summary.totalRevenue - summary.driverPayouts) },
            ].map(item => (
              <div key={item.label} className="detail-row">
                <div className="detail-row-label">{item.label}</div>
                <div className="detail-row-val">{item.val}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
