import { supabase } from '../lib/supabase';
import { ProfileRow, DriverRow, ShopRow, RideRow, OrderRow, mapProfile, mapDriver, mapShop } from '../types/database.types';

// =============================================
// USERS
// =============================================
export async function getAllProfiles(role?: 'customer' | 'driver') {
  let q = supabase.from('profiles').select('*').order('created_at', { ascending: false });
  if (role) q = q.eq('role', role);
  const { data, error } = await q;
  if (error) return { error: error.message, profiles: [] };
  return { error: null, profiles: (data as ProfileRow[]).map(mapProfile) };
}

export async function suspendProfile(profileId: string, reason: string) {
  const { error: profileError } = await supabase
    .from('profiles')
    .update({ status: 'suspended' })
    .eq('id', profileId);

  await supabase.from('violations').insert({
    profile_id: profileId,
    type: 'policy-violation',
    reason,
  });

  return { error: profileError?.message ?? null };
}

export async function unsuspendProfile(profileId: string) {
  const { error } = await supabase
    .from('profiles')
    .update({ status: 'active' })
    .eq('id', profileId);
  return { error: error?.message ?? null };
}

// =============================================
// WALLET
// =============================================
export async function adjustWallet(profileId: string, amount: number, note: string) {
  const { data, error } = await supabase.rpc('wallet_adjust', {
    p_profile_id: profileId,
    p_amount: amount,
    p_type: 'admin_adjustment',
    p_note: note || null,
  });
  if (error) return { error: error.message, balance: null };
  return { error: null, balance: data as number };
}

export async function getWalletTransactionsFor(profileId: string) {
  const { data, error } = await supabase
    .from('wallet_transactions')
    .select('*')
    .eq('profile_id', profileId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) return { error: error.message, transactions: [] };
  return { error: null, transactions: data ?? [] };
}

// =============================================
// VIOLATIONS
// =============================================
export async function getViolations(profileId: string) {
  const { data, error } = await supabase
    .from('violations')
    .select('*')
    .eq('profile_id', profileId)
    .order('created_at', { ascending: false });
  if (error) return { error: error.message, violations: [] };
  return { error: null, violations: data ?? [] };
}

// =============================================
// DRIVERS
// =============================================
export async function getAllDrivers() {
  const { data, error } = await supabase
    .from('drivers')
    .select('*, profiles(*)')
    .order('total_trips', { ascending: false });
  if (error) return { error: error.message, drivers: [] };
  return { error: null, drivers: (data as DriverRow[]).map(mapDriver) };
}

export async function approveDriver(driverId: string) {
  const { error: driverError } = await supabase
    .from('drivers')
    .update({ approved: true, approved_at: new Date().toISOString() })
    .eq('id', driverId);
  await supabase.from('profiles').update({ status: 'active' }).eq('id', driverId);
  return { error: driverError?.message ?? null };
}

export async function rejectDriver(driverId: string, reason: string) {
  await supabase.from('profiles').update({ status: 'rejected' }).eq('id', driverId);
  await supabase.from('violations').insert({ profile_id: driverId, type: 'other', reason });
  return { error: null };
}

// =============================================
// SHOPS
// =============================================
export async function getAllShops() {
  const { data, error } = await supabase
    .from('shops')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) return { error: error.message, shops: [] };
  return { error: null, shops: (data as ShopRow[]).map(mapShop) };
}

export async function suspendShop(shopId: string) {
  const { error } = await supabase.from('shops').update({ status: 'suspended' }).eq('id', shopId);
  return { error: error?.message ?? null };
}

export async function unsuspendShop(shopId: string) {
  const { error } = await supabase.from('shops').update({ status: 'open' }).eq('id', shopId);
  return { error: error?.message ?? null };
}

// =============================================
// RIDES
// =============================================
export async function getAllRides(status?: string) {
  let q = supabase
    .from('rides')
    .select('*, profiles!customer_id(name, email)')
    .order('created_at', { ascending: false });
  if (status) q = q.eq('status', status);
  const { data, error } = await q;
  if (error) return { error: error.message, rides: [] };
  return { error: null, rides: data as (RideRow & { profiles: { name: string; email: string } })[] };
}

export async function reassignRide(rideId: string, driverId: string) {
  const { error } = await supabase
    .from('rides')
    .update({ driver_id: driverId, status: 'assigned' })
    .eq('id', rideId);
  return { error: error?.message ?? null };
}

