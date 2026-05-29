import React from 'react';
import { ChatPanel } from './ChatPanel';
import './ChatPanel.css';

interface ChatModalProps {
  conversationId: string;
  currentUserId: string;
  currentUserRole: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
}

export function ChatModal(props: ChatModalProps) {
  return (
    <div className="chat-modal-backdrop" onClick={props.onClose}>
      <div className="chat-modal" onClick={e => e.stopPropagation()}>
        <ChatPanel {...props} />
      </div>
    </div>
  );
}
