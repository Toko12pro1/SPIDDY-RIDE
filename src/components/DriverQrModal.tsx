import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import './QrScanModal.css';

type Props = {
  visible: boolean;
  driverId: string;
  driverName: string;
  onClose: () => void;
};

export default function DriverQrModal({ visible, driverId, driverName, onClose }: Props) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    QRCode.toDataURL(`MOTORUSH-DRIVER:${driverId}`, { width: 280, margin: 1 })
      .then(url => { if (!cancelled) setDataUrl(url); });
    return () => { cancelled = true; };
  }, [visible, driverId]);

  if (!visible) return null;

  return (
    <div className="qr-scan-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="qr-scan-modal" onClick={e => e.stopPropagation()}>
        <header>
          <h3 className="page-title">My QR Code</h3>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Close">✕</button>
        </header>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: 'var(--space-6)', gap: 'var(--space-4)' }}>
          {dataUrl ? (
            <img src={dataUrl} alt="Your driver QR code" width={220} height={220} style={{ borderRadius: 'var(--radius-lg)' }} />
          ) : (
            <div style={{ width: 220, height: 220 }} />
          )}
          <div style={{ fontWeight: 'var(--weight-bold)', color: 'var(--text-primary)' }}>{driverName}</div>
        </div>
        <p className="qr-scan-hint">Have the customer scan this in their app to confirm delivery</p>
      </div>
    </div>
  );
}