// =============================================
// ORDERS
// =============================================
export async function getAllOrders(status?: string) {
  let q = supabase
    .from('orders')
    .select('*, profiles!customer_id(name, email), shops(name)')
    .order('created_at', { ascending: false });
  if (status) q = q.eq('status', status);
  const { data, error } = await q;
  if (error) return { error: error.message, orders: [] };
  return { error: null, orders: data as OrderRow[] };
}

/** Short-lived signed URL to view a delivery pickup-proof photo (dispute resolution). */
export async function getDeliveryProofUrl(path: string) {
  const { data, error } = await supabase.storage
    .from('delivery-proofs')
    .createSignedUrl(path, 3600);
  return { error: error?.message ?? null, url: data?.signedUrl ?? null };
}

// =============================================
// PRICING
// =============================================
export async function getFareRules() {
  const { data, error } = await supabase.from('fare_rules').select('*').single();
  if (error) return { error: error.message, rules: null };
  return {
    error: null,
    rules: {
      baseFare: data.base_fare,
      perKm: data.per_km,
      perMinute: data.per_minute,
      studentDiscount: data.student_discount,
      workerDiscount: data.worker_discount,
      gracePeriod: data.grace_period,
      noShowPenalty: data.no_show_penalty,
      maxDetourPct: data.max_detour_pct,
    },
  };
}

export async function updateFareRules(updates: Record<string, number>) {
  const dbUpdates: Record<string, unknown> = {};
  if (updates.baseFare !== undefined) dbUpdates.base_fare = updates.baseFare;
  if (updates.perKm !== undefined) dbUpdates.per_km = updates.perKm;
  if (updates.perMinute !== undefined) dbUpdates.per_minute = updates.perMinute;
  if (updates.studentDiscount !== undefined) dbUpdates.student_discount = updates.studentDiscount;
  if (updates.workerDiscount !== undefined) dbUpdates.worker_discount = updates.workerDiscount;
  if (updates.gracePeriod !== undefined) dbUpdates.grace_period = updates.gracePeriod;
  if (updates.noShowPenalty !== undefined) dbUpdates.no_show_penalty = updates.noShowPenalty;
  if (updates.maxDetourPct !== undefined) dbUpdates.max_detour_pct = updates.maxDetourPct;
  dbUpdates.updated_at = new Date().toISOString();

  const { error } = await supabase.from('fare_rules').update(dbUpdates).eq('id', 1);
  return { error: error?.message ?? null };
}

export async function getPromotions() {
  const { data, error } = await supabase
    .from('promotions')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) return { error: error.message, promotions: [] };
  return { error: null, promotions: data };
}

export async function createPromotion(promo: {
  name: string;
  description: string;
  discount: number;
  applicableTo: string[];
}) {
  const { error } = await supabase.from('promotions').insert({
    name: promo.name,
    description: promo.description,
    discount: promo.discount,
    applicable_to: promo.applicableTo,
  });
  return { error: error?.message ?? null };
}

export async function togglePromotion(id: string, active: boolean) {
  const { error } = await supabase.from('promotions').update({ active }).eq('id', id);
  return { error: error?.message ?? null };
}

export async function deletePromotion(id: string) {
  const { error } = await supabase.from('promotions').delete().eq('id', id);
  return { error: error?.message ?? null };
}

// =============================================
// FINANCE
// =============================================
export async function getFinancialSummary() {
  const [ridesRes, ordersRes, profilesRes] = await Promise.all([
    supabase.from('rides').select('fare, status, created_at').eq('status', 'completed'),
    supabase.from('orders').select('total, delivery_fee, status, created_at').eq('status', 'completed'),
    supabase.from('profiles').select('wallet_balance').eq('role', 'customer'),
  ]);

  const rideRevenue = (ridesRes.data ?? []).reduce((s: number, r: { fare: number }) => s + r.fare, 0);
  const orderRevenue = (ordersRes.data ?? []).reduce((s: number, o: { total: number }) => s + o.total, 0);
  const totalWallet = (profilesRes.data ?? []).reduce((s: number, p: { wallet_balance: number }) => s + p.wallet_balance, 0);

  return {
    rideRevenue,
    orderRevenue,
    totalRevenue: rideRevenue + orderRevenue,
    totalUserWallet: totalWallet,
  };
}
