import React, { useState, useEffect, useRef } from 'react';
import { navigate } from '../../router';
import './Customer.css';
import MapModal from '../../components/MapModal';
import QrScanModal from '../../components/QrScanModal';
import SuspendedGate from '../../components/SuspendedGate';
import { Avatar } from '../../components/ui/Avatar';
import { Spinner } from '../../components/ui/Spinner';
import { Clock } from '../../components/ui/Clock';
import { ChatModal } from '../../components/chat/ChatModal';
import { useProfile } from '../../contexts/ProfileContext';
import { createRide, updateRideStatus, subscribeToRide, getCustomerRides } from '../../services/rides.service';
import {
  getCustomerOrders, subscribeToOrder, getDeliveryProofUrl, confirmOrderDeliveryByQr, updateOrderStatus,
  getWalletTransactions, WalletTransaction,
} from '../../services/shops.service';
import { getOrCreateSupportConversation, getOrCreateRideConversation } from '../../services/messaging.service';
import { Ride, Order } from '../../types/database.types';
import { ZONES } from '../../constants/zones';

type RideMode = 'normal' | 'cheap';
type NavTab = 'home' | 'rides' | 'shops' | 'wallet' | 'profile';
const BASE_FARE = 500;
const FARE_PER_KM = 50;

function estimateFare(mode: RideMode, profileType: string, passengerCount: number, hasLuggage: boolean): number {
  const km = 4 + Math.random() * 8;
  const base = mode === 'cheap' ? (BASE_FARE + km * FARE_PER_KM) * 0.7 : BASE_FARE + km * FARE_PER_KM;
  const disc = profileType === 'student' ? 0.15 : profileType === 'worker' ? 0.10 : 0;
  const luggageSurcharge = hasLuggage ? 300 : 0;
  const passengerSurcharge = 150 * Math.max(0, passengerCount - 2);
  return Math.round(base * (1 - disc)) + luggageSurcharge + passengerSurcharge;
}

/** A moto can't carry more than 2 passengers or a bag alongside the cheap-ride queue. */
function cheapModeAllowed(passengerCount: number, hasLuggage: boolean) {
  return passengerCount <= 2 && !hasLuggage;
}

function rideStatusLabel(s: string) {
  const m: Record<string, string> = {
    searching: 'Searching for driver…', queued: 'Waiting for a passing driver…',
    assigned: 'Driver assigned!', on_way: 'Driver on the way',
    arrived: 'Driver arrived!', in_progress: 'Ride in progress',
    completed: 'Ride completed ✓', cancelled: 'Ride cancelled',
  };
  return m[s] ?? s;
}

function orderStatusLabel(s: string) {
  const m: Record<string, string> = {
    pending: 'Order placed…', accepted: 'Shop accepted your order',
    preparing: 'Shop is preparing your order', ready: 'Ready — waiting for a driver',
    assigned: 'Driver picked up your order', in_delivery: 'Driver is on the way',
    completed: 'Delivered ✓', cancelled: 'Order cancelled',
  };
  return m[s] ?? s;
}

type RidesSubTab = 'rides' | 'orders';

const WALLET_TX_META: Record<string, { label: string; icon: string }> = {
  topup:            { label: 'Top up',        icon: '➕' },
  order_payment:    { label: 'Order payment', icon: '🛒' },
  refund:           { label: 'Refund',        icon: '↩️' },
  admin_adjustment: { label: 'Adjustment',     icon: '⚙️' },
};

