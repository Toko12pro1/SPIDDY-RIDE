import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { StatsCard } from '../../components/ui/StatsCard';
import { LineChart } from '../../components/charts/LineChart';
import { BarChart } from '../../components/charts/BarChart';
import { DonutChart } from '../../components/charts/DonutChart';
import { SkeletonKpiGrid, SkeletonCard } from '../../components/ui/Skeleton';
import { DateRangePicker, DateRange, daysAgoISO, todayISO, eachDay } from '../../components/ui/DateRangePicker';

function fmtCFA(v: number) { return `${Math.round(v).toLocaleString()} CFA`; }

export default function AdminAnalytics() {
  const [range, setRange] = useState<DateRange>({ from: daysAgoISO(29), to: todayISO() });
  const [loading, setLoading] = useState(true);
  const [revenueSeries, setRevenueSeries] = useState<{ label: string; value: number }[]>([]);
  const [ridesSeries, setRidesSeries] = useState<{ label: string; value: number }[]>([]);
  const [usersSeries, setUsersSeries] = useState<{ label: string; value: number }[]>([]);
  const [totals, setTotals] = useState({ revenue: 0, rides: 0, orders: 0, newUsers: 0 });
  const [zoneData, setZoneData] = useState<{ label: string; value: number; color: string }[]>([]);
  const [typeData, setTypeData] = useState<{ label: string; value: number; color: string }[]>([]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const fromIso = range.from + 'T00:00:00';
      const toIso = range.to + 'T23:59:59';

      const [
        { data: rides },
        { data: orders },
        { data: profiles },
      ] = await Promise.all([
        supabase.from('rides').select('fare, status, zone, type, created_at').gte('created_at', fromIso).lte('created_at', toIso),
        supabase.from('orders').select('total, status, created_at').gte('created_at', fromIso).lte('created_at', toIso),
        supabase.from('profiles').select('created_at').eq('role', 'customer').gte('created_at', fromIso).lte('created_at', toIso),
      ]);

      const days = eachDay(range);
      const rev: Record<string, number> = {};
      const rideCount: Record<string, number> = {};
      const userCount: Record<string, number> = {};
      days.forEach(d => { rev[d.iso] = 0; rideCount[d.iso] = 0; userCount[d.iso] = 0; });

      (rides ?? []).forEach((r: any) => {
        const k = r.created_at.slice(0, 10);
        if (k in rideCount) rideCount[k] += 1;
        if (r.status === 'completed' && k in rev) rev[k] += r.fare;
      });
      (orders ?? []).forEach((o: any) => {
        const k = o.created_at.slice(0, 10);
        if (o.status === 'completed' && k in rev) rev[k] += o.total;
      });
      (profiles ?? []).forEach((p: any) => {
        const k = p.created_at.slice(0, 10);
        if (k in userCount) userCount[k] += 1;
      });

      setRevenueSeries(days.map(d => ({ label: d.label, value: rev[d.iso] })));
      setRidesSeries(days.map(d => ({ label: d.label, value: rideCount[d.iso] })));
      setUsersSeries(days.map(d => ({ label: d.label, value: userCount[d.iso] })));

      const totalRevenue = Object.values(rev).reduce((s, v) => s + v, 0);
      setTotals({
        revenue: totalRevenue,
        rides: (rides ?? []).length,
        orders: (orders ?? []).length,
        newUsers: (profiles ?? []).length,
      });

      // Zone distribution (from rides in range)
      const zoneCounts: Record<string, number> = {};
      (rides ?? []).forEach((r: any) => { zoneCounts[r.zone] = (zoneCounts[r.zone] ?? 0) + 1; });
      const zoneColors = ['var(--primary)', 'var(--accent)', 'var(--warning)', 'var(--info)', 'var(--danger)'];
      setZoneData(Object.entries(zoneCounts).map(([label, value], i) => ({ label, value, color: zoneColors[i % zoneColors.length] })));

      // Ride type distribution
      const typeCounts: Record<string, number> = {};
      (rides ?? []).forEach((r: any) => { typeCounts[r.type] = (typeCounts[r.type] ?? 0) + 1; });
      const typeColorMap: Record<string, string> = { normal: 'var(--primary)', cheap: 'var(--accent)', parcel: 'var(--warning)' };
      setTypeData(Object.entries(typeCounts).map(([label, value]) => ({
        label: label === 'normal' ? 'Normal Ride' : label === 'cheap' ? 'Cheap Ride' : label,
        value,
        color: typeColorMap[label] ?? 'var(--slate-400)',
      })));

      setLoading(false);
    }
    load();
  }, [range]);

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Analytics</div>
          <div className="page-subtitle">Revenue, ride volume &amp; growth for the selected period</div>
        </div>
      </div>

      <div className="finance-range-bar">
        <DateRangePicker value={range} onChange={setRange} />
      </div>

      {loading ? <SkeletonKpiGrid count={4} /> : (
        <div className="stats-grid">
          <StatsCard label="Revenue"   value={fmtCFA(totals.revenue)} icon="💰" color="primary" sparkData={revenueSeries.slice(-7).map(d => d.value)} />
          <StatsCard label="Rides"     value={totals.rides}           icon="🏍️" color="accent"  sparkData={ridesSeries.slice(-7).map(d => d.value)} />
          <StatsCard label="Orders"    value={totals.orders}          icon="🛒" color="warning" />
          <StatsCard label="New Users" value={totals.newUsers}        icon="👥" color="info"    sparkData={usersSeries.slice(-7).map(d => d.value)} />
        </div>
      )}

      {!loading && (
        <>
          <div className="grid-2 analytics-charts-grid">
            <div className="chart-card">
              <div className="chart-card-header"><div className="chart-card-title">Revenue per day</div></div>
              <LineChart data={revenueSeries} color="var(--primary)" height={220} formatValue={fmtCFA} />
            </div>
            <div className="chart-card">
              <div className="chart-card-header"><div className="chart-card-title">Rides per day</div></div>
              <BarChart data={ridesSeries} color="var(--accent)" height={220} />
            </div>
          </div>

          <div className="grid-2 analytics-charts-grid">
            <div className="chart-card">
              <div className="chart-card-header"><div className="chart-card-title">New users per day</div></div>
              <LineChart data={usersSeries} color="var(--warning)" height={200} />
            </div>
            <div className="chart-card">
              <div className="chart-card-header"><div className="chart-card-title">Rides by zone</div></div>
              {zoneData.length > 0
                ? <DonutChart data={zoneData} size={150} thickness={28} centerLabel="Zones" centerValue={String(zoneData.length)} />
                : <div className="loading-center">No ride data in this period</div>}
            </div>
          </div>

          <div className="chart-card">
            <div className="chart-card-header"><div className="chart-card-title">Ride type distribution</div></div>
            {typeData.length > 0
              ? <DonutChart data={typeData} size={150} thickness={28} centerLabel="Types" centerValue={String(typeData.length)} />
              : <div className="loading-center">No ride data in this period</div>}
          </div>
        </>
      )}
    </div>
  );
}
