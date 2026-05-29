import React, { createContext, useContext, useState, useCallback, useRef } from 'react';

type ToastType = 'success' | 'error' | 'warning' | 'info';

interface Toast {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
}

interface ToastContextType {
  toasts: Toast[];
  toast: (message: string, type?: ToastType, duration?: number) => void;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

const TYPE_STYLES: Record<ToastType, { bg: string; color: string; icon: string }> = {
  success: { bg: 'var(--accent)',  color: '#fff', icon: '✓' },
  error:   { bg: 'var(--danger)',  color: '#fff', icon: '✕' },
  warning: { bg: 'var(--warning)', color: '#fff', icon: '!' },
  info:    { bg: 'var(--primary)', color: '#fff', icon: 'i' },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timerMap = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const dismiss = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
    clearTimeout(timerMap.current[id]);
    delete timerMap.current[id];
  }, []);

  const toast = useCallback((message: string, type: ToastType = 'info', duration = 3500) => {
    const id = Math.random().toString(36).slice(2);
    setToasts(prev => [...prev, { id, type, message, duration }]);
    timerMap.current[id] = setTimeout(() => dismiss(id), duration);
  }, [dismiss]);

  return (
    <ToastContext.Provider value={{ toasts, toast, dismiss }}>
      {children}
      <ToastContainer toasts={toasts} dismiss={dismiss} />
    </ToastContext.Provider>
  );
}

function ToastContainer({ toasts, dismiss }: { toasts: Toast[]; dismiss: (id: string) => void }) {
  if (!toasts.length) return null;
  return (
    <div style={{
      position: 'fixed',
      bottom: 'calc(var(--bottom-nav-height, 0px) + 16px)',
      right: 16,
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      zIndex: 'var(--z-toast)',
      maxWidth: 360,
      pointerEvents: 'none',
    }}>
      {toasts.map(t => {
        const s = TYPE_STYLES[t.type];
        return (
          <div
            key={t.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '12px 16px',
              background: s.bg,
              color: s.color,
              borderRadius: 12,
              boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
              fontSize: 'var(--text-sm)',
              fontWeight: 500,
              pointerEvents: 'all',
              animation: 'slideInRight 0.3s var(--ease-out)',
            }}
            onClick={() => dismiss(t.id)}
          >
            <span style={{ width: 20, height: 20, borderRadius: '50%', background: 'rgba(255,255,255,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
              {s.icon}
            </span>
            <span style={{ flex: 1 }}>{t.message}</span>
            <button type="button" onClick={() => dismiss(t.id)} style={{ background: 'none', border: 'none', color: 'inherit', opacity: 0.7, cursor: 'pointer', fontSize: 16, lineHeight: 1, padding: 0, marginLeft: 4 }}>×</button>
          </div>
        );
      })}
    </div>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx.toast;
}

// Add animation keyframe to document once
if (typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.textContent = `@keyframes slideInRight { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }`;
  document.head.appendChild(style);
}
