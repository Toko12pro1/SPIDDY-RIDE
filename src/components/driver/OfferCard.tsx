import React from 'react';
import type { Offer as OfferModel } from '../../models/driverModel';

type Props = {
  offer: OfferModel;
  onAccept: (id: string) => void;
  onReject: (id: string) => void;
  onShowMap?: (location: string) => void;
};

const TYPE_META: Record<string, { icon: string; label: string; cls: string }> = {
  ride:   { icon: '🏍️', label: 'Ride',       cls: 'ride'   },
  cheap:  { icon: '💸', label: 'Cheap Ride', cls: 'cheap'  },
  parcel: { icon: '📦', label: 'Parcel',     cls: 'parcel' },
};

export default function OfferCard({ offer, onAccept, onReject, onShowMap }: Props) {
  const meta = TYPE_META[offer.type] ?? TYPE_META.ride;

  return (
    <div className={`offer-card ${meta.cls}`}>
      <div className="offer-top">
        <div className="offer-type-badge">{meta.icon}</div>
        <div className="offer-info">
          <div className="offer-type-name">{meta.label}</div>
          <div className="offer-route">
            <div className="offer-loc">
              <span className="offer-loc-dot pickup" />
              {offer.pickup}
            </div>
            <div className="offer-loc">
              <span className="offer-loc-dot dropoff" />
              {offer.dropoff}
            </div>
          </div>
          {offer.note && (
            <div className="offer-note">{offer.note}</div>
          )}
        </div>
        <div className="offer-fare">
          <div className="offer-fare-amount">{offer.fare.toLocaleString()} CFA</div>
          <div className="offer-distance">{offer.distanceToPickup} away</div>
        </div>
      </div>

      <div className="offer-actions">
        <button type="button" className="offer-accept" onClick={() => onAccept(offer.id)}>
          ✓ Accept
        </button>
        {onShowMap && (
          <button type="button" className="offer-reject" onClick={() => onShowMap(offer.pickup)}>
            🗺
          </button>
        )}
        <button type="button" className="offer-reject" onClick={() => onReject(offer.id)}>
          ✕ Skip
        </button>
      </div>
    </div>
  );
}
