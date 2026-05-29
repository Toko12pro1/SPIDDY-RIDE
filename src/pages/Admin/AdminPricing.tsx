import React, { useEffect, useState } from 'react';
import { getFareRules, getPromotions, createPromotion, togglePromotion, deletePromotion } from '../../services/admin.service';
import { Spinner } from '../../components/ui/Spinner';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { useToast } from '../../components/ui/Toast';

type FareRules = { baseFare: number; perKm: number; perMinute: number; studentDiscount: number; workerDiscount: number; gracePeriod: number; noShowPenalty: number; maxDetourPct: number };
type Promotion = { id: string; name: string; description: string; discount: number; applicable_to: string[]; active: boolean; usage_count: number };

export default function AdminPricing() {
  const toast = useToast();
  const [fareRules, setFareRules] = useState<FareRules | null>(null);
  const [promos, setPromos] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);

  // Fare preview
  const [previewKm, setPreviewKm] = useState(5);
  const [previewType, setPreviewType] = useState<'regular' | 'student' | 'worker'>('regular');

  // New promo form
  const [showForm, setShowForm] = useState(false);
  const [pName, setPName] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pDiscount, setPDiscount] = useState(10);
  const [pTargets, setPTargets] = useState<string[]>(['regular']);
  const [saving, setSaving] = useState(false);

  async function load() {
    const [{ rules }, { promotions }] = await Promise.all([getFareRules(), getPromotions()]);
    if (rules) setFareRules(rules);
    setPromos((promotions as Promotion[]) ?? []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  function previewFare(): number {
    if (!fareRules) return 0;
    const base = fareRules.baseFare + previewKm * fareRules.perKm;
    const disc = previewType === 'student' ? fareRules.studentDiscount : previewType === 'worker' ? fareRules.workerDiscount : 0;
    return Math.round(base * (1 - disc / 100));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!pName.trim()) { toast('Promotion name is required.', 'warning'); return; }
    setSaving(true);
    const { error } = await createPromotion({ name: pName.trim(), description: pDesc.trim(), discount: pDiscount, applicableTo: pTargets });
    setSaving(false);
    if (error) { toast(error, 'error'); return; }
    toast('Promotion created.', 'success');
    setShowForm(false); setPName(''); setPDesc(''); setPDiscount(10); setPTargets(['regular']);
    await load();
  }

  async function handleToggle(p: Promotion) {
    await togglePromotion(p.id, !p.active);
    setPromos(prev => prev.map(x => x.id === p.id ? { ...x, active: !x.active } : x));
  }

  async function handleDelete(id: string) {
    await deletePromotion(id);
    toast('Promotion deleted.', 'success');
    setPromos(prev => prev.filter(x => x.id !== id));
  }

  function toggleTarget(t: string) {
    setPTargets(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]);
  }

  if (loading) return <div className="loading-center"><Spinner size="lg" /></div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Pricing &amp; Promotions</div>
          <div className="page-subtitle">Fare rules and promotional campaigns</div>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowForm(v => !v)}>+ New Promotion</button>
      </div>

      {/* Fare rules summary + live preview */}
      <div className="grid-2 pricing-top-grid">
        <div className="chart-card">
          <div className="chart-card-header"><div className="chart-card-title">Current Fare Rules</div></div>
          {fareRules && (
            <div>
              <div className="detail-row"><span className="detail-row-label">Base fare</span><span className="detail-row-val">{fareRules.baseFare} CFA</span></div>
              <div className="detail-row"><span className="detail-row-label">Per km</span><span className="detail-row-val">{fareRules.perKm} CFA</span></div>
              <div className="detail-row"><span className="detail-row-label">Per minute</span><span className="detail-row-val">{fareRules.perMinute} CFA</span></div>
              <div className="detail-row"><span className="detail-row-label">Student discount</span><span className="detail-row-val">{fareRules.studentDiscount}%</span></div>
              <div className="detail-row"><span className="detail-row-label">Worker discount</span><span className="detail-row-val">{fareRules.workerDiscount}%</span></div>
              <div className="detail-row"><span className="detail-row-label">No-show penalty</span><span className="detail-row-val">{fareRules.noShowPenalty} CFA</span></div>
              <p className="form-hint pricing-edit-hint">Edit these in Settings → Fare Rules.</p>
            </div>
          )}
        </div>

        <div className="chart-card">
          <div className="chart-card-header"><div className="chart-card-title">Live Fare Preview</div></div>
          <div className="fare-preview-controls">
            <label className="form-label" htmlFor="preview-km">Distance: {previewKm} km</label>
            <input id="preview-km" type="range" min={1} max={20} value={previewKm} onChange={e => setPreviewKm(Number(e.target.value))} className="fare-range" />
            <div className="filter-chips pricing-type-chips">
              {(['regular', 'student', 'worker'] as const).map(t => (
                <button key={t} type="button" className={`filter-chip ${previewType === t ? 'active' : ''}`} onClick={() => setPreviewType(t)}>{t}</button>
              ))}
            </div>
          </div>
          <div className="fare-preview-result">
            <span className="fare-preview-result-label">Estimated fare</span>
            <span className="fare-preview-result-amount">{previewFare().toLocaleString()} CFA</span>
          </div>
        </div>
      </div>

      {/* New promo form */}
      {showForm && (
        <div className="chart-card pricing-form-card">
          <div className="chart-card-header"><div className="chart-card-title">Create Promotion</div></div>
          <form onSubmit={handleCreate}>
            <div className="grid-2">
              <div className="auth-field">
                <label className="form-label" htmlFor="p-name">Name</label>
                <input id="p-name" className="input-field" value={pName} onChange={e => setPName(e.target.value)} placeholder="Student 15% Off" />
              </div>
              <div className="auth-field">
                <label className="form-label" htmlFor="p-disc">Discount %</label>
                <input id="p-disc" type="number" min={0} max={100} className="input-field" value={pDiscount} onChange={e => setPDiscount(Number(e.target.value))} />
              </div>
            </div>
            <div className="auth-field">
              <label className="form-label" htmlFor="p-desc">Description</label>
              <input id="p-desc" className="input-field" value={pDesc} onChange={e => setPDesc(e.target.value)} placeholder="Special discount for students" />
            </div>
            <div className="auth-field">
              <label className="form-label">Applicable to</label>
              <div className="filter-chips">
                {['regular', 'student', 'worker'].map(t => (
                  <button key={t} type="button" className={`filter-chip ${pTargets.includes(t) ? 'active' : ''}`} onClick={() => toggleTarget(t)}>{t}</button>
                ))}
              </div>
            </div>
            <div className="pricing-form-actions">
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? <Spinner size="sm" white /> : 'Create'}</button>
              <button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Promotions list */}
      <div className="section-title pricing-promos-title">Promotions ({promos.length})</div>
      {promos.length === 0 ? (
        <EmptyState icon="🎟️" title="No promotions yet" description="Create a promotion to offer discounts to your users." action={{ label: '+ New Promotion', onClick: () => setShowForm(true) }} />
      ) : (
        <div className="entity-grid">
          {promos.map(p => (
            <div key={p.id} className="card card-body promo-card">
              <div className="promo-card-header">
                <div>
                  <div className="promo-card-name">{p.name}</div>
                  <div className="promo-card-desc">{p.description}</div>
                </div>
                <div className="promo-card-discount">{p.discount}%</div>
              </div>
              <div className="promo-card-targets">
                {(p.applicable_to ?? []).map(t => <Badge key={t} variant="neutral">{t}</Badge>)}
              </div>
              <div className="promo-card-footer">
                <label className="toggle">
                  <input type="checkbox" checked={p.active} onChange={() => handleToggle(p)} aria-label="Toggle promotion" />
                  <div className="toggle-track"><div className="toggle-thumb" /></div>
                </label>
                <span className="promo-active-label">{p.active ? 'Active' : 'Inactive'}</span>
                <button type="button" className="btn btn-ghost btn-sm promo-delete" onClick={() => handleDelete(p.id)}>🗑</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
