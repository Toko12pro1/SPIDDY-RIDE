import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Profile, ProfileRow, mapProfile } from '../types/database.types';

interface AdminAuthContextType {
  isLoggedIn: boolean;
  adminProfile: Profile | null;
  adminName: string | null;
  login: (email: string, password: string) => Promise<{ error: string | null }>;
  logout: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextType | undefined>(undefined);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [adminProfile, setAdminProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const finishLoading = () => { if (!cancelled) setLoading(false); };
    // Safety net: this provider renders null while loading, so never let a
    // stalled session restore leave the whole app blank.
    const safety = setTimeout(finishLoading, 4000);

    async function loadAdmin(userId: string) {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .eq('role', 'admin')
        .maybeSingle();
      if (!cancelled) setAdminProfile(data ? mapProfile(data as ProfileRow) : null);
    }

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      try {
        if (session?.user) await loadAdmin(session.user.id);
      } finally {
        clearTimeout(safety);
        finishLoading();
      }
    }).catch(() => { clearTimeout(safety); finishLoading(); });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      // Defer Supabase calls out of the auth callback to avoid the auth-lock deadlock.
      if (session?.user) {
        setTimeout(() => { if (!cancelled) loadAdmin(session.user.id); }, 0);
      } else {
        setAdminProfile(null);
      }
    });

    return () => { cancelled = true; clearTimeout(safety); subscription.unsubscribe(); };
  }, []);

  const login = async (email: string, password: string): Promise<{ error: string | null }> => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .eq('role', 'admin')
      .maybeSingle();

    if (!profile) {
      await supabase.auth.signOut();
      return { error: 'Access denied — this account is not an admin.' };
    }

    setAdminProfile(mapProfile(profile as ProfileRow));
    return { error: null };
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setAdminProfile(null);
  };

  if (loading) return null;

  return (
    <AdminAuthContext.Provider value={{
      isLoggedIn: !!adminProfile,
      adminProfile,
      adminName: adminProfile?.name ?? null,
      login,
      logout,
    }}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (!context) throw new Error('useAdminAuth must be used within AdminAuthProvider');
  return context;
}
