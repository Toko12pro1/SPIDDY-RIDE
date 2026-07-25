import React, { useEffect, useRef, useState } from 'react';
import { navigate } from '../../router';
import { useProfile } from '../../contexts/ProfileContext';
import './Driver.css';
import { Offer, Job } from '../../models/driverModel';
import DriverDashboard from './DriverDashboard';
import MapModal from '../../components/MapModal';
import DriverQrModal from '../../components/DriverQrModal';
import SuspendedGate from '../../components/SuspendedGate';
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
import {
  getClaimableOrders,
  claimOrder,
  getDriverActiveOrder,
  advanceOrderStatus,
  uploadPickupProof,
  confirmDeliveryByCode,
  subscribeToDriverOrder,
  ClaimableOrder,
  DriverOrder,
} from '../../services/deliveries.service';
import { getOrCreateRideConversation } from '../../services/messaging.service';
import { DriverDocuments } from './DriverDocuments';
import { Ride } from '../../types/database.types';
import { canonicalZone } from '../../constants/zones';

type DriverMode = 'rides' | 'deliveries';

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

  // Deliveries
  const [mode, setMode] = useState<DriverMode>('rides');
  const [claimableOrders, setClaimableOrders] = useState<ClaimableOrder[]>([]);
  const [activeOrder, setActiveOrder] = useState<DriverOrder | null>(null);
  const [claimingOrderId, setClaimingOrderId] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [confirmingPickup, setConfirmingPickup] = useState(false);
  const [confirmingCode, setConfirmingCode] = useState(false);
  const [codeError, setCodeError] = useState('');
  const [qrModalVisible, setQrModalVisible] = useState(false);
  const orderPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const orderSubRef = useRef<ReturnType<typeof subscribeToDriverOrder> | null>(null);

  const approved = driverRecord?.approved ?? false;

  // Watch the active order for completion — covers BOTH verification paths:
  // the driver's own code entry, and the customer completing it independently
  // by scanning the driver's QR from their side. Earnings/clearing happen
  // here, once, regardless of which path actually completed the order.
  useEffect(() => {
    if (!activeOrder || !profile) return;
    orderSubRef.current = subscribeToDriverOrder(activeOrder.id, (row) => {
      if (row.status === 'completed') {
        recordEarnings(profile.id, row.delivery_fee);
        setActiveOrder(null);
      }
    });
    return () => { orderSubRef.current?.unsubscribe(); };
  }, [activeOrder?.id, profile]);

  // Restore any in-flight claimed order on mount/reload
  useEffect(() => {
    if (!profile) return;
    getDriverActiveOrder(profile.id).then(({ order }) => { if (order) setActiveOrder(order); });
  }, [profile]);

  // Poll claimable orders when online (regardless of active tab, so the badge count stays live)
  useEffect(() => {
    if (!online || !profile) {
      if (orderPollRef.current) clearInterval(orderPollRef.current);
      return;
    }
    async function poll() {
      if (activeOrder) return;
      const { orders } = await getClaimableOrders(currentZone);
      setClaimableOrders(orders);
    }
    poll();
    orderPollRef.current = setInterval(poll, 5000);
    return () => { if (orderPollRef.current) clearInterval(orderPollRef.current); };
  }, [online, currentZone, activeOrder, profile]);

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

  const handleClaimOrder = async (orderId: string) => {
    if (!profile) return;
    setClaimingOrderId(orderId);
    const { error, claimed } = await claimOrder(orderId, profile.id);
    setClaimingOrderId(null);
    if (!claimed) {
      setClaimableOrders(p => p.filter(o => o.id !== orderId));
      return;
    }
    if (error) return;
    setClaimableOrders([]);
    const { order } = await getDriverActiveOrder(profile.id);
    if (order) setActiveOrder(order);
  };

  const handleUploadProof = async (file: File) => {
    if (!activeOrder) return;
    setUploadingProof(true);
    const { error } = await uploadPickupProof(activeOrder.id, file);
    setUploadingProof(false);
    if (error) return;
    setActiveOrder(o => o ? { ...o, pickupPhotoUrl: `${activeOrder.id}/pickup.jpg` } : o);
  };

  const handleConfirmPickup = async () => {
    if (!activeOrder) return;
    setConfirmingPickup(true);
    await advanceOrderStatus(activeOrder.id, 'in_delivery');
    setConfirmingPickup(false);
    setActiveOrder(o => o ? { ...o, status: 'in_delivery' } : o);
  };

  const handleSubmitCode = async (code: string) => {
    if (!activeOrder || !profile) return;
    setCodeError('');
    setConfirmingCode(true);
    const { error, verified } = await confirmDeliveryByCode(activeOrder.id, code);
    setConfirmingCode(false);
    if (error) { setCodeError(error); return; }
    if (!verified) { setCodeError('Incorrect code — ask the recipient to double-check.'); return; }
    // Completion itself (earnings + clearing) is handled by the realtime
    // subscription above once the row flips to 'completed' — shared with
    // the QR path so it only fires once regardless of which path wins.
  };

  const handleOpenMyQr = () => setQrModalVisible(true);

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

  if (profile?.status === 'suspended') return <SuspendedGate />;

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
        mode={mode}
        onModeChange={setMode}
        claimableOrders={claimableOrders}
        activeOrder={activeOrder}
        claimingOrderId={claimingOrderId}
        onClaimOrder={handleClaimOrder}
        onUploadProof={handleUploadProof}
        uploadingProof={uploadingProof}
        onConfirmPickup={handleConfirmPickup}
        confirmingPickup={confirmingPickup}
        onSubmitCode={handleSubmitCode}
        confirmingCode={confirmingCode}
        codeError={codeError}
        onOpenMyQr={handleOpenMyQr}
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

      {profile && (
        <DriverQrModal
          visible={qrModalVisible}
          driverId={profile.id}
          driverName={profile.name}
          onClose={() => setQrModalVisible(false)}
        />
      )}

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
