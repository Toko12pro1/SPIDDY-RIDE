import React, { useEffect, useState } from 'react';
import { getNotifications, sendNotification } from '../../services/messaging.service';
import { useAdminAuth } from '../../contexts/AdminAuthContext';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Spinner } from '../../components/ui/Spinner';
import { useToast } from '../../components/ui/Toast';

type Audience = 'all' | 'customers' | 'drivers';

export default function AdminNotifications() {
  const { adminProfile } = useAdminAuth();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<Audience>('all');
  const [sending, setSending] = useState(false);
  const [log, setLog] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    const { notifications } = await getNotifications();
    setLog(notifications ?? []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) { toast('Title and message are required.', 'warning'); return; }
    if (!adminProfile) { toast('Not authenticated.', 'error'); return; }
    setSending(true);
    const { error } = await sendNotification({ title: title.trim(), body: body.trim(), audience, createdBy: adminProfile.id });
    setSending(false);
    if (error) { toast(error, 'error'); return; }
    toast('Notification sent.', 'success');
    setTitle(''); setBody('');
    await load();
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Notifications</div>
          <div className="page-subtitle">Send announcements to customers and drivers</div>
        </div>
      </div>

      <div className="grid-2">
        {/* Compose */}
        <div className="card card-body">
          <div className="detail-section-title notif-block-title">Compose Announcement</div>
          <form onSubmit={handleSend}>
            <div className="notif-field">
              <label className="form-label">Audience</label>
              <div className="filter-chips">
                {(['all', 'customers', 'drivers'] as Audience[]).map(a => (
                  <button key={a} type="button" className={`filter-chip ${audience === a ? 'active' : ''}`} onClick={() => setAudience(a)}>
                    {a === 'all' ? '👥 Everyone' : a === 'customers' ? '🧍 Customers' : '🏍️ Drivers'}
                  </button>
                ))}
              </div>
            </div>

            <div className="notif-field">
              <label className="form-label" htmlFor="notif-title">Title</label>
              <input id="notif-title" className="input-field" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. New fare update" maxLength={80} />
            </div>

            <div className="notif-field">
              <label className="form-label" htmlFor="notif-body">Message</label>
              <textarea id="notif-body" className="admin-textarea" value={body} onChange={e => setBody(e.target.value)} placeholder="Write your announcement here…" rows={4} maxLength={500} />
              <div className="form-hint">{body.length}/500 characters</div>
            </div>

            <button type="submit" className="btn btn-primary btn-full" disabled={sending}>
              {sending ? <Spinner size="sm" white /> : '🔔 Send Notification'}
            </button>
          </form>
        </div>

        {/* Log */}
        <div className="card card-body">
          <div className="detail-section-title notif-block-title">Sent Notifications</div>
          {loading ? (
            <div className="loading-center"><Spinner size="md" /></div>
          ) : log.length === 0 ? (
            <EmptyState icon="🔕" title="No notifications sent yet" />
          ) : log.map(n => (
            <div key={n.id} className="audit-row">
              <div className="audit-icon notif-icon">🔔</div>
              <div className="notif-row-body">
                <div className="audit-action">{n.title}</div>
                <div className="audit-detail">{n.body.slice(0, 80)}{n.body.length > 80 ? '…' : ''}</div>
                <div className="notif-badge-row">
                  <Badge variant={n.audience === 'all' ? 'neutral' : 'primary'}>
                    {n.audience === 'all' ? 'Everyone' : n.audience}
                  </Badge>
                </div>
              </div>
              <div className="audit-time">{new Date(n.created_at).toLocaleString('fr-CM', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' })}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
