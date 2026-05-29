import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Badge } from '../../components/ui/Badge';
import { StatsCard } from '../../components/ui/StatsCard';

interface LiveDriver {
  id: string;
  name: string;
  zone: string;
  online: boolean;
  totalTrips: number;
}

export default function AdminLiveMap() {
  const [drivers, setDrivers] = useState<LiveDriver[]>([]);
  const [onlineCount, setOnlineCount] = useState(0);
  const [activeRides, setActiveRides] = useState(0);

  useEffect(() => {
    async function load() {
      const { data: driverData } = await supabase
        .from('drivers')
        .select('id, online, current_zone, total_trips, profiles(name)')
        .eq('approved', true)
        .eq('online', true);

      const { count: ridesCount } = await supabase
        .from('rides')
        .select('id', { count: 'exact', head: true })
        .in('status', ['assigned', 'on_way', 'arrived', 'in_progress']);

      const list: LiveDriver[] = (driverData ?? []).map((d: any) => ({
        id: d.id,
        name: d.profiles?.name ?? 'Driver',
        zone: d.current_zone ?? 'Zone 1',
        online: d.online,
        totalTrips: d.total_trips ?? 0,
      }));

      setDrivers(list);
      setOnlineCount(list.filter(d => d.online).length);
      setActiveRides(ridesCount ?? 0);
    }
    load();

    // Realtime subscription for drivers going online/offline
    const channel = supabase
      .channel('live-drivers')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'drivers' }, () => load())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const ZONES = ['Zone 1 – Douala', 'Zone 2 – Akwa', 'Zone 3 – Bonamoussadi', 'Zone 4 – Deido'];

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Live Map</div>
          <div className="page-subtitle">Real-time driver positions and active rides</div>
        </div>
        <Badge variant="accent">
          <span className="status-dot online" style={{ marginRight: 6 }} />
          Live
        </Badge>
      </div>

      <div className="stats-grid" style={{ marginBottom: 'var(--space-5)' }}>
        <StatsCard label="Drivers Online"  value={onlineCount}  icon="🏍️" color="accent"  />
        <StatsCard label="Active Rides"    value={activeRides}  icon="🛣️" color="primary" />
        <StatsCard label="Covered Zones"   value={ZONES.length} icon="📍" color="info"    />
        <StatsCard label="Avg Response"    value="2.4 min"      icon="⏱️" color="warning" />
      </div>

      {/* Map embed placeholder */}
      <div className="chart-card" style={{ marginBottom: 'var(--space-5)' }}>
        <div className="chart-card-header">
          <div className="chart-card-title">Live Map — Douala</div>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>Connect Mapbox for real-time GPS</span>
        </div>
        <div style={{
          width: '100%',
          height: 360,
          background: 'linear-gradient(135deg, var(--slate-100) 0%, var(--slate-200) 100%)',
          borderRadius: 'var(--radius-xl)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 'var(--space-4)',
          position: 'relative',
          overflow: 'hidden',
        }}>
          <div style={{ fontSize: 48 }}>🗺️</div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>Live Map Integration</div>
            <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)', maxWidth: 320 }}>
              Connect a Mapbox or Google Maps API key to enable real-time driver tracking and heatmaps.
            </div>
          </div>
          <button type="button" className="btn btn-primary">Connect Map API</button>

          {/* Zone markers (decorative) */}
          {ZONES.map((z, i) => (
            <div key={z} style={{
              position: 'absolute',
              top: `${20 + i * 20}%`,
              left: `${15 + i * 18}%`,
              background: 'var(--primary)',
              color: 'white',
              fontSize: 10,
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: 99,
              opacity: 0.7,
            }}>
              {z.split('–')[0].trim()}
            </div>
          ))}
        </div>
      </div>

      {/* Online drivers list */}
      <div className="card card-body">
        <div className="detail-section-title" style={{ marginBottom: 'var(--space-4)' }}>
          Online Drivers ({onlineCount})
        </div>
        {drivers.length === 0 ? (
          <div className="loading-center" style={{ minHeight: 80 }}>
            <span style={{ color: 'var(--text-muted)', fontSize: 'var(--text-sm)' }}>No drivers online right now</span>
          </div>
        ) : (
          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Driver</th>
                  <th>Zone</th>
                  <th>Status</th>
                  <th>Trips</th>
                </tr>
              </thead>
              <tbody>
                {drivers.map(d => (
                  <tr key={d.id}>
                    <td><strong>{d.name}</strong></td>
                    <td>{d.zone}</td>
                    <td><Badge variant="accent" dot>Online</Badge></td>
                    <td>{d.totalTrips}</td>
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
