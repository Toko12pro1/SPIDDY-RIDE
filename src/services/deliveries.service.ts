import { supabase } from '../lib/supabase';
import { OrderRow, OrderItem, OrderStatus } from '../types/database.types';

export type ClaimableOrder = {
  id: string;
  shopId: string;
  shopName: string;
  total: number;
  deliveryFee: number;
  deliveryAddress: string;
  notes?: string;
  createdAt: string;
  items: OrderItem[];
};

function mapClaimableOrder(row: any): ClaimableOrder {
  return {
    id: row.id,
    shopId: row.shop_id,
    shopName: row.shops?.name ?? 'Shop',
    total: row.total,
    deliveryFee: row.delivery_fee,
    deliveryAddress: row.delivery_address,
    notes: row.notes ?? undefined,
    createdAt: row.created_at,
    items: (row.order_items ?? []).map((i: any) => ({
      id: i.id, orderId: i.order_id, productId: i.product_id, shopId: i.shop_id,
      name: i.name, price: i.price, quantity: i.quantity,
    })),
  };
}

/** Orders a driver can claim: shop-prepped ('ready'), unassigned, in this zone. */
export async function getClaimableOrders(zone: string) {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*), shops!inner(name, zone)')
    .eq('status', 'ready')
    .is('driver_id', null)
    .eq('shops.zone', zone)
    .order('created_at', { ascending: true });
  if (error) return { error: error.message, orders: [] as ClaimableOrder[] };
  return { error: null, orders: (data ?? []).map(mapClaimableOrder) };
}

/** Atomically claim an unassigned 'ready' order. Fails loudly if another driver won the race. */
export async function claimOrder(orderId: string, driverId: string) {
  const { data, error } = await supabase
    .from('orders')
    .update({ driver_id: driverId, status: 'assigned' })
    .eq('id', orderId)
    .eq('status', 'ready')
    .is('driver_id', null)
    .select()
    .maybeSingle();
  if (error) return { error: error.message, claimed: false };
  if (!data) return { error: 'This order was already claimed by another driver.', claimed: false };
  return { error: null, claimed: true };
}

export type DriverOrder = {
  id: string;
  customerId: string;
  shopId: string;
  shopName: string;
  status: OrderStatus;
  total: number;
  deliveryFee: number;
  deliveryAddress: string;
  notes?: string;
  createdAt: string;
  pickupPhotoUrl?: string;
  readyPhotoUrl?: string;
  items: OrderItem[];
  customerName?: string;
  customerPhone?: string;
};

function mapDriverOrder(row: any): DriverOrder {
  return {
    id: row.id,
    customerId: row.customer_id,
    shopId: row.shop_id,
    shopName: row.shops?.name ?? 'Shop',
    status: row.status,
    total: row.total,
    deliveryFee: row.delivery_fee,
    deliveryAddress: row.delivery_address,
    notes: row.notes ?? undefined,
    createdAt: row.created_at,
    pickupPhotoUrl: row.pickup_photo_url ?? undefined,
    readyPhotoUrl: row.ready_photo_url ?? undefined,
    items: (row.order_items ?? []).map((i: any) => ({
      id: i.id, orderId: i.order_id, productId: i.product_id, shopId: i.shop_id,
      name: i.name, price: i.price, quantity: i.quantity,
    })),
    customerName: row.profiles?.name,
    customerPhone: row.profiles?.phone ?? undefined,
  };
}

/** Restore a driver's in-flight claimed order after a reload. */
export async function getDriverActiveOrder(driverId: string) {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*), shops(name), profiles!customer_id(name, phone)')
    .eq('driver_id', driverId)
    .in('status', ['assigned', 'in_delivery'])
    .maybeSingle();
  if (error || !data) return { error: error?.message ?? null, order: null };
  return { error: null, order: mapDriverOrder(data) };
}

export async function advanceOrderStatus(orderId: string, status: OrderStatus) {
  const { error } = await supabase.from('orders').update({ status }).eq('id', orderId);
  return { error: error?.message ?? null };
}

export function subscribeToDriverOrder(orderId: string, onUpdate: (row: OrderRow) => void) {
  return supabase
    .channel(`driver-order:${orderId}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${orderId}` },
      (payload) => onUpdate(payload.new as OrderRow)
    )
    .subscribe();
}

const DELIVERY_PROOFS_BUCKET = 'delivery-proofs';

/** Upload the driver's photo proof of pickup from the shop. */
export async function uploadPickupProof(orderId: string, file: File) {
  const ext = file.name.split('.').pop() || 'jpg';
  const path = `${orderId}/pickup.${ext}`;
  const { data, error } = await supabase.storage
    .from(DELIVERY_PROOFS_BUCKET)
    .upload(path, file, { upsert: true });
  if (error) return { error: error.message, path: null };

  await supabase.from('orders').update({ pickup_photo_url: data.path }).eq('id', orderId);
  return { error: null, path: data.path };
}

/** Short-lived signed URL to view a stored delivery-proof photo. */
export async function getDeliveryProofUrl(path: string) {
  const { data, error } = await supabase.storage
    .from(DELIVERY_PROOFS_BUCKET)
    .createSignedUrl(path, 3600);
  return { error: error?.message ?? null, url: data?.signedUrl ?? null };
}

/** Driver enters the code the recipient gave them. */
export async function confirmDeliveryByCode(orderId: string, code: string) {
  const { data, error } = await supabase.rpc('verify_delivery_code', { p_order_id: orderId, p_code: code });
  if (error) return { error: error.message, verified: false };
  return { error: null, verified: !!data };
}

/** Customer scanned the driver's QR — confirm it's the assigned driver. */
export async function confirmDeliveryByQr(orderId: string, scannedDriverId: string) {
  const { data, error } = await supabase.rpc('verify_delivery_qr', { p_order_id: orderId, p_scanned_driver_id: scannedDriverId });
  if (error) return { error: error.message, verified: false };
  return { error: null, verified: !!data };
}
