import { supabase } from '../lib/supabase';
import { DriverRecord, DriverRow, mapDriver } from '../types/database.types';

export async function getDriverRecord(userId: string) {
  const { data, error } = await supabase
    .from('drivers')
    .select('*')
    .eq('id', userId)
    .single();
  if (error) return { error: error.message, driver: null };
  return { error: null, driver: mapDriver(data as DriverRow) };
}

export async function setOnlineStatus(userId: string, online: boolean) {
  const { error } = await supabase
    .from('drivers')
    .update({ online })
    .eq('id', userId);
  return { error: error?.message ?? null };
}

export async function setZone(userId: string, zone: string) {
  const { error } = await supabase
    .from('drivers')
    .update({ current_zone: zone })
    .eq('id', userId);
  return { error: error?.message ?? null };
}

export async function recordEarnings(userId: string, amount: number) {
  const { data: current } = await supabase
    .from('drivers')
    .select('earnings_today, earnings_week, earnings_month, earnings_total, total_trips')
    .eq('id', userId)
    .single();

  if (!current) return { error: 'Driver not found' };

  const { error } = await supabase
    .from('drivers')
    .update({
      earnings_today: current.earnings_today + amount,
      earnings_week: current.earnings_week + amount,
      earnings_month: current.earnings_month + amount,
      earnings_total: current.earnings_total + amount,
      total_trips: current.total_trips + 1,
    })
    .eq('id', userId);
  return { error: error?.message ?? null };
}

export async function getOnlineDriversInZone(zone: string) {
  const { data, error } = await supabase
    .from('drivers')
    .select('*, profiles(*)')
    .eq('online', true)
    .eq('current_zone', zone)
    .eq('approved', true);
  if (error) return { error: error.message, drivers: [] };
  return { error: null, drivers: (data as DriverRow[]).map(mapDriver) };
}

export function subscribeToDriverStatus(userId: string, onUpdate: (driver: DriverRecord) => void) {
  return supabase
    .channel(`driver:${userId}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'drivers', filter: `id=eq.${userId}` },
      (payload) => onUpdate(mapDriver(payload.new as DriverRow))
    )
    .subscribe();
}
