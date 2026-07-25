import { supabase } from '../lib/supabase';
import { Ride, RideRow, RideStatus, RideType } from '../types/database.types';

function mapRide(row: RideRow): Ride {
  return {
    id: row.id,
    customerId: row.customer_id,
    driverId: row.driver_id ?? undefined,
    type: row.type,
    pickupLocation: row.pickup_location,
    dropoffLocation: row.dropoff_location,
    zone: row.zone,
    status: row.status,
    fare: row.fare,
    distance: row.distance ?? undefined,
    penalties: row.penalties,
    createdAt: row.created_at,
    startedAt: row.started_at ?? undefined,
    completedAt: row.completed_at ?? undefined,
    pickupLat: row.pickup_lat ?? undefined,
    pickupLng: row.pickup_lng ?? undefined,
    dropoffLat: row.dropoff_lat ?? undefined,
    dropoffLng: row.dropoff_lng ?? undefined,
    passengerCount: row.passenger_count,
    hasLuggage: row.has_luggage,
  };
}

export async function createRide(payload: {
  customerId: string;
  type: RideType;
  pickupLocation: string;
  dropoffLocation: string;
  zone: string;
  fare: number;
  passengerCount?: number;
  hasLuggage?: boolean;
}) {
  const { data, error } = await supabase
    .from('rides')
    .insert({
      customer_id: payload.customerId,
      type: payload.type,
      pickup_location: payload.pickupLocation,
      dropoff_location: payload.dropoffLocation,
      zone: payload.zone,
      fare: payload.fare,
      passenger_count: payload.passengerCount ?? 1,
      has_luggage: payload.hasLuggage ?? false,
      status: payload.type === 'cheap' ? 'queued' : 'searching',
    })
    .select()
    .single();

  if (error) return { error: error.message, ride: null };
  return { error: null, ride: mapRide(data as RideRow) };
}

export async function getRideById(id: string) {
  const { data, error } = await supabase
    .from('rides')
    .select('*')
    .eq('id', id)
    .single();
  if (error) return { error: error.message, ride: null };
  return { error: null, ride: mapRide(data as RideRow) };
}

export async function getCustomerRides(customerId: string) {
  const { data, error } = await supabase
    .from('rides')
    .select('*')
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false });
  if (error) return { error: error.message, rides: [] };
  return { error: null, rides: (data as RideRow[]).map(mapRide) };
}

export async function updateRideStatus(rideId: string, status: RideStatus) {
  const updates: Record<string, unknown> = { status };
  if (status === 'in_progress') updates.started_at = new Date().toISOString();
  if (status === 'completed') updates.completed_at = new Date().toISOString();

  const { error } = await supabase
    .from('rides')
    .update(updates)
    .eq('id', rideId);
  return { error: error?.message ?? null };
}

export async function cancelRide(rideId: string) {
  return updateRideStatus(rideId, 'cancelled');
}

export function subscribeToRide(rideId: string, onUpdate: (ride: Ride) => void) {
  return supabase
    .channel(`ride:${rideId}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'rides', filter: `id=eq.${rideId}` },
      (payload) => onUpdate(mapRide(payload.new as RideRow))
    )
    .subscribe();
}

export async function getOpenRidesForDriver(zone: string) {
  const { data, error } = await supabase
    .from('rides')
    .select('*')
    .in('status', ['searching', 'queued'])
    .eq('zone', zone)
    .is('driver_id', null)
    .order('created_at', { ascending: true });
  if (error) return { error: error.message, rides: [] };
  return { error: null, rides: (data as RideRow[]).map(mapRide) };
}

export async function assignDriverToRide(rideId: string, driverId: string) {
  const { error } = await supabase
    .from('rides')
    .update({ driver_id: driverId, status: 'assigned' })
    .eq('id', rideId)
    .is('driver_id', null);
  return { error: error?.message ?? null };
}
