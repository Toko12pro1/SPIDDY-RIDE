import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Profile, ProfileRow, DriverRow, ShopRow, Shop, mapProfile, mapDriver, mapShop, DriverRecord } from '../types/database.types';

type ProfileContextType = {
  profile: Profile | null;
  driverRecord: DriverRecord | null;
  shopRecord: Shop | null;
  loading: boolean;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const ProfileContext = createContext<ProfileContextType | undefined>(undefined);

export const ProfileProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [driverRecord, setDriverRecord] = useState<DriverRecord | null>(null);
  const [shopRecord, setShopRecord] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadProfile(userId: string) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error || !data) {
      setProfile(null);
      setDriverRecord(null);
      setShopRecord(null);
      return;
    }

    const p = mapProfile(data as ProfileRow);
    setProfile(p);

    if (p.role === 'driver') {
      const { data: dr } = await supabase
        .from('drivers')
        .select('*')
        .eq('id', userId)
        .single();
      if (dr) setDriverRecord(mapDriver(dr as DriverRow));
    }

    if (p.role === 'shop') {
      const { data: sr } = await supabase
        .from('shops')
        .select('*')
        .eq('owner_id', userId)
        .maybeSingle();
      if (sr) setShopRecord(mapShop(sr as ShopRow));
    }
  }

  async function refreshProfile() {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) await loadProfile(session.user.id);
  }

  useEffect(() => {
    let cancelled = false;
    const finishLoading = () => { if (!cancelled) setLoading(false); };
    // Safety net: never block the UI indefinitely if session restore stalls.
    const safety = setTimeout(finishLoading, 4000);

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        loadProfile(session.user.id).finally(() => { clearTimeout(safety); finishLoading(); });
      } else {
        clearTimeout(safety);
        finishLoading();
      }
    }).catch(() => { clearTimeout(safety); finishLoading(); });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      // Defer Supabase calls out of the auth callback — calling them synchronously
      // here holds the auth lock and deadlocks getSession() (blank screen on reload).
      if (session?.user) {
        setTimeout(() => { if (!cancelled) loadProfile(session.user.id); }, 0);
      } else {
        setProfile(null);
        setDriverRecord(null);
      }
    });

    return () => { cancelled = true; clearTimeout(safety); subscription.unsubscribe(); };
  }, []);

  const logout = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setDriverRecord(null);
    setShopRecord(null);
  };

  return (
    <ProfileContext.Provider value={{ profile, driverRecord, shopRecord, loading, logout, refreshProfile }}>
      {children}
    </ProfileContext.Provider>
  );
};

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile must be used within ProfileProvider');
  return ctx;
}

export default ProfileContext;
