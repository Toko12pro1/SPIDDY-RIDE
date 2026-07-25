import React from 'react';
import DriverHeader from './DriverHeader';
import OfferCard from '../../components/driver/OfferCard';
import ActiveJobCard from '../../components/driver/ActiveJobCard';
import EarningsStrip from '../../components/driver/EarningsStrip';
import DriverDeliveries from './DriverDeliveries';
import { EmptyState } from '../../components/ui/EmptyState';
import './Driver.css';
import { Offer, Job } from '../../models/driverModel';
import { ClaimableOrder, DriverOrder } from '../../services/deliveries.service';

type DriverMode = 'rides' | 'deliveries';

type Props = {
  online: boolean;
  onToggleOnline: () => void;
  currentZone: string;
  onZoneChange: (z: string) => void;
  offers: Offer[];
  onAccept: (id: string) => void;
  onReject: (id: string) => void;
  activeJob: Job | null;
  onUpdateStatus: (s: any) => void;
  pickupCountdown: number | null;
  onShowMap: (loc: string) => void;
  earnings: { today: number; week: number; month: number };
  mode: DriverMode;
  onModeChange: (m: DriverMode) => void;
  claimableOrders: ClaimableOrder[];
  activeOrder: DriverOrder | null;
  claimingOrderId: string | null;
  onClaimOrder: (id: string) => void;
  onUploadProof: (file: File) => void;
  uploadingProof: boolean;
  onConfirmPickup: () => void;
  confirmingPickup: boolean;
  onSubmitCode: (code: string) => void;
  confirmingCode: boolean;
  codeError: string;
  onOpenMyQr: () => void;
};

export default function DriverDashboard({
  online,
  onToggleOnline,
  currentZone,
  onZoneChange,
  offers,
  onAccept,
  onReject,
  activeJob,
  onUpdateStatus,
  pickupCountdown,
  onShowMap,
  earnings,
  mode,
  onModeChange,
  claimableOrders,
  activeOrder,
  claimingOrderId,
  onClaimOrder,
  onUploadProof,
  uploadingProof,
  onConfirmPickup,
  confirmingPickup,
  onSubmitCode,
  confirmingCode,
  codeError,
  onOpenMyQr,
}: Props) {
  return (
    <div className="driver-app">
      <DriverHeader
        online={online}
        onToggleOnline={onToggleOnline}
        currentZone={currentZone}
        onZoneChange={onZoneChange}
      />

      {/* Online toggle card */}
      <div className={`online-toggle-card ${online ? 'is-online' : ''}`}>
        <div className="online-toggle-row">
          <div>
            <div className="online-toggle-label">
              {online ? "You're online" : "You're offline"}
            </div>
            <div className="online-toggle-sub">
              {online ? 'Receiving ride & parcel offers' : 'Go online to start earning'}
            </div>
          </div>
          <button
            type="button"
            className={`online-btn ${online ? 'online' : 'offline'}`}
            onClick={onToggleOnline}
            aria-pressed={online ? 'true' : 'false'}
          >
            <span className={`status-dot ${online ? 'online' : 'offline'}`} />
            {online ? 'Online' : 'Go Online'}
          </button>
        </div>
      </div>

      {/* Rides / Deliveries tab strip */}
      <div className="auth-tabs driver-mode-tabs">
        <button type="button" className={`auth-tab ${mode === 'rides' ? 'active' : ''}`} onClick={() => onModeChange('rides')}>
          🏍️ Rides
        </button>
        <button type="button" className={`auth-tab ${mode === 'deliveries' ? 'active' : ''}`} onClick={() => onModeChange('deliveries')}>
          📦 Deliveries {claimableOrders.length > 0 && `(${claimableOrders.length})`}
        </button>
      </div>

      {/* Active job or offers, or deliveries */}
      {mode === 'rides' ? (
        activeJob ? (
          <ActiveJobCard
            job={activeJob}
            onUpdateStatus={onUpdateStatus}
            pickupCountdown={pickupCountdown}
            onShowMap={onShowMap}
          />
        ) : (
          <div className="offers-section">
            <div className="offers-header">
              <span className="offers-title">Incoming Offers</span>
              {offers.length > 0 && <span className="offers-count">{offers.length} new</span>}
            </div>
            {offers.length === 0 ? (
              <EmptyState
                icon={online ? '📡' : '😴'}
                title={online ? 'Waiting for offers…' : 'You are offline'}
                description={online ? 'New ride and parcel offers will appear here.' : 'Go online to start receiving offers.'}
              />
            ) : (
              offers.map(o => (
                <OfferCard key={o.id} offer={o} onAccept={onAccept} onReject={onReject} onShowMap={onShowMap} />
              ))
            )}
          </div>
        )
      ) : (
        <DriverDeliveries
          online={online}
          claimable={claimableOrders}
          activeOrder={activeOrder}
          claimingId={claimingOrderId}
          onClaim={onClaimOrder}
          onShowMap={onShowMap}
          onUploadProof={onUploadProof}
          uploadingProof={uploadingProof}
          onConfirmPickup={onConfirmPickup}
          confirmingPickup={confirmingPickup}
          onSubmitCode={onSubmitCode}
          confirmingCode={confirmingCode}
          codeError={codeError}
          onOpenMyQr={onOpenMyQr}
        />
      )}

      {/* Earnings */}
      <EarningsStrip earnings={earnings} />
    </div>
  );
}
