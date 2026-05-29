export type ConversationKind = 'support' | 'ride';

export interface Conversation {
  id: string;
  kind: ConversationKind;
  customerId: string;
  driverId?: string;
  rideId?: string;
  subject?: string;
  lastMessage?: string;
  lastMessageAt: string;
  createdAt: string;
  // optional joined display fields
  customerName?: string;
  driverName?: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderRole: string;
  body: string;
  readAt?: string;
  createdAt: string;
}

export interface ConversationRow {
  id: string;
  kind: ConversationKind;
  customer_id: string;
  driver_id: string | null;
  ride_id: string | null;
  subject: string | null;
  last_message: string | null;
  last_message_at: string;
  created_at: string;
  customer?: { name: string } | null;
  driver?: { name: string } | null;
}

export interface MessageRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_role: string;
  body: string;
  read_at: string | null;
  created_at: string;
}

export function mapConversation(r: ConversationRow): Conversation {
  return {
    id: r.id,
    kind: r.kind,
    customerId: r.customer_id,
    driverId: r.driver_id ?? undefined,
    rideId: r.ride_id ?? undefined,
    subject: r.subject ?? undefined,
    lastMessage: r.last_message ?? undefined,
    lastMessageAt: r.last_message_at,
    createdAt: r.created_at,
    customerName: r.customer?.name,
    driverName: r.driver?.name,
  };
}

export function mapMessage(r: MessageRow): Message {
  return {
    id: r.id,
    conversationId: r.conversation_id,
    senderId: r.sender_id,
    senderRole: r.sender_role,
    body: r.body,
    readAt: r.read_at ?? undefined,
    createdAt: r.created_at,
  };
}
