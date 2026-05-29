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
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .eq('role', 'admin')
          .single();
        if (data) setAdminProfile(mapProfile(data as ProfileRow));
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .eq('role', 'admin')
          .single();
        setAdminProfile(data ? mapProfile(data as ProfileRow) : null);
      } else {
        setAdminProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const login = async (email: string, password: string): Promise<{ error: string | null }> => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .eq('role', 'admin')
      .single();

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
