import React from 'react';
import './DriverHeader.css';
import { useProfile } from '../../contexts/ProfileContext';
import { Avatar } from '../../components/ui/Avatar';
import { Clock } from '../../components/ui/Clock';

type Props = {
  online: boolean;
  onToggleOnline: () => void;
  currentZone: string;
  onZoneChange: (z: string) => void;
};

const ZONES = ['Zone 1 - Douala', 'Zone 2 - Akwa', 'Zone 3 - Bonamoussadi', 'Zone 4 - Deido'];

export default function DriverHeader({ online, onToggleOnline, currentZone, onZoneChange }: Props) {
  const { profile, driverRecord } = useProfile();
  const name = profile?.name ?? 'Driver';
  const rating = driverRecord?.rating ?? profile?.rating ?? 5.0;
  const trips = driverRecord?.totalTrips ?? 0;

  return (
    <div className="driver-header">
      <div className="driver-header-row">
        <Avatar name={name} size="md" />
        <div className="driver-info">
          <div className="driver-name">{name}</div>
          <div className="driver-meta">
            <span className="driver-rating">⭐ {Number(rating).toFixed(1)}</span>
            <span className="driver-rating">· {trips} trips</span>
            <Clock compact className="driver-clock" />
          </div>
        </div>
        <select
          className="driver-zone-pill"
          value={currentZone}
          onChange={e => onZoneChange(e.target.value)}
          title="Select zone"
        >
          {ZONES.map(z => <option key={z}>{z}</option>)}
        </select>
      </div>
    </div>
  );
}
