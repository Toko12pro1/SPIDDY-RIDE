import React, { useEffect, useState } from 'react';
import { getFareRules, updateFareRules } from '../../services/admin.service';
import { Spinner } from '../../components/ui/Spinner';

type FareRules = { baseFare: number; perKm: number; perMinute: number; studentDiscount: number; workerDiscount: number; gracePeriod: number; noShowPenalty: number; maxDetourPct: number };

const ZONES = ['Zone 1 – Douala Centre', 'Zone 2 – Akwa', 'Zone 3 – Bonamoussadi', 'Zone 4 – Deido'];

function NumInput({ label, value, onChange, unit = '', min = 0, hint }: { label: string; value: number; onChange: (v: number) => void; unit?: string; min?: number; hint?: string }) {
  return (
    <div className="settings-row">
      <div className="settings-row-info">
        <div className="settings-row-label">{label}</div>
        {hint && <div className="settings-row-sub">{hint}</div>}
      </div>
      <div className="settings-row-control" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <input
          type="number"
          min={min}
          value={value}
          onChange={e => onChange(Number(e.target.value))}
          className="input-field"
          style={{ width: 100, textAlign: 'right' }}
          aria-label={label}
        />
        {unit && <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{unit}</span>}
      </div>
    </div>
  );
}

export default function AdminSettings() {
  const [rules, setRules] = useState<FareRules>({ baseFare: 500, perKm: 50, perMinute: 10, studentDiscount: 15, workerDiscount: 10, gracePeriod: 5, noShowPenalty: 1000, maxDetourPct: 10 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [maintenance, setMaintenance] = useState(false);
  const [commission, setCommission] = useState(15);

  useEffect(() => {
    getFareRules().then(({ rules: r }) => {
      if (r) setRules(r);
      setLoading(false);
    });
  }, []);

  async function handleSaveFares() {
    setSaving(true);
    await updateFareRules(rules as any);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  if (loading) return <div className="loading-center"><Spinner size="lg" /></div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Settings</div>
          <div className="page-subtitle">Platform configuration & fare rules</div>
        </div>
      </div>

      {saved && <div className="form-success-msg" style={{ marginBottom: 'var(--space-5)' }}>✓ Settings saved successfully</div>}

      {/* Platform */}
      <div className="settings-section">
        <div className="settings-section-title">Platform</div>
        <div className="settings-card">
          <div className="settings-row">
            <div className="settings-row-info">
              <div className="settings-row-label">Platform Name</div>
              <div className="settings-row-sub">Displayed to all users</div>
            </div>
            <div className="settings-row-control">
              <input className="input-field" defaultValue="MotoRush" aria-label="Platform name" style={{ width: 160 }} />
            </div>
          </div>
          <div className="settings-row">
            <div className="settings-row-info">
              <div className="settings-row-label">Platform Commission</div>
              <div className="settings-row-sub">Percentage taken from each ride/order</div>
            </div>
            <div className="settings-row-control" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input type="number" min={0} max={50} value={commission} onChange={e => setCommission(Number(e.target.value))} className="input-field" style={{ width: 80, textAlign: 'right' }} aria-label="Commission %" />
              <span style={{ color: 'var(--text-muted)', fontSize: 'var(--text-sm)' }}>%</span>
            </div>
          </div>
          <div className="settings-row">
            <div className="settings-row-info">
              <div className="settings-row-label">Maintenance Mode</div>
              <div className="settings-row-sub">Temporarily block all new ride requests</div>
            </div>
            <div className="settings-row-control">
              <label className="toggle">
                <input type="checkbox" checked={maintenance} onChange={e => setMaintenance(e.target.checked)} aria-label="Maintenance mode" />
                <div className="toggle-track">
                  <div className="toggle-thumb" />
                </div>
              </label>
            </div>
          </div>
          <div className="settings-row">
            <div className="settings-row-info">
              <div className="settings-row-label">Active Zones</div>
              <div className="settings-row-sub">{ZONES.join(' · ')}</div>
            </div>
            <div className="settings-row-control">
              <span className="badge badge-accent">{ZONES.length} zones</span>
            </div>
          </div>
        </div>
      </div>

      {/* Fare Rules */}
      <div className="settings-section">
        <div className="settings-section-title">Fare Rules</div>
        <div className="settings-card">
          <NumInput label="Base Fare" value={rules.baseFare} onChange={v => setRules(r => ({ ...r, baseFare: v }))} unit="CFA" hint="Charged at the start of every ride" />
          <NumInput label="Per Kilometre" value={rules.perKm} onChange={v => setRules(r => ({ ...r, perKm: v }))} unit="CFA/km" />
          <NumInput label="Per Minute" value={rules.perMinute} onChange={v => setRules(r => ({ ...r, perMinute: v }))} unit="CFA/min" />
          <NumInput label="Student Discount" value={rules.studentDiscount} onChange={v => setRules(r => ({ ...r, studentDiscount: v }))} unit="%" min={0} hint="Applied to student profile rides" />
          <NumInput label="Worker Discount" value={rules.workerDiscount} onChange={v => setRules(r => ({ ...r, workerDiscount: v }))} unit="%" min={0} />
          <NumInput label="Grace Period" value={rules.gracePeriod} onChange={v => setRules(r => ({ ...r, gracePeriod: v }))} unit="min" hint="Time before no-show penalty applies" />
          <NumInput label="No-Show Penalty" value={rules.noShowPenalty} onChange={v => setRules(r => ({ ...r, noShowPenalty: v }))} unit="CFA" />
          <NumInput label="Max Detour" value={rules.maxDetourPct} onChange={v => setRules(r => ({ ...r, maxDetourPct: v }))} unit="%" hint="Max extra distance for parcel delivery" />
        </div>
        <div style={{ marginTop: 'var(--space-4)', display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
          <button type="button" className="btn btn-primary" onClick={handleSaveFares} disabled={saving}>
            {saving ? <><Spinner size="sm" white /> Saving…</> : '💾 Save Fare Rules'}
          </button>
        </div>
      </div>
    </div>
  );
}
