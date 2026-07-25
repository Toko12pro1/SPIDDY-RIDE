import { supabase } from '../lib/supabase';
import {
  Shop, Product, Order, OrderItem, OrderStatus,
  ShopRow, ProductRow, OrderRow, CartItem,
  mapShop, mapProduct,
} from '../types/database.types';

function mapOrder(row: OrderRow & { shops?: { name: string } }, items?: OrderItem[]): Order {
  return {
    id: row.id,
    customerId: row.customer_id,
    shopId: row.shop_id,
    driverId: row.driver_id ?? undefined,
    status: row.status,
    total: row.total,
    deliveryFee: row.delivery_fee,
    deliveryAddress: row.delivery_address,
    paymentMethod: row.payment_method,
    notes: row.notes ?? undefined,
    penalties: row.penalties,
    createdAt: row.created_at,
    completedAt: row.completed_at ?? undefined,
    items,
    pickupPhotoUrl: row.pickup_photo_url ?? undefined,
    readyPhotoUrl: row.ready_photo_url ?? undefined,
    deliveryCode: row.delivery_code,
    verificationMethod: row.verification_method ?? undefined,
    shopName: row.shops?.name,
  };
}

export async function getShops() {
  const { data, error } = await supabase
    .from('shops')
    .select('*')
    .neq('status', 'suspended')
    .order('rating', { ascending: false });
  if (error) return { error: error.message, shops: [] };
  return { error: null, shops: (data as ShopRow[]).map(mapShop) };
}

export async function getShopById(id: string) {
  const { data: shop, error: shopError } = await supabase
    .from('shops')
    .select('*')
    .eq('id', id)
    .single();
  if (shopError) return { error: shopError.message, shop: null };

  const { data: products } = await supabase
    .from('products')
    .select('*')
    .eq('shop_id', id)
    .eq('available', true)
    .order('category');

  const s = mapShop(shop as ShopRow);
  s.products = (products as ProductRow[] ?? []).map(mapProduct);
  return { error: null, shop: s };
}

export async function getProductsByShop(shopId: string) {
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('shop_id', shopId)
    .eq('available', true);
  if (error) return { error: error.message, products: [] };
  return { error: null, products: (data as ProductRow[]).map(mapProduct) };
}

export async function createOrder(payload: {
  customerId: string;
  shopId: string;
  cartItems: CartItem[];
  deliveryAddress: string;
  paymentMethod: 'wallet' | 'cash';
  notes?: string;
}) {
  const deliveryFee = 500;
  const subtotal = payload.cartItems.reduce((s, i) => s + i.price * i.quantity, 0);
  const discount = subtotal > 10000 ? subtotal * 0.05 : 0;
  const total = subtotal - discount + deliveryFee;

  // Wallet orders debit BEFORE the order is created — fail fast with
  // nothing created if the balance can't cover it, rather than creating
  // an order and having to roll it back.
  if (payload.paymentMethod === 'wallet') {
    const { error: walletError } = await supabase.rpc('wallet_adjust', {
      p_profile_id: payload.customerId,
      p_amount: -total,
      p_type: 'order_payment',
      p_note: `Order at shop ${payload.shopId}`,
    });
    if (walletError) {
      const msg = walletError.message.includes('insufficient balance')
        ? 'Insufficient wallet balance for this order.'
        : walletError.message;
      return { error: msg, order: null };
    }
  }

  const { data: order, error: orderError } = await supabase
    .from('orders')
    .insert({
      customer_id: payload.customerId,
      shop_id: payload.shopId,
      total,
      delivery_fee: deliveryFee,
      delivery_address: payload.deliveryAddress,
      payment_method: payload.paymentMethod,
      notes: payload.notes ?? null,
    })
    .select()
    .single();

  if (orderError) return { error: orderError.message, order: null };

  const items = payload.cartItems.map((item) => ({
    order_id: order.id,
    product_id: item.productId,
    shop_id: item.shopId,
    name: item.name,
    price: item.price,
    quantity: item.quantity,
  }));

  const { error: itemsError } = await supabase.from('order_items').insert(items);
  if (itemsError) return { error: itemsError.message, order: null };

  return { error: null, order: mapOrder(order as OrderRow) };
}

export async function getWalletTransactions(profileId: string) {
  const { data, error } = await supabase
    .from('wallet_transactions')
    .select('*')
    .eq('profile_id', profileId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) return { error: error.message, transactions: [] as WalletTransaction[] };
  return { error: null, transactions: (data ?? []) as WalletTransaction[] };
}

export type WalletTransaction = {
  id: string;
  profile_id: string;
  type: 'topup' | 'order_payment' | 'refund' | 'admin_adjustment';
  amount: number;
  balance_after: number;
  reference_id: string | null;
  note: string | null;
  created_at: string;
};

export async function getCustomerOrders(customerId: string) {
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*), shops(name)')
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false });
  if (error) return { error: error.message, orders: [] as Order[] };
  return { error: null, orders: (data ?? []).map((row: any) => mapOrder(row, row.order_items)) };
}

export async function updateOrderStatus(orderId: string, status: OrderStatus) {
  const updates: Record<string, unknown> = { status };
  if (status === 'completed') updates.completed_at = new Date().toISOString();
  const { error } = await supabase.from('orders').update(updates).eq('id', orderId);
  return { error: error?.message ?? null };
}

export function subscribeToOrder(orderId: string, onUpdate: (order: Order) => void) {
  return supabase
    .channel(`order:${orderId}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${orderId}` },
      (payload) => onUpdate(mapOrder(payload.new as OrderRow))
    )
    .subscribe();
}

const DELIVERY_PROOFS_BUCKET = 'delivery-proofs';

/** Short-lived signed URL to view the driver's pickup-proof photo. */
export async function getDeliveryProofUrl(path: string) {
  const { data, error } = await supabase.storage
    .from(DELIVERY_PROOFS_BUCKET)
    .createSignedUrl(path, 3600);
  return { error: error?.message ?? null, url: data?.signedUrl ?? null };
}

/** Customer scanned the driver's QR — confirm it's the assigned driver. */
export async function confirmOrderDeliveryByQr(orderId: string, scannedDriverId: string) {
  const { data, error } = await supabase.rpc('verify_delivery_qr', { p_order_id: orderId, p_scanned_driver_id: scannedDriverId });
  if (error) return { error: error.message, verified: false };
  return { error: null, verified: !!data };
}
