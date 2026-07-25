import React, { useState } from 'react';
import { EmptyState } from '../../components/ui/EmptyState';
import { Spinner } from '../../components/ui/Spinner';
import { ClaimableOrder, DriverOrder } from '../../services/deliveries.service';
import './DriverDeliveries.css';

type Props = {
  online: boolean;
  claimable: ClaimableOrder[];
  activeOrder: DriverOrder | null;
  claimingId: string | null;
  onClaim: (orderId: string) => void;
  onShowMap: (loc: string) => void;
  onUploadProof: (file: File) => void;
  uploadingProof: boolean;
  onConfirmPickup: () => void;
  confirmingPickup: boolean;
  onSubmitCode: (code: string) => void;
  confirmingCode: boolean;
  codeError: string;
  onOpenMyQr: () => void;
};

export default function DriverDeliveries({
  online, claimable, activeOrder, claimingId, onClaim, onShowMap,
  onUploadProof, uploadingProof, onConfirmPickup, confirmingPickup,
  onSubmitCode, confirmingCode, codeError, onOpenMyQr,
}: Props) {
  const [code, setCode] = useState('');

  if (activeOrder) {
    const pickedUp = activeOrder.status !== 'assigned';
    return (
      <div className="delivery-active card">
        <div className="delivery-progress">
          <div className={`delivery-progress-step ${pickedUp ? 'done' : 'current'}`}>
            <span className="delivery-progress-dot">{pickedUp ? '✓' : '1'}</span>
            <span className="delivery-progress-label">Pickup</span>
          </div>
          <div className={`delivery-progress-line ${pickedUp ? 'done' : ''}`} />
          <div className={`delivery-progress-step ${pickedUp ? 'current' : ''}`}>
            <span className="delivery-progress-dot">2</span>
            <span className="delivery-progress-label">Deliver</span>
          </div>
        </div>

        <div className="delivery-active-header">
          <span className="badge badge-primary">{activeOrder.shopName}</span>
          <span className="delivery-active-total">{activeOrder.total.toLocaleString()} FCFA</span>
        </div>

        <div className="delivery-items">
          {activeOrder.items.map(i => (
            <div key={i.id} className="delivery-item-row">
              <span>{i.quantity}× {i.name}</span>
            </div>
          ))}
        </div>

        {activeOrder.readyPhotoUrl && (
          <div className="delivery-shop-proof">
            <span className="delivery-photo-confirmed-badge">✓</span>
            Shop photographed the handoff
          </div>
        )}

        {activeOrder.notes && (
          <div className="delivery-notes">📝 {activeOrder.notes}</div>
        )}

        <button type="button" className="btn btn-secondary btn-sm delivery-map-btn" onClick={() => onShowMap(activeOrder.deliveryAddress)}>
          🗺 {activeOrder.deliveryAddress}
        </button>

        {activeOrder.status === 'assigned' && (
          <div className="delivery-step">
            <div className="delivery-step-title">Step 1 — Confirm pickup from shop</div>
            {!activeOrder.pickupPhotoUrl ? (
              <label className="btn btn-secondary btn-full delivery-photo-btn">
                {uploadingProof ? <Spinner size="sm" /> : '📷 Take photo of items received'}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  hidden
                  disabled={uploadingProof}
                  onChange={e => { const f = e.target.files?.[0]; if (f) onUploadProof(f); }}
                />
              </label>
            ) : (
              <>
                <div className="delivery-photo-confirmed">
                  <span className="delivery-photo-confirmed-badge">✓</span>
                  Photo captured
                </div>
                <button type="button" className="btn btn-primary btn-full" disabled={confirmingPickup} onClick={onConfirmPickup}>
                  {confirmingPickup ? <Spinner size="sm" white /> : 'Start Delivery →'}
                </button>
              </>
            )}
          </div>
        )}

        {activeOrder.status === 'in_delivery' && (
          <div className="delivery-step">
            <div className="delivery-step-title">Step 2 — Confirm handoff to {activeOrder.customerName ?? 'customer'}</div>
            <p className="delivery-step-hint">Ask for their 4-digit code, or have them scan your QR instead.</p>
            <div className="delivery-code-row">
              <input
                className="input-field"
                inputMode="numeric"
                maxLength={4}
                placeholder="0000"
                value={code}
                onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
              />
              <button
                type="button"
                className="btn btn-primary"
                disabled={code.length !== 4 || confirmingCode}
                onClick={() => onSubmitCode(code)}
              >
                {confirmingCode ? <Spinner size="sm" white /> : 'Confirm'}
              </button>
            </div>
            {codeError && <div className="auth-error">{codeError}</div>}
            <button type="button" className="btn btn-ghost btn-full delivery-qr-btn" onClick={onOpenMyQr}>
              ▦ Show my QR instead
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="deliveries-section">
      <div className="deliveries-header">
        <span className="offers-title">Ready for Pickup</span>
        {claimable.length > 0 && <span className="offers-count">{claimable.length} nearby</span>}
      </div>
      {claimable.length === 0 ? (
        <EmptyState
          icon={online ? '📦' : '😴'}
          title={online ? 'No orders ready yet…' : 'You are offline'}
          description={online ? 'Shop orders ready for pickup will appear here.' : 'Go online to start receiving deliveries.'}
        />
      ) : (
        claimable.map(o => (
          <div key={o.id} className="card delivery-claim-card">
            <div className="delivery-claim-header">
              <span className="badge badge-primary">{o.shopName}</span>
              <span className="delivery-active-total">{o.deliveryFee.toLocaleString()} FCFA fee</span>
            </div>
            <div className="delivery-items">
              {o.items.map(i => <div key={i.id} className="delivery-item-row"><span>{i.quantity}× {i.name}</span></div>)}
            </div>
            <div className="delivery-claim-address">📍 {o.deliveryAddress}</div>
            <button
              type="button"
              className="btn btn-primary btn-full"
              disabled={claimingId === o.id}
              onClick={() => onClaim(o.id)}
            >
              {claimingId === o.id ? <Spinner size="sm" white /> : 'Claim Delivery'}
            </button>
          </div>
        ))
      )}
    </div>
  );
}
