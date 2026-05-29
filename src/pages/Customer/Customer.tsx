import React, { useState, useEffect, useRef } from 'react';
import { navigate } from '../../router';
import './Customer.css';
import MapModal from '../../components/MapModal';
import { Avatar } from '../../components/ui/Avatar';
import { Spinner } from '../../components/ui/Spinner';
import { Clock } from '../../components/ui/Clock';
import { ChatModal } from '../../components/chat/ChatModal';
import { useProfile } from '../../contexts/ProfileContext';
import { createRide, updateRideStatus, subscribeToRide, getCustomerRides } from '../../services/rides.service';
import { getOrCreateSupportConversation, getOrCreateRideConversation } from '../../services/messaging.service';
import { Ride } from '../../types/database.types';

type RideMode = 'normal' | 'cheap';
type NavTab = 'home' | 'rides' | 'shops' | 'wallet' | 'profile';

const ZONES = ['Zone 1 – Douala', 'Zone 2 – Akwa', 'Zone 3 – Bonamoussadi', 'Zone 4 – Deido'];
const BASE_FARE = 500;
const FARE_PER_KM = 50;

function estimateFare(mode: RideMode, profileType: string): number {
  const km = 4 + Math.random() * 8;
  const base = mode === 'cheap' ? (BASE_FARE + km * FARE_PER_KM) * 0.7 : BASE_FARE + km * FARE_PER_KM;
  const disc = profileType === 'student' ? 0.15 : profileType === 'worker' ? 0.10 : 0;
  return Math.round(base * (1 - disc));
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

export default function Customer() {
  const { profile, logout } = useProfile();
  const [tab, setTab] = useState<NavTab>('home');
  const [mode, setMode] = useState<RideMode>('normal');
  const [pickup, setPickup] = useState('');
  const [dropoff, setDropoff] = useState('');
  const [zone, setZone] = useState(ZONES[0]);
  const [showRideModal, setShowRideModal] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [mapLocation, setMapLocation] = useState<string | null>(null);
  const [mapVisible, setMapVisible] = useState(false);
  const [activeRide, setActiveRide] = useState<Ride | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [rideError, setRideError] = useState('');
  const [recentRides, setRecentRides] = useState<Ride[]>([]);
  const [chat, setChat] = useState<{ id: string; title: string; subtitle?: string } | null>(null);
  const channelRef = useRef<ReturnType<typeof subscribeToRide> | null>(null);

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
    return () => { channelRef.current?.unsubscribe(); };
  }, [profile]);

  const handleLogout = async () => { await logout(); navigate('/login'); };

  async function requestRide() {
    if (!profile) return;
    if (!pickup.trim() || !dropoff.trim()) { setRideError('Enter pickup and dropoff.'); return; }
    setRideError(''); setRequesting(true);
    const fare = estimateFare(mode, profile.profileType);
    const { error, ride } = await createRide({ customerId: profile.id, type: mode, pickupLocation: pickup.trim(), dropoffLocation: dropoff.trim(), zone, fare });
    setRequesting(false);
    if (error || !ride) { setRideError(error ?? 'Failed to request ride.'); return; }
    setActiveRide(ride); setShowRideModal(false); setPickup(''); setDropoff('');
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

  async function openSupportChat() {
    if (!profile) return;
    const { conversation } = await getOrCreateSupportConversation(profile.id);
    if (conversation) setChat({ id: conversation.id, title: 'MotoRush Support', subtitle: 'We usually reply within minutes' });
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
                <button type="button" className="wallet-action-btn">+ Top Up</button>
                <button type="button" className="wallet-action-btn">History</button>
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
            <h2 className="tab-section-title">Your Rides</h2>
            {recentRides.length === 0 ? (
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
            ))}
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
                <button type="button" className="wallet-action-btn">+ Top Up with MTN MoMo</button>
              </div>
            </div>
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

            <div className="fare-preview">
              <span className="fare-preview-label">Estimated fare</span>
              <span className="fare-preview-amount">
                {estimateFare(mode, profile?.profileType ?? 'regular').toLocaleString()} CFA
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
                { icon: '🏍️', label: 'My Rides', action: () => { setTab('rides'); setShowProfile(false); } },
                { icon: '🛒', label: 'Orders', action: () => { navigate('/customer/shops'); setShowProfile(false); } },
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

      {chat && profile && (
        <ChatModal
          conversationId={chat.id}
          currentUserId={profile.id}
          currentUserRole="customer"
          title={chat.title}
          subtitle={chat.subtitle}
          onClose={() => setChat(null)}
        />
      )}
    </div>
  );
}