export default function Customer() {
  const { profile, logout } = useProfile();
  const [tab, setTab] = useState<NavTab>('home');
  const [mode, setMode] = useState<RideMode>('normal');
  const [pickup, setPickup] = useState('');
  const [dropoff, setDropoff] = useState('');
  const [zone, setZone] = useState(ZONES[0]);
  const [passengerCount, setPassengerCount] = useState(1);
  const [hasLuggage, setHasLuggage] = useState(false);
  const [showRideModal, setShowRideModal] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [mapLocation, setMapLocation] = useState<string | null>(null);
  const [mapVisible, setMapVisible] = useState(false);
  const [activeRide, setActiveRide] = useState<Ride | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [rideError, setRideError] = useState('');
  const [recentRides, setRecentRides] = useState<Ride[]>([]);
  const [chat, setChat] = useState<{ id: string; title: string; subtitle?: string; initialDraft?: string } | null>(null);
  const [walletTx, setWalletTx] = useState<WalletTransaction[]>([]);
  const channelRef = useRef<ReturnType<typeof subscribeToRide> | null>(null);

  // Orders
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [ridesSubTab, setRidesSubTab] = useState<RidesSubTab>('rides');
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [qrScanVisible, setQrScanVisible] = useState(false);
  const [confirmingQr, setConfirmingQr] = useState(false);
  const [qrError, setQrError] = useState('');
  const [codeCopied, setCodeCopied] = useState(false);
  const orderChannelRef = useRef<ReturnType<typeof subscribeToOrder> | null>(null);

  const discount = profile?.discount ?? 0;
  const walletDisplay = `${(profile?.walletBalance ?? 0).toLocaleString()} CFA`;

  useEffect(() => {
    if (!profile) return;
    getCustomerRides(profile.id).then(({ rides }) => {
      setRecentRides(rides.slice(0, 5));
      const ongoing = rides.find(r =>
        !['completed', 'cancelled'].includes(r.status)
      );
      if (ongoing) {
        setActiveRide(ongoing);
        channelRef.current = subscribeToRide(ongoing.id, updated => {
          setActiveRide(updated);
          if (['completed', 'cancelled'].includes(updated.status)) channelRef.current?.unsubscribe();
        });
      }
    });
    getCustomerOrders(profile.id).then(({ orders }) => {
      setRecentOrders(orders.slice(0, 5));
      const ongoing = orders.find(o => !['completed', 'cancelled'].includes(o.status));
      if (ongoing) {
        setActiveOrder(ongoing);
        orderChannelRef.current = subscribeToOrder(ongoing.id, updated => {
          setActiveOrder(prev => prev ? { ...updated, shopName: prev.shopName } : updated);
          if (['completed', 'cancelled'].includes(updated.status)) orderChannelRef.current?.unsubscribe();
        });
      }
    });
    return () => { channelRef.current?.unsubscribe(); orderChannelRef.current?.unsubscribe(); };
  }, [profile]);

  // Lazy-load wallet history the first time the wallet tab is opened
  useEffect(() => {
    if (tab !== 'wallet' || !profile) return;
    getWalletTransactions(profile.id).then(({ transactions }) => setWalletTx(transactions));
  }, [tab, profile]);

  // A moto can't carry luggage or >2 passengers — fall back out of Cheap mode automatically
  useEffect(() => {
    if (mode === 'cheap' && !cheapModeAllowed(passengerCount, hasLuggage)) setMode('normal');
  }, [passengerCount, hasLuggage, mode]);

  // Fetch a fresh signed URL whenever the pickup photo becomes available
  useEffect(() => {
    if (!activeOrder?.pickupPhotoUrl) { setProofUrl(null); return; }
    getDeliveryProofUrl(activeOrder.pickupPhotoUrl).then(({ url }) => setProofUrl(url));
  }, [activeOrder?.pickupPhotoUrl]);

  function copyDeliveryCode(code: string) {
    navigator.clipboard?.writeText(code).then(() => {
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 1500);
    });
  }

  async function handleScanDriverQr(text: string) {
    setQrScanVisible(false);
    if (!activeOrder) return;
    const match = /^MOTORUSH-DRIVER:(.+)$/.exec(text.trim());
    if (!match) { setQrError('Not a MotoRush driver QR code.'); return; }
    setConfirmingQr(true);
    const { error, verified } = await confirmOrderDeliveryByQr(activeOrder.id, match[1]);
    setConfirmingQr(false);
    if (error) { setQrError(error); return; }
    if (!verified) { setQrError("That QR doesn't match your assigned driver."); return; }
    setQrError('');
  }

  const handleLogout = async () => { await logout(); navigate('/login'); };

  async function requestRide() {
    if (!profile) return;
    if (!pickup.trim() || !dropoff.trim()) { setRideError('Enter pickup and dropoff.'); return; }
    setRideError(''); setRequesting(true);
    const fare = estimateFare(mode, profile.profileType, passengerCount, hasLuggage);
    const { error, ride } = await createRide({
      customerId: profile.id, type: mode, pickupLocation: pickup.trim(), dropoffLocation: dropoff.trim(), zone, fare,
      passengerCount, hasLuggage,
    });
    setRequesting(false);
    if (error || !ride) { setRideError(error ?? 'Failed to request ride.'); return; }
    setActiveRide(ride); setShowRideModal(false); setPickup(''); setDropoff(''); setPassengerCount(1); setHasLuggage(false);
    channelRef.current?.unsubscribe();
    channelRef.current = subscribeToRide(ride.id, updated => {
      setActiveRide(updated);
      if (['completed', 'cancelled'].includes(updated.status)) channelRef.current?.unsubscribe();
    });
  }

  async function cancelRide() {
    if (!activeRide) return;
    await updateRideStatus(activeRide.id, 'cancelled');
    channelRef.current?.unsubscribe();
    setActiveRide(null);
  }

  async function cancelOrder() {
    if (!activeOrder) return;
    await updateOrderStatus(activeOrder.id, 'cancelled');
    orderChannelRef.current?.unsubscribe();
    setActiveOrder(null);
  }

  async function openSupportChat() {
    if (!profile) return;
    const { conversation } = await getOrCreateSupportConversation(profile.id);
    if (conversation) setChat({ id: conversation.id, title: 'MotoRush Support', subtitle: 'We usually reply within minutes' });
  }

  async function handleTopUpRequest() {
    if (!profile) return;
    const { conversation } = await getOrCreateSupportConversation(profile.id);
    if (!conversation) return;
    setChat({
      id: conversation.id,
      title: 'MotoRush Support',
      subtitle: 'Wallet top-up',
      initialDraft: `Hi, I'd like to top up my wallet. My current balance is ${walletDisplay}.`,
    });
  }

  async function openDriverChat() {
    if (!profile || !activeRide?.driverId) return;
    const { conversation } = await getOrCreateRideConversation(activeRide.id, profile.id, activeRide.driverId);
    if (conversation) setChat({ id: conversation.id, title: 'Your driver', subtitle: `${activeRide.pickupLocation} → ${activeRide.dropoffLocation}` });
  }

  const quickActions = [
    { icon: '🏍️', label: 'Ride', action: () => { setMode('normal'); setShowRideModal(true); } },
    { icon: '💸', label: 'Cheap', action: () => { setMode('cheap'); setShowRideModal(true); } },
    { icon: '🛒', label: 'Shop', action: () => navigate('/customer/shops') },
    { icon: '💳', label: 'Wallet', action: () => setTab('wallet') },
  ];

  const quickActionColors = ['var(--primary-dim)', 'var(--accent-dim)', 'var(--warning-dim)', 'var(--info-dim)'];

  if (profile?.status === 'suspended') return <SuspendedGate />;

  return (
    <div className="customer-app">
      {/* Top Bar */}
      <div className="customer-topbar">
        <div className="topbar-left">
          <div className="topbar-name">{profile?.name ?? 'Guest'}</div>
          <Clock compact className="topbar-clock" />
        </div>
        <button type="button" className="topbar-zone" onClick={() => {}}>
          📍 {zone.split('–')[0].trim()}
        </button>
        <button type="button" className="topbar-avatar-btn" title="Open profile" onClick={() => setShowProfile(true)}>
          <Avatar name={profile?.name ?? 'G'} size="sm" />
        </button>
      </div>

      <div className="customer-content">
        {tab === 'home' && (
          <>
            {/* Active Ride */}
            {activeRide && !['completed', 'cancelled'].includes(activeRide.status) && (
              <div className="active-ride-card">
                <div className="active-ride-header">
                  <div className="active-ride-status-label">{rideStatusLabel(activeRide.status)}</div>
                  <div>
                    {activeRide.status === 'searching' || activeRide.status === 'queued'
                      ? <Spinner size="sm" />
                      : <span className="status-dot online pulse" />}
                  </div>
                </div>
                <div className="active-ride-body">
                  <div className="active-ride-location">
                    <span className="active-ride-loc-dot pickup-dot" />
                    <span>{activeRide.pickupLocation}</span>
                  </div>
                  <div className="active-ride-loc-line" />
                  <div className="active-ride-location">
                    <span className="active-ride-loc-dot dropoff-dot" />
                    <span>{activeRide.dropoffLocation}</span>
                  </div>
                  <div className="active-ride-fare">
                    <span className="active-ride-fare-amount">{activeRide.fare.toLocaleString()} CFA</span>
                    {activeRide.type === 'cheap' && <span className="badge badge-accent">Cheap Ride</span>}
                  </div>
                </div>
                <div className="active-ride-actions">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setMapLocation(activeRide.pickupLocation); setMapVisible(true); }}>
                    🗺 Map
                  </button>
                  {activeRide.driverId && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={openDriverChat}>
                      💬 Message driver
                    </button>
                  )}
                  {['searching', 'queued'].includes(activeRide.status) && (
                    <button type="button" className="btn btn-danger btn-sm" onClick={cancelRide}>Cancel</button>
                  )}
                </div>
              </div>
            )}

            {/* Completed/Cancelled banner */}
            {activeRide && ['completed', 'cancelled'].includes(activeRide.status) && (
              <div className={`active-ride-card ${activeRide.status === 'completed' ? '' : ''}`}>
                <div className="active-ride-header">
                  <div className="active-ride-status-label">{rideStatusLabel(activeRide.status)}</div>
                </div>
                {activeRide.status === 'completed' && (
                  <div className="ride-completed-fare">
                    Fare: <strong>{activeRide.fare.toLocaleString()} CFA</strong>
                  </div>
                )}
                <div className="active-ride-actions ride-done-actions">
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveRide(null)}>Dismiss</button>
                </div>
              </div>
            )}

            {/* Active Order */}
            {activeOrder && !['completed', 'cancelled'].includes(activeOrder.status) && (
              <div className="active-ride-card">
                <div className="active-ride-header">
                  <div className="active-ride-status-label">{orderStatusLabel(activeOrder.status)}</div>
                  <span className="status-dot online pulse" />
                </div>
                <div className="active-ride-body">
                  <div className="active-ride-location">
                    <span className="active-ride-loc-dot pickup-dot" />
                    <span>{activeOrder.shopName ?? 'Shop'}</span>
                  </div>
                  <div className="active-ride-loc-line" />
                  <div className="active-ride-location">
                    <span className="active-ride-loc-dot dropoff-dot" />
                    <span>{activeOrder.deliveryAddress}</span>
                  </div>
                  <div className="active-ride-fare">
                    <span className="active-ride-fare-amount">{activeOrder.total.toLocaleString()} CFA</span>
                  </div>
                </div>

                {activeOrder.readyPhotoUrl && (
                  <div className="order-proof-row order-proof-row-text">
                    <span className="order-proof-label">✓ Shop photographed your order at handoff</span>
                  </div>
                )}

                {proofUrl && (
                  <div className="order-proof-row">
                    <img src={proofUrl} alt="Driver's photo of your items at pickup" className="order-proof-thumb" />
                    <span className="order-proof-label">✓ Driver confirmed pickup from shop</span>
                  </div>
                )}

                {['assigned', 'in_delivery'].includes(activeOrder.status) && (
                  <button
                    type="button"
                    className={`order-delivery-code ${activeOrder.status === 'in_delivery' ? 'is-live' : ''}`}
                    onClick={() => copyDeliveryCode(activeOrder.deliveryCode)}
                  >
                    <div className="order-delivery-code-label">
                      {activeOrder.status === 'in_delivery' ? '🔔 Your driver is on the way — give this code:' : 'Your delivery code'}
                    </div>
                    <div className="order-delivery-code-digits">
                      {activeOrder.deliveryCode.split('').map((d, i) => (
                        <span key={i} className="order-delivery-code-digit">{d}</span>
                      ))}
                    </div>
                    <div className="order-delivery-code-hint">
                      {codeCopied ? '✓ Copied to clipboard' : 'Tap to copy · share it with whoever is collecting'}
                    </div>
                  </button>
                )}

                {activeOrder.status === 'in_delivery' && (
                  <button type="button" className="btn btn-secondary btn-full order-qr-btn" onClick={() => { setQrError(''); setQrScanVisible(true); }} disabled={confirmingQr}>
                    {confirmingQr ? <Spinner size="sm" /> : '▦ Or scan driver\'s QR to confirm'}
                  </button>
                )}
                {qrError && <div className="auth-error">{qrError}</div>}

                {activeOrder.status === 'pending' && (
                  <div className="active-ride-actions">
                    <button type="button" className="btn btn-danger btn-sm" onClick={cancelOrder}>Cancel Order</button>
                  </div>
                )}
              </div>
            )}

            {/* Search Hero */}
            {!activeRide && (
              <div className="search-hero">
                <div className="search-hero-label">Where to?</div>
                <div className="search-hero-title">Request a ride or order from shops</div>
                <div className="search-inputs">
                  <button type="button" className="search-input-row" onClick={() => { setMode('normal'); setShowRideModal(true); }}>
                    <span className="search-input-dot pickup" />
                    <span className="search-input-text">Enter pickup location</span>
                  </button>
                  <button type="button" className="search-input-row" onClick={() => { setMode('normal'); setShowRideModal(true); }}>
                    <span className="search-input-dot dropoff" />
                    <span className="search-input-text">Enter destination</span>
                  </button>
                </div>
              </div>
            )}

            {/* Ride Mode Toggle */}
            {!activeRide && (
              <div className="ride-mode-strip">
                <button type="button" className={`ride-mode-btn ${mode === 'normal' ? 'active' : ''}`} onClick={() => setMode('normal')}>
                  <span className="mode-icon">🏍️</span>
                  <span>Normal</span>
                  <span className="ride-mode-price">From 500 CFA</span>
                </button>
                <button type="button" className={`ride-mode-btn ${mode === 'cheap' ? 'active' : ''}`} onClick={() => setMode('cheap')}>
                  <span className="mode-icon">💸</span>
                  <span>Cheap</span>
                  <span className="ride-mode-price">30% less · wait longer</span>
                </button>
              </div>
            )}

            {/* Quick Actions */}
            <div className="quick-actions-title">Quick Actions</div>
            <div className="quick-actions">
              {quickActions.map((a, i) => (
                <button key={i} type="button" className="quick-action" onClick={a.action}>
                  <div className={`quick-action-icon qa-color-${i}`}>{a.icon}</div>
                  <span className="quick-action-label">{a.label}</span>
                </button>
              ))}
            </div>

            {/* Wallet Card */}
            <div className="wallet-card">
              {discount > 0 && (
                <div className="wallet-discount-badge">🎟 {discount}% discount active</div>
              )}
              <div className="wallet-label">Wallet Balance</div>
              <div className="wallet-amount">{walletDisplay}</div>
              <div className="wallet-actions">
                <button type="button" className="wallet-action-btn" onClick={handleTopUpRequest}>+ Top Up</button>
                <button type="button" className="wallet-action-btn" onClick={() => setTab('wallet')}>History</button>
              </div>
            </div>

            {/* Recent Rides */}
            {recentRides.length > 0 && (
              <>
                <div className="section-header">
                  <div className="quick-actions-title section-title-inline">Recent Rides</div>
                  <button type="button" className="section-see-all" onClick={() => setTab('rides')}>See all</button>
                </div>
                {recentRides.map(r => (
                  <div key={r.id} className="recent-ride">
                    <span className="recent-ride-icon">🏍️</span>
                    <div className="recent-ride-info">
                      <div className="recent-ride-route">{r.pickupLocation} → {r.dropoffLocation}</div>
                      <div className="recent-ride-date">{new Date(r.createdAt).toLocaleDateString('fr-CM')}</div>
                    </div>
                    <div className="recent-ride-fare">{r.fare.toLocaleString()} CFA</div>
                  </div>
                ))}
              </>
            )}
          </>
        )}

        {tab === 'rides' && (
          <div>
            <div className="auth-tabs rides-sub-tabs">
              <button type="button" className={`auth-tab ${ridesSubTab === 'rides' ? 'active' : ''}`} onClick={() => setRidesSubTab('rides')}>Rides</button>
              <button type="button" className={`auth-tab ${ridesSubTab === 'orders' ? 'active' : ''}`} onClick={() => setRidesSubTab('orders')}>Orders</button>
            </div>

            {ridesSubTab === 'rides' ? (
              recentRides.length === 0 ? (
                <div className="loading-center">No rides yet</div>
              ) : recentRides.map(r => (
                <div key={r.id} className="recent-ride">
                  <span style={{ fontSize: 20 }}>🏍️</span>
                  <div className="recent-ride-info">
                    <div className="recent-ride-route">{r.pickupLocation} → {r.dropoffLocation}</div>
                    <div className="recent-ride-date">{new Date(r.createdAt).toLocaleDateString('fr-CM')} · {r.status}</div>
                  </div>
                  <div className="recent-ride-fare">{r.fare.toLocaleString()} CFA</div>
                </div>
              ))
            ) : (
              recentOrders.length === 0 ? (
                <div className="loading-center">No orders yet</div>
              ) : recentOrders.map(o => (
                <div key={o.id} className="recent-ride">
                  <span style={{ fontSize: 20 }}>🛒</span>
                  <div className="recent-ride-info">
                    <div className="recent-ride-route">{o.shopName ?? 'Shop'}</div>
                    <div className="recent-ride-date">{new Date(o.createdAt).toLocaleDateString('fr-CM')} · {o.status}</div>
                  </div>
                  <div className="recent-ride-fare">{o.total.toLocaleString()} CFA</div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'shops' && (
          <div className="loading-center">
            <button type="button" className="btn btn-primary" onClick={() => navigate('/customer/shops')}>Browse Shops →</button>
          </div>
        )}

        {tab === 'wallet' && (
          <div>
            <div className="wallet-card">
              {discount > 0 && <div className="wallet-discount-badge">🎟 {discount}% discount active</div>}
              <div className="wallet-label">Wallet Balance</div>
              <div className="wallet-amount">{walletDisplay}</div>
              <div className="wallet-actions">
                <button type="button" className="wallet-action-btn" onClick={handleTopUpRequest}>+ Top Up via Support</button>
              </div>
            </div>

            <h2 className="tab-section-title">Transaction History</h2>
            {walletTx.length === 0 ? (
              <div className="loading-center">No transactions yet</div>
            ) : walletTx.map(t => {
              const meta = WALLET_TX_META[t.type] ?? { label: t.type, icon: '💳' };
              return (
                <div key={t.id} className="recent-ride">
                  <span style={{ fontSize: 20 }}>{meta.icon}</span>
                  <div className="recent-ride-info">
                    <div className="recent-ride-route">{t.note || meta.label}</div>
                    <div className="recent-ride-date">{new Date(t.created_at).toLocaleString('fr-CM')}</div>
                  </div>
                  <div className={`recent-ride-fare ${t.amount >= 0 ? 'wallet-tx-credit' : 'wallet-tx-debit'}`}>
                    {t.amount >= 0 ? '+' : ''}{t.amount.toLocaleString()} CFA
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'profile' && (
          <div>
            <div className="profile-tab-hero">
              <Avatar name={profile?.name ?? 'G'} size="xl" />
              <div className="profile-tab-name">{profile?.name}</div>
              <div className="profile-tab-email">{profile?.email}</div>
              {discount > 0 && <span className="badge badge-primary">🎟 {discount}% {profile?.profileType} discount</span>}
            </div>
            <button type="button" className="btn btn-ghost btn-full" onClick={handleLogout}>🚪 Sign Out</button>
          </div>
        )}
      </div>

      {/* Bottom Navigation */}
      <nav className="bottom-nav">
        {([
          { id: 'home', icon: '🏠', label: 'Home' },
          { id: 'rides', icon: '🏍️', label: 'Rides' },
          { id: 'shops', icon: '🛒', label: 'Shops' },
          { id: 'wallet', icon: '💳', label: 'Wallet' },
          { id: 'profile', icon: '👤', label: 'Profile' },
        ] as { id: NavTab; icon: string; label: string }[]).map(n => (
          <button
            key={n.id}
            type="button"
            className={`nav-tab ${tab === n.id ? 'active' : ''}`}
            onClick={() => n.id === 'shops' ? navigate('/customer/shops') : setTab(n.id)}
          >
            <span className="nav-tab-icon">{n.icon}</span>
            <span className="nav-tab-label">{n.label}</span>
          </button>
        ))}
      </nav>

      {/* Ride Request Modal */}
      {showRideModal && (
        <div className="ride-modal-backdrop" onClick={() => setShowRideModal(false)}>
          <div className="ride-modal" onClick={e => e.stopPropagation()}>
            <div className="ride-modal-handle" />
            <div className="ride-modal-title">
              {mode === 'normal' ? '🏍️ Request a Ride' : '💸 Cheap Ride Queue'}
            </div>

            <div className="auth-field">
              <label htmlFor="pickup-input">Pickup Location</label>
              <input
                id="pickup-input"
                className="input-field"
                value={pickup}
                onChange={e => setPickup(e.target.value)}
                placeholder="e.g. Akwa roundabout"
                autoFocus
              />
            </div>
            <div className="auth-field">
              <label htmlFor="dropoff-input">Drop-off Location</label>
              <input
                id="dropoff-input"
                className="input-field"
                value={dropoff}
                onChange={e => setDropoff(e.target.value)}
                placeholder="e.g. Bonamoussadi market"
              />
            </div>
            <div className="auth-field">
              <label htmlFor="zone-select">Zone</label>
              <select
                id="zone-select"
                className="input-field"
                value={zone}
                onChange={e => setZone(e.target.value)}
                title="Select zone"
              >
                {ZONES.map(z => <option key={z}>{z}</option>)}
              </select>
            </div>

            <div className="auth-row">
              <div className="auth-field">
                <label>Passengers</label>
                <div className="passenger-stepper">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPassengerCount(p => Math.max(1, p - 1))} disabled={passengerCount <= 1}>−</button>
                  <span className="passenger-stepper-count">{passengerCount}</span>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPassengerCount(p => Math.min(6, p + 1))} disabled={passengerCount >= 6}>+</button>
                </div>
              </div>
              <div className="auth-field">
                <label htmlFor="luggage-toggle">Luggage</label>
                <button
                  id="luggage-toggle"
                  type="button"
                  className={`luggage-toggle-btn ${hasLuggage ? 'active' : ''}`}
                  onClick={() => setHasLuggage(v => !v)}
                >
                  🧳 {hasLuggage ? 'Yes' : 'No'}
                </button>
              </div>
            </div>
            {!cheapModeAllowed(passengerCount, hasLuggage) && (
              <p className="ride-capacity-note">Cheap (bike) rides aren't available with luggage or more than 2 passengers — switched to Normal.</p>
            )}

            <div className="fare-preview">
              <span className="fare-preview-label">Estimated fare</span>
              <span className="fare-preview-amount">
                {estimateFare(mode, profile?.profileType ?? 'regular', passengerCount, hasLuggage).toLocaleString()} CFA
              </span>
            </div>

            {rideError && <div className="form-error-msg">{rideError}</div>}

            <button type="button" className="btn btn-primary btn-full" onClick={requestRide} disabled={requesting}>
              {requesting ? <Spinner size="sm" white /> : mode === 'normal' ? 'Request Now' : 'Join Queue'}
            </button>
          </div>
        </div>
      )}

      {/* Profile Drawer */}
      {showProfile && (
        <div className="profile-drawer">
          <div className="profile-drawer-backdrop" onClick={() => setShowProfile(false)} />
          <div className="profile-drawer-panel">
            <div className="profile-panel-header">
              <Avatar name={profile?.name ?? 'G'} size="lg" />
              <div className="profile-panel-name">{profile?.name}</div>
              <div className="profile-panel-email">{profile?.email}</div>
            </div>
            <div className="profile-panel-body">
              {[
                { icon: '🏍️', label: 'My Rides', action: () => { setTab('rides'); setRidesSubTab('rides'); setShowProfile(false); } },
                { icon: '🛒', label: 'Orders', action: () => { setTab('rides'); setRidesSubTab('orders'); setShowProfile(false); } },
                { icon: '💳', label: 'Wallet', action: () => { setTab('wallet'); setShowProfile(false); } },
                { icon: '💬', label: 'Message Support', action: () => { setShowProfile(false); openSupportChat(); } },
                { icon: '🚪', label: 'Sign Out', action: handleLogout },
              ].map(item => (
                <button key={item.label} type="button" className="profile-menu-item" onClick={item.action}>
                  <span className="menu-icon">{item.icon}</span>
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <MapModal visible={mapVisible} locationName={mapLocation} onClose={() => setMapVisible(false)} />

      <QrScanModal
        visible={qrScanVisible}
        title="Scan driver's QR"
        onDecode={handleScanDriverQr}
        onClose={() => setQrScanVisible(false)}
      />

      {chat && profile && (
        <ChatModal
          conversationId={chat.id}
          currentUserId={profile.id}
          currentUserRole="customer"
          title={chat.title}
          subtitle={chat.subtitle}
          initialDraft={chat.initialDraft}
          onClose={() => setChat(null)}
        />
      )}
    </div>
  );
}
