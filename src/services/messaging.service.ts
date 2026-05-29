import { supabase } from '../lib/supabase';
import {
  Conversation, Message, ConversationRow, MessageRow,
  mapConversation, mapMessage,
} from '../types/messaging.types';

// ── Conversations ──

/** Support conversation: a user (customer or driver) ↔ admin team. One per user. */
export async function getOrCreateSupportConversation(userId: string): Promise<{ error: string | null; conversation: Conversation | null }> {
  const { data: existing } = await supabase
    .from('conversations')
    .select('*')
    .eq('kind', 'support')
    .eq('customer_id', userId)
    .maybeSingle();

  if (existing) return { error: null, conversation: mapConversation(existing as ConversationRow) };

  const { data, error } = await supabase
    .from('conversations')
    .insert({ kind: 'support', customer_id: userId, subject: 'Support' })
    .select()
    .single();
  if (error) return { error: error.message, conversation: null };
  return { error: null, conversation: mapConversation(data as ConversationRow) };
}

/** Ride conversation: customer ↔ the driver who accepted their ride. One per ride. */
export async function getOrCreateRideConversation(rideId: string, customerId: string, driverId: string): Promise<{ error: string | null; conversation: Conversation | null }> {
  const { data: existing } = await supabase
    .from('conversations')
    .select('*')
    .eq('kind', 'ride')
    .eq('ride_id', rideId)
    .maybeSingle();

  if (existing) return { error: null, conversation: mapConversation(existing as ConversationRow) };

  const { data, error } = await supabase
    .from('conversations')
    .insert({ kind: 'ride', ride_id: rideId, customer_id: customerId, driver_id: driverId, subject: 'Ride chat' })
    .select()
    .single();
  if (error) return { error: error.message, conversation: null };
  return { error: null, conversation: mapConversation(data as ConversationRow) };
}

/** All conversations a user participates in (customer or driver side). */
export async function getMyConversations(userId: string) {
  const { data, error } = await supabase
    .from('conversations')
    .select('*, customer:profiles!customer_id(name), driver:profiles!driver_id(name)')
    .or(`customer_id.eq.${userId},driver_id.eq.${userId}`)
    .order('last_message_at', { ascending: false });
  if (error) return { error: error.message, conversations: [] as Conversation[] };
  return { error: null, conversations: (data as ConversationRow[]).map(mapConversation) };
}

/** Admin: all support conversations. */
export async function getSupportConversations() {
  const { data, error } = await supabase
    .from('conversations')
    .select('*, customer:profiles!customer_id(name)')
    .eq('kind', 'support')
    .order('last_message_at', { ascending: false });
  if (error) return { error: error.message, conversations: [] as Conversation[] };
  return { error: null, conversations: (data as ConversationRow[]).map(mapConversation) };
}

// ── Messages ──

export async function getMessages(conversationId: string) {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });
  if (error) return { error: error.message, messages: [] as Message[] };
  return { error: null, messages: (data as MessageRow[]).map(mapMessage) };
}

export async function sendMessage(conversationId: string, senderId: string, senderRole: string, body: string) {
  const { data, error } = await supabase
    .from('messages')
    .insert({ conversation_id: conversationId, sender_id: senderId, sender_role: senderRole, body })
    .select()
    .single();
  if (error) return { error: error.message, message: null };
  return { error: null, message: mapMessage(data as MessageRow) };
}

export function subscribeToMessages(conversationId: string, onInsert: (m: Message) => void) {
  return supabase
    .channel(`messages:${conversationId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
      (payload) => onInsert(mapMessage(payload.new as MessageRow))
    )
    .subscribe();
}

export async function markConversationRead(conversationId: string, readerId: string) {
  // Mark all messages NOT sent by the reader as read
  await supabase
    .from('messages')
    .update({ read_at: new Date().toISOString() })
    .eq('conversation_id', conversationId)
    .neq('sender_id', readerId)
    .is('read_at', null);
}

// ── Notifications (admin broadcast) ──

export async function getNotifications() {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) return { error: error.message, notifications: [] };
  return { error: null, notifications: data };
}

export async function sendNotification(payload: { title: string; body: string; audience: string; createdBy: string }) {
  const { error } = await supabase.from('notifications').insert({
    title: payload.title,
    body: payload.body,
    audience: payload.audience,
    created_by: payload.createdBy,
  });
  return { error: error?.message ?? null };
}
