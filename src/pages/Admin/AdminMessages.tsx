import React, { useEffect, useState } from 'react';
import { getSupportConversations } from '../../services/messaging.service';
import { Conversation } from '../../types/messaging.types';
import { useAdminAuth } from '../../contexts/AdminAuthContext';
import { ChatPanel } from '../../components/chat/ChatPanel';
import { Avatar } from '../../components/ui/Avatar';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { supabase } from '../../lib/supabase';

export default function AdminMessages() {
  const { adminProfile } = useAdminAuth();
  const [convos, setConvos] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Conversation | null>(null);

  async function load() {
    const { conversations } = await getSupportConversations();
    setConvos(conversations);
    setLoading(false);
  }

  useEffect(() => {
    load();
    const channel = supabase
      .channel('admin-support')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations', filter: 'kind=eq.support' }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  function timeAgo(iso: string) {
    return new Date(iso).toLocaleString('fr-CM', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Messages</div>
          <div className="page-subtitle">Support conversations from customers &amp; drivers</div>
        </div>
      </div>

      <div className="messages-layout">
        <div className="messages-list-col">
          {loading ? (
            <div className="loading-center"><Spinner size="md" /></div>
          ) : convos.length === 0 ? (
            <EmptyState icon="💬" title="No conversations" description="Support messages from users will appear here." />
          ) : (
            convos.map(c => (
              <button
                key={c.id}
                type="button"
                className={`conv-item ${selected?.id === c.id ? 'active' : ''}`}
                onClick={() => setSelected(c)}
              >
                <Avatar name={c.customerName ?? 'User'} size="md" />
                <div className="conv-item-info">
                  <div className="conv-item-name">{c.customerName ?? 'User'}</div>
                  <div className="conv-item-preview">{c.lastMessage ?? 'No messages yet'}</div>
                </div>
                <div className="conv-item-time">{timeAgo(c.lastMessageAt)}</div>
              </button>
            ))
          )}
        </div>

        <div className="messages-chat-col">
          {selected && adminProfile ? (
            <ChatPanel
              conversationId={selected.id}
              currentUserId={adminProfile.id}
              currentUserRole="admin"
              title={selected.customerName ?? 'User'}
              subtitle="Support conversation"
            />
          ) : (
            <div className="messages-placeholder">
              <div className="messages-placeholder-icon">💬</div>
              <div>Select a conversation to reply</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
