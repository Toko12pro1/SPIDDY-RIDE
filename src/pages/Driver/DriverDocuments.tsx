import React, { useState } from 'react';
import { uploadDriverDocument } from '../../services/auth.service';
import { useProfile } from '../../contexts/ProfileContext';
import { Spinner } from '../../components/ui/Spinner';
import './DriverDocuments.css';

type DocType = 'license' | 'id_doc';

const DOCS: { type: DocType; icon: string; label: string; hint: string }[] = [
  { type: 'license', icon: '📄', label: 'Driving License', hint: 'Clear photo of your motorcycle license' },
  { type: 'id_doc',  icon: '🪪', label: 'National ID',     hint: 'Front of your national ID card' },
];

export function DriverDocuments() {
  const { profile, driverRecord, refreshProfile } = useProfile();
  const [uploading, setUploading] = useState<DocType | null>(null);
  const [done, setDone] = useState<Record<DocType, boolean>>({
    license: !!driverRecord?.licenseUrl,
    id_doc: !!driverRecord?.idDocUrl,
  });
  const [error, setError] = useState('');

  async function handleFile(type: DocType, file: File | undefined) {
    if (!file || !profile) return;
    if (file.size > 5 * 1024 * 1024) { setError('File too large (max 5 MB).'); return; }
    setError('');
    setUploading(type);
    const { error: upErr } = await uploadDriverDocument(profile.id, file, type);
    setUploading(null);
    if (upErr) { setError(upErr); return; }
    setDone(prev => ({ ...prev, [type]: true }));
    refreshProfile();
  }

  return (
    <div className="driver-docs-upload">
      <div className="driver-docs-title">Upload your documents</div>
      <div className="driver-docs-sub">Admin will review and approve your account.</div>

      {DOCS.map(d => (
        <div key={d.type} className={`doc-upload-row ${done[d.type] ? 'uploaded' : ''}`}>
          <div className="doc-upload-icon">{d.icon}</div>
          <div className="doc-upload-info">
            <div className="doc-upload-label">{d.label}</div>
            <div className="doc-upload-hint">{done[d.type] ? '✓ Uploaded — pending review' : d.hint}</div>
          </div>
          <label className="doc-upload-btn">
            {uploading === d.type ? <Spinner size="sm" /> : done[d.type] ? 'Replace' : 'Upload'}
            <input
              type="file"
              accept="image/*,application/pdf"
              hidden
              disabled={uploading !== null}
              onChange={e => handleFile(d.type, e.target.files?.[0])}
            />
          </label>
        </div>
      ))}

      {error && <div className="form-error-msg doc-upload-error">{error}</div>}
    </div>
  );
}
