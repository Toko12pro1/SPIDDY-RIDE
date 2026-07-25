import React, { useEffect, useState } from 'react';
import { navigate } from '../router';
import { supabase } from '../lib/supabase';
import { useProfile } from '../contexts/ProfileContext';
import { getOrCreateSupportConversation } from '../services/messaging.service';
import { ChatModal } from './chat/ChatModal';
import './SuspendedGate.css';

export default function SuspendedGate() {
  const { profile, logout } = useProfile();
  const [reason, setReason] = useState<string | null>(null);
  const [chatId, setChatId] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    supabase
      .from('violations')
      .select('reason')
      .eq('profile_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setReason(data?.reason ?? null));
  }, [profile]);

  const handleLogout = async () => { await logout(); navigate('/login'); };

  async function openSupport() {
    if (!profile) return;
    const { conversation } = await getOrCreateSupportConversation(profile.id);
    if (conversation) setChatId(conversation.id);
  }

  return (
    <div className="suspended-gate">
      <div className="suspended-card card">
        <div className="suspended-icon">🚫</div>
        <h2>Account Suspended</h2>
        <p>Your MotoRush account has been suspended and can't be used right now.</p>
        {reason && <div className="suspended-reason">"{reason}"</div>}
        <p className="suspended-hint">If you believe this is a mistake, message our support team below.</p>
        <button type="button" className="btn btn-primary btn-full suspended-support-btn" onClick={openSupport}>
          💬 Message Support
        </button>
        <button type="button" className="btn btn-ghost" onClick={handleLogout}>🚪 Logout</button>
      </div>

      {chatId && profile && (
        <ChatModal
          conversationId={chatId}
          currentUserId={profile.id}
          currentUserRole={profile.role}
          title="MotoRush Support"
          subtitle="Account suspension"
          onClose={() => setChatId(null)}
        />
      )}
    </div>
  );
}
