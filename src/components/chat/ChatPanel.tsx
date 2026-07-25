import React, { useEffect, useRef, useState } from 'react';
import { Message } from '../../types/messaging.types';
import { getMessages, sendMessage, subscribeToMessages, markConversationRead } from '../../services/messaging.service';
import { Spinner } from '../ui/Spinner';
import './ChatPanel.css';

interface ChatPanelProps {
  conversationId: string;
  currentUserId: string;
  currentUserRole: string;
  title: string;
  subtitle?: string;
  initialDraft?: string;
  onClose?: () => void;
}

export function ChatPanel({ conversationId, currentUserId, currentUserRole, title, subtitle, initialDraft, onClose }: ChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState(initialDraft ?? '');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<ReturnType<typeof subscribeToMessages> | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getMessages(conversationId).then(({ messages: m }) => {
      if (!active) return;
      setMessages(m);
      setLoading(false);
      markConversationRead(conversationId, currentUserId);
    });

    channelRef.current = subscribeToMessages(conversationId, (msg) => {
      setMessages(prev => prev.some(x => x.id === msg.id) ? prev : [...prev, msg]);
      if (msg.senderId !== currentUserId) markConversationRead(conversationId, currentUserId);
    });

    return () => { active = false; channelRef.current?.unsubscribe(); };
  }, [conversationId, currentUserId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    setDraft('');
    const { message, error } = await sendMessage(conversationId, currentUserId, currentUserRole, body);
    setSending(false);
    if (error) { setDraft(body); return; }
    if (message) setMessages(prev => prev.some(x => x.id === message.id) ? prev : [...prev, message]);
  }

  function timeOf(iso: string) {
    return new Date(iso).toLocaleTimeString('fr-CM', { hour: '2-digit', minute: '2-digit' });
  }

  return (
    <div className="chat-panel">
      <div className="chat-header">
        <div className="chat-header-info">
          <div className="chat-title">{title}</div>
          {subtitle && <div className="chat-subtitle">{subtitle}</div>}
        </div>
        {onClose && <button type="button" className="chat-close" onClick={onClose}>×</button>}
      </div>

      <div className="chat-body">
        {loading ? (
          <div className="chat-loading"><Spinner size="md" /></div>
        ) : messages.length === 0 ? (
          <div className="chat-empty">No messages yet. Say hello 👋</div>
        ) : (
          messages.map(m => (
            <div key={m.id} className={`chat-msg ${m.senderId === currentUserId ? 'mine' : 'theirs'}`}>
              <div className="chat-bubble">{m.body}</div>
              <div className="chat-time">{timeOf(m.createdAt)}</div>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <form className="chat-input-row" onSubmit={handleSend}>
        <input
          className="chat-input"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          placeholder="Type a message…"
          aria-label="Message"
        />
        <button type="submit" className="chat-send" disabled={sending || !draft.trim()}>
          {sending ? <Spinner size="sm" white /> : '➤'}
        </button>
      </form>
    </div>
  );
}
