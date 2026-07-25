import { supabase } from '../lib/supabase';
import {
  Shop, ShopRow, Product, ProductRow, OrderRow, OrderItem,
  mapShop, mapProduct,
} from '../types/database.types';

export async function getShopByOwner(ownerId: string) {
  const { data, error } = await supabase
    .from('shops')
    .select('*')
    .eq('owner_id', ownerId)
    .maybeSingle();
  if (error || !data) return { error: error?.message ?? null, shop: null };
  return { error: null, shop: mapShop(data as ShopRow) };
}

export async function updateShop(shopId: string, updates: Partial<{
  name: string; category: string; zone: string; distance: string;
  status: 'open' | 'closed'; closing_time: string;
}>) {
  const { error } = await supabase.from('shops').update(updates).eq('id', shopId);
  return { error: error?.message ?? null };
}

export async function getShopProducts(shopId: string) {
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('shop_id', shopId)
    .order('category');
  if (error) return { error: error.message, products: [] };
  return { error: null, products: (data as ProductRow[]).map(mapProduct) };
}

export async function addProduct(shopId: string, product: {
  name: string; price: number; category: string; image?: string; description?: string;
}) {
  const { data, error } = await supabase
    .from('products')
    .insert({ shop_id: shopId, ...product })
    .select()
    .single();
  if (error) return { error: error.message, product: null };
  return { error: null, product: mapProduct(data as ProductRow) };
}

export async function updateProduct(productId: string, updates: Partial<{
  name: string; price: number; category: string; image: string; description: string; available: boolean;
}>) {
  const { error } = await supabase.from('products').update(updates).eq('id', productId);
  return { error: error?.message ?? null };
}

export async function deleteProduct(productId: string) {
  const { error } = await supabase.from('products').delete().eq('id', productId);
  return { error: error?.message ?? null };
}

export type ShopOrder = {
  id: string;
  customerId: string;
  status: OrderRow['status'];
  total: number;
  deliveryFee: number;
  deliveryAddress: string;
  paymentMethod: OrderRow['payment_method'];
  notes?: string;
  createdAt: string;
  completedAt?: string;
  items: OrderItem[];
  customerName?: string;
  customerPhone?: string;
  pickupPhotoUrl?: string;
  readyPhotoUrl?: string;
};

function mapShopOrder(row: any): ShopOrder {
  return {
    id: row.id,
    customerId: row.customer_id,
    status: row.status,
    total: row.total,
    deliveryFee: row.delivery_fee,
    deliveryAddress: row.delivery_address,
    paymentMethod: row.payment_method,
    notes: row.notes ?? undefined,
    createdAt: row.created_at,
    completedAt: row.completed_at ?? undefined,
    items: (row.order_items ?? []).map((i: any) => ({
      id: i.id, orderId: i.order_id, productId: i.product_id, shopId: i.shop_id,
      name: i.name, price: i.price, quantity: i.quantity,
    })),
    customerName: row.profiles?.name,
    customerPhone: row.profiles?.phone ?? undefined,
    pickupPhotoUrl: row.pickup_photo_url ?? undefined,
    readyPhotoUrl: row.ready_photo_url ?? undefined,
  };
}

const DELIVERY_PROOFS_BUCKET = 'delivery-proofs';

/** Short-lived signed URL to view the driver's pickup-proof photo. */
export async function getDeliveryProofUrl(path: string) {
  const { data, error } = await supabase.storage
    .from(DELIVERY_PROOFS_BUCKET)
    .createSignedUrl(path, 3600);
  return { error: error?.message ?? null, url: data?.signedUrl ?? null };
}

/** Shop's own photo of what it's handing over, taken when marking an order 'ready'. */
export async function uploadReadyProof(orderId: string, file: File) {
  const ext = file.name.split('.').pop() || 'jpg';
  const path = `${orderId}/ready.${ext}`;
  const { data, error } = await supabase.storage
    .from(DELIVERY_PROOFS_BUCKET)
    .upload(path, file, { upsert: true });
  if (error) return { error: error.message, path: null };

  await supabase.from('orders').update({ ready_photo_url: data.path }).eq('id', orderId);
  return { error: null, path: data.path };
}

export async function getShopOrders(shopId: string) {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*), profiles!customer_id(name, phone)')
    .eq('shop_id', shopId)
    .order('created_at', { ascending: false });
  if (error) return { error: error.message, orders: [] as ShopOrder[] };
  return { error: null, orders: (data ?? []).map(mapShopOrder) };
}

export async function updateShopOrderStatus(orderId: string, status: OrderRow['status']) {
  const updates: Record<string, unknown> = { status };
  if (status === 'completed') updates.completed_at = new Date().toISOString();
  const { error } = await supabase.from('orders').update(updates).eq('id', orderId);
  return { error: error?.message ?? null };
}

export function subscribeToShopOrders(shopId: string, onChange: () => void) {
  return supabase
    .channel(`shop-orders:${shopId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'orders', filter: `shop_id=eq.${shopId}` },
      onChange
    )
    .subscribe();
}
