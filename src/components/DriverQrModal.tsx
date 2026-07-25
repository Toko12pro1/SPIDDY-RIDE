import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Avatar } from './ui/Avatar';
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
    QRCode.toDataURL(`MOTORUSH-DRIVER:${driverId}`, {
      width: 240, margin: 0, color: { dark: '#0F172A', light: '#00000000' },
    }).then(url => { if (!cancelled) setDataUrl(url); });
    return () => { cancelled = true; };
  }, [visible, driverId]);

  if (!visible) return null;

  return (
    <div className="qr-scan-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="qr-scan-modal driver-badge-modal" onClick={e => e.stopPropagation()}>
        <div className="driver-badge">
          <button className="btn btn-ghost driver-badge-close" onClick={onClose} aria-label="Close">✕</button>
          <div className="driver-badge-band">
            <Avatar name={driverName} size="lg" />
            <div className="driver-badge-name">{driverName}</div>
            <div className="driver-badge-tag">🏍️ MotoRush Verified Driver</div>
          </div>
          <div className="driver-badge-qr-wrap">
            {dataUrl ? (
              <img src={dataUrl} alt="Your driver QR code" className="driver-badge-qr" />
            ) : (
              <div className="driver-badge-qr driver-badge-qr-loading" />
            )}
          </div>
        </div>
        <p className="qr-scan-hint">Have the customer scan this in their app to confirm delivery</p>
      </div>
    </div>
  );
}
