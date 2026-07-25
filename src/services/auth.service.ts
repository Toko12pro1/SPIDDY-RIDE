import { supabase } from '../lib/supabase';
import { ProfileType, ShopCategory, UserRole } from '../types/database.types';

export type SignUpCustomerPayload = {
  email: string;
  password: string;
  name: string;
  phone?: string;
  profileType: ProfileType;
};

export type SignUpDriverPayload = {
  email: string;
  password: string;
  name: string;
  phone?: string;
  bikeType: string;
  plateNumber?: string;
};

export async function signUpCustomer(payload: SignUpCustomerPayload) {
  const { data, error } = await supabase.auth.signUp({
    email: payload.email,
    password: payload.password,
    options: {
      data: {
        name: payload.name,
        role: 'customer' as UserRole,
        profile_type: payload.profileType,
      },
    },
  });
  if (error) return { error: error.message, user: null };

  // Update phone if provided (profile created by trigger)
  if (payload.phone && data.user) {
    await supabase
      .from('profiles')
      .update({ phone: payload.phone })
      .eq('id', data.user.id);
  }

  return { error: null, user: data.user };
}

export async function signUpDriver(payload: SignUpDriverPayload) {
  const { data, error } = await supabase.auth.signUp({
    email: payload.email,
    password: payload.password,
    options: {
      data: {
        name: payload.name,
        role: 'driver' as UserRole,
        profile_type: 'regular',
        bike_type: payload.bikeType,
      },
    },
  });
  if (error) return { error: error.message, user: null };

  if (data.user) {
    const updates: Record<string, string> = {};
    if (payload.phone) updates.phone = payload.phone;
    if (Object.keys(updates).length) {
      await supabase.from('profiles').update(updates).eq('id', data.user.id);
    }
    if (payload.plateNumber) {
      await supabase.from('drivers').update({ plate_number: payload.plateNumber }).eq('id', data.user.id);
    }
  }

  return { error: null, user: data.user };
}

export type SignUpShopPayload = {
  email: string;
  password: string;
  ownerName: string;
  phone?: string;
  shopName: string;
  category: ShopCategory;
  zone?: string;
};

export async function signUpShop(payload: SignUpShopPayload) {
  const { data, error } = await supabase.auth.signUp({
    email: payload.email,
    password: payload.password,
    options: {
      data: {
        name: payload.ownerName,
        role: 'shop' as UserRole,
        shop_name: payload.shopName,
        shop_category: payload.category,
        shop_zone: payload.zone || 'Zone 1',
      },
    },
  });
  if (error) return { error: error.message, user: null };

  if (payload.phone && data.user) {
    await supabase.from('profiles').update({ phone: payload.phone }).eq('id', data.user.id);
  }

  return { error: null, user: data.user };
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message, user: null };
  return { error: null, user: data.user };
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  return { error: error?.message ?? null };
}

export async function resetPassword(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  return { error: error?.message ?? null };
}

const DOCS_BUCKET = 'driver-documents';

/** Upload a driver verification doc to the private bucket and store its PATH
 *  (not a public URL — bucket is private; use getDriverDocUrl to view). */
export async function uploadDriverDocument(userId: string, file: File, type: 'license' | 'id_doc') {
  const ext = file.name.split('.').pop() || 'bin';
  const path = `${userId}/${type}.${ext}`;
  const { data, error } = await supabase.storage
    .from(DOCS_BUCKET)
    .upload(path, file, { upsert: true });

  if (error) return { error: error.message, path: null };

  const field = type === 'license' ? 'license_url' : 'id_doc_url';
  await supabase.from('drivers').update({ [field]: data.path }).eq('id', userId);

  return { error: null, path: data.path };
}

/** Create a short-lived signed URL to view a stored driver document. */
export async function getDriverDocUrl(path: string) {
  const { data, error } = await supabase.storage
    .from(DOCS_BUCKET)
    .createSignedUrl(path, 3600);
  return { error: error?.message ?? null, url: data?.signedUrl ?? null };
}
