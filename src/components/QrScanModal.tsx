import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import './QrScanModal.css';

type Props = {
  visible: boolean;
  title?: string;
  onDecode: (text: string) => void;
  onClose: () => void;
};

export default function QrScanModal({ visible, title = 'Scan QR code', onDecode, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;

    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        tick();
      } catch {
        if (!cancelled) setError('Camera access denied. Allow camera permission to scan.');
      }
    }

    function tick() {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height);
          if (code?.data) { onDecode(code.data); return; }
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    }

    start();
    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    };
  }, [visible, onDecode]);

  if (!visible) return null;

  return (
    <div className="qr-scan-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="qr-scan-modal" onClick={e => e.stopPropagation()}>
        <header>
          <h3 className="page-title">{title}</h3>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Close scanner">✕</button>
        </header>
        <div className="qr-scan-video-wrap">
          <video ref={videoRef} className="qr-scan-video" playsInline muted />
          <div className="qr-scan-frame">
            <span className="qr-scan-corner qr-scan-corner-tl" />
            <span className="qr-scan-corner qr-scan-corner-tr" />
            <span className="qr-scan-corner qr-scan-corner-bl" />
            <span className="qr-scan-corner qr-scan-corner-br" />
            <div className="qr-scan-line" />
          </div>
        </div>
        <canvas ref={canvasRef} hidden />
        {error && <div className="auth-error qr-scan-error">{error}</div>}
        <p className="qr-scan-hint">Point your camera at the driver's QR code</p>
      </div>
    </div>
  );
}
