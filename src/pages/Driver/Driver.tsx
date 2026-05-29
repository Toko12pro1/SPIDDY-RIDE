import React, { useEffect, useRef, useState } from 'react';
import { navigate } from '../../router';
import { useProfile } from '../../contexts/ProfileContext';
import './Driver.css';
import { Offer, Job } from '../../models/driverModel';
import DriverDashboard from './DriverDashboard';
import MapModal from '../../components/MapModal';
import { ChatModal } from '../../components/chat/ChatModal';
import {
  setOnlineStatus,
  setZone,
  recordEarnings,
  subscribeToDriverStatus,
} from '../../services/drivers.service';
import {
  getOpenRidesForDriver,
  assignDriverToRide,
  updateRideStatus,
} from '../../services/rides.service';
import { getOrCreateRideConversation } from '../../services/messaging.service';
import { DriverDocuments } from './DriverDocuments';
import { Ride } from '../../types/database.types';
import { canonicalZone } from '../../constants/zones';

export default function Driver() {
  const { profile, driverRecord, logout } = useProfile();
  const [online, setOnline] = useState(false);
  const [currentZone, setCurrentZone] = useState(canonicalZone(driverRecord?.currentZone));
  const [offers, setOffers] = useState<Offer[]>([]);
  const [activeJob, setActiveJob] = useState<Job | null>(null);
  const [activeCustomerId, setActiveCustomerId] = useState<string | null>(null);
  const [earnings, setEarnings] = useState({
    today: driverRecord?.earningsToday ?? 0,
    week: driverRecord?.earningsWeek ?? 0,
    month: driverRecord?.earningsMonth ?? 0,
  });
  const [pickupCountdown, setPickupCountdown] = useState<number | null>(null);
  const [mapLocation, setMapLocation] = useState<string | null>(null);
  const [mapVisible, setMapVisible] = useState(false);
  const [chatId, setChatId] = useState<string | null>(null);
  const ridesById = useRef<Record<string, Ride>>({});
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const statusSubRef = useRef<ReturnType<typeof subscribeToDriverStatus> | null>(null);

  const approved = driverRecord?.approved ?? false;

  // Subscribe to driver record changes (live earnings)
  useEffect(() => {
    if (!profile) return;
    statusSubRef.current = subscribeToDriverStatus(profile.id, (dr) => {
      setEarnings({ today: dr.earningsToday, week: dr.earningsWeek, month: dr.earningsMonth });
    });
    return () => { statusSubRef.current?.unsubscribe(); };
  }, [profile]);

  // Poll real open rides when online (no mock data)
  useEffect(() => {
    if (!online || !profile) {
      if (pollRef.current) clearInterval(pollRef.current);
      return;
    }
    async function poll() {
      if (activeJob) return;
      const { rides } = await getOpenRidesForDriver(currentZone);
      rides.forEach(r => { ridesById.current[r.id] = r; });
      setOffers(rides.slice(0, 5).map(r => new Offer({
        id: r.id,
        type: r.type === 'cheap' ? 'cheap' : 'ride',
        pickup: r.pickupLocation,
        dropoff: r.dropoffLocation,
        fare: r.fare,
        distanceToPickup: '~2 km',
      })));
    }
    poll();
    pollRef.current = setInterval(poll, 5000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [online, currentZone, activeJob, profile]);

  // Pickup no-show countdown
  useEffect(() => {
    if (pickupCountdown === null) return;
    if (pickupCountdown <= 0) {
      setPickupCountdown(null);
      if (activeJob?.status === 'arrived') {
        setActiveJob(j => j ? j.updateStatus('cancelled') : j);
        if (activeJob) updateRideStatus(activeJob.id, 'cancelled');
      }
      return;
    }
    const t = window.setTimeout(() => setPickupCountdown(s => s !== null ? s - 1 : null), 1000);
    return () => clearTimeout(t);
  }, [pickupCountdown, activeJob]);

  const handleLogout = async () => {
    if (profile && online) await setOnlineStatus(profile.id, false);
    await logout();
    navigate('/login');
  };

  const toggleOnline = async () => {
    if (!profile) return;
    const next = !online;
    setOnline(next);
    if (!next) setOffers([]);
    await setOnlineStatus(profile.id, next);
  };

  const handleZoneChange = async (zone: string) => {
    setCurrentZone(zone);
    if (profile) await setZone(profile.id, zone);
  };

  const acceptOffer = async (id: string) => {
    const o = offers.find(x => x.id === id);
    if (!o || !profile) return;
    // Claim the ride atomically (only succeeds if still unassigned)
    const { error } = await assignDriverToRide(id, profile.id);
    if (error) { setOffers(p => p.filter(x => x.id !== id)); return; }
    setActiveCustomerId(ridesById.current[id]?.customerId ?? null);
    setActiveJob(new Job(o, 'assigned'));
    setOffers([]);
  };

  const rejectOffer = (id: string) => setOffers(p => p.filter(x => x.id !== id));

  const handleShowMap = (location: string) => {
    setMapLocation(location);
    setMapVisible(true);
  };

  async function openClientChat() {
    if (!profile || !activeJob || !activeCustomerId) return;
    const { conversation } = await getOrCreateRideConversation(activeJob.id, activeCustomerId, profile.id);
    if (conversation) setChatId(conversation.id);
  }

  const updateJobStatus = async (status: any) => {
    if (!activeJob || !profile) return;
    const updated = activeJob.updateStatus(status);
    setActiveJob(new Job(updated, updated.status));

    if (status === 'arrived') setPickupCountdown(90);
    if (status !== 'arrived') setPickupCountdown(null);

    await updateRideStatus(activeJob.id, status);

    if (status === 'completed') {
      await recordEarnings(profile.id, activeJob.fare);
      setEarnings(e => ({ ...e, today: e.today + activeJob.fare }));
      setTimeout(() => { setActiveJob(null); setActiveCustomerId(null); }, 1200);
    }
    if (status === 'cancelled') setTimeout(() => { setActiveJob(null); setActiveCustomerId(null); }, 800);
  };

  if (!approved) {
    return (
      <div className="driver driver-pending">
        <div className="pending-card card">
          <div className="pending-icon">⏳</div>
          <h2>Account Pending Approval</h2>
          <p>Upload your documents below — our team will review and approve your account so you can go online.</p>
          <DriverDocuments />
          <button type="button" className="btn btn-ghost pending-logout" onClick={handleLogout}>🚪 Logout</button>
        </div>
      </div>
    );
  }

  return (
    <div className="driver">
      <DriverDashboard
        online={online}
        onToggleOnline={toggleOnline}
        currentZone={currentZone}
        onZoneChange={handleZoneChange}
        offers={offers}
        onAccept={acceptOffer}
        onReject={rejectOffer}
        activeJob={activeJob}
        onUpdateStatus={updateJobStatus}
        pickupCountdown={pickupCountdown}
        onShowMap={handleShowMap}
        earnings={earnings}
      />

      {activeJob && activeCustomerId && (
        <div className="driver-client-chat-row">
          <button type="button" className="btn btn-primary btn-full" onClick={openClientChat}>
            💬 Message client
          </button>
        </div>
      )}

      <div className="driver-logout-row">
        <button type="button" className="btn btn-ghost" onClick={handleLogout}>🚪 Logout</button>
      </div>

      <MapModal visible={mapVisible} locationName={mapLocation} onClose={() => setMapVisible(false)} />

      {chatId && profile && (
        <ChatModal
          conversationId={chatId}
          currentUserId={profile.id}
          currentUserRole="driver"
          title="Your client"
          subtitle={activeJob ? `${activeJob.pickup} → ${activeJob.dropoff}` : undefined}
          onClose={() => setChatId(null)}
        />
      )}
    </div>
  );
}
