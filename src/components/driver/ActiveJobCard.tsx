import React from 'react';
import type { Job as JobModel, JobStatus } from '../../models/driverModel';
import './ActiveJobCard.css';

type Props = {
  job: JobModel;
  onUpdateStatus: (status: JobStatus) => void;
  pickupCountdown: number | null;
  onShowMap?: (location: string) => void;
};

const STEPS: { key: JobStatus; label: string }[] = [
  { key: 'assigned', label: 'Assigned' },
  { key: 'on_way',   label: 'On Way'   },
  { key: 'arrived',  label: 'Arrived'  },
  { key: 'started',  label: 'Started'  },
  { key: 'completed',label: 'Done'     },
];

const STATUS_ORDER = STEPS.map(s => s.key);

export default function ActiveJobCard({ job, onUpdateStatus, pickupCountdown, onShowMap }: Props) {
  const currentIdx = STATUS_ORDER.indexOf(job.status as JobStatus);

  return (
    <div className="active-job-card">
      <div className="active-job-header">
        <div>
          <div className="active-job-title">
            {job.type === 'parcel' ? '📦 Parcel Delivery' : '🏍️ Ride'}
          </div>
          <div className="active-job-route-text">
            {job.pickup} → {job.dropoff}
          </div>
        </div>
        <div className="active-job-fare">{job.fare.toLocaleString()} CFA</div>
      </div>

      <div className="active-job-body">
        {/* Progress Steps */}
        <div className="job-steps">
          {STEPS.slice(0, -1).map((step, i) => {
            const stepIdx = STATUS_ORDER.indexOf(step.key);
            const isDone   = stepIdx < currentIdx;
            const isActive = stepIdx === currentIdx;
            return (
              <React.Fragment key={step.key}>
                <div className="job-step">
                  <div className={`job-step-circle ${isDone ? 'done' : isActive ? 'active' : ''}`}>
                    {isDone ? '✓' : i + 1}
                  </div>
                  <div className="job-step-label">{step.label}</div>
                </div>
                {i < STEPS.length - 2 && (
                  <div className={`job-step-line ${isDone ? 'done' : ''}`} />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Pickup countdown */}
        {job.status === 'arrived' && pickupCountdown !== null && (
          <div className="countdown-strip">
            <span className="countdown-label">No-show timer</span>
            <span className="countdown-timer">{pickupCountdown}s</span>
          </div>
        )}

        {/* Action buttons per status */}
        <div className="offer-actions">
          {job.status === 'assigned' && (
            <>
              <button
                type="button"
                className="offer-accept"
                onClick={() => window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(job.pickup)}`, '_blank')}
              >
                🗺 Navigate
              </button>
              {onShowMap && (
                <button type="button" className="offer-reject" onClick={() => onShowMap(job.pickup)}>Map</button>
              )}
              <button type="button" className="offer-reject" onClick={() => onUpdateStatus('on_way')}>
                Go →
              </button>
            </>
          )}
          {job.status === 'on_way' && (
            <button type="button" className="offer-accept span-full" onClick={() => onUpdateStatus('arrived')}>
              ✓ I've Arrived
            </button>
          )}
          {job.status === 'arrived' && (
            <>
              <button type="button" className="offer-accept" onClick={() => onUpdateStatus('started')}>
                ▶ Start Trip
              </button>
              <button type="button" className="offer-reject" onClick={() => onUpdateStatus('cancelled')}>
                No-show
              </button>
            </>
          )}
          {job.status === 'started' && (
            <button type="button" className="offer-accept span-full" onClick={() => onUpdateStatus('completed')}>
              ✓ Complete Trip
            </button>
          )}
          {job.status === 'cancelled' && (
            <div className="job-cancelled-text">
              Job cancelled
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
