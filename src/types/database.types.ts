// =============================================
// MotoRush — TypeScript types matching DB schema
// =============================================

export type UserRole = 'customer' | 'driver' | 'admin' | 'shop';
export type ProfileType = 'regular' | 'student' | 'worker';
export type UserStatus = 'active' | 'pending' | 'suspended' | 'rejected';

export type Profile = {
  id: string;
  email: string;
  name: string;
  phone?: string;
  role: UserRole;
  profileType: ProfileType;
  walletBalance: number;
  status: UserStatus;
  totalRides: number;
  rating: number;
  avatarUrl?: string;
  createdAt: string;
  lastActive: string;
  // computed
  discount: number;
};

export type DriverRecord = {
  id: string;
  bikeType?: string;
  plateNumber?: string;
  licenseUrl?: string;
  idDocUrl?: string;
  rating: number;
  totalTrips: number;
  earningsToday: number;
  earningsWeek: number;
  earningsMonth: number;
  earningsTotal: number;
  cancelRate: number;
  online: boolean;
  currentZone: string;
  approved: boolean;
  approvedAt?: string;
};

export type Shop = {
  id: string;
  name: string;
  ownerId?: string;
  category: ShopCategory;
  logo: string;
  zone: string;
  distance?: string;
  status: 'open' | 'closed' | 'suspended';
  closingTime?: string;
  rating: number;
  products?: Product[];
};

export type ShopCategory = 'Food' | 'Groceries' | 'Pharmacy' | 'Stationery' | 'Electronics';

export type Product = {
  id: string;
  shopId: string;
  name: string;
  price: number;
  category: string;
  image: string;
  description?: string;
  available: boolean;
};

export type CartItem = {
  productId: string;
  shopId: string;
  name: string;
  price: number;
  quantity: number;
};

export type RideStatus =
  | 'requested'
  | 'searching'
  | 'queued'
  | 'assigned'
  | 'on_way'
  | 'arrived'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export type RideType = 'normal' | 'cheap';

export type Ride = {
  id: string;
  customerId: string;
  driverId?: string;
  type: RideType;
  pickupLocation: string;
  dropoffLocation: string;
  zone: string;
  status: RideStatus;
  fare: number;
  distance?: number;
  penalties: number;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  pickupLat?: number;
  pickupLng?: number;
  dropoffLat?: number;
  dropoffLng?: number;
  passengerCount: number;
  hasLuggage: boolean;
};

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'assigned'
  | 'in_delivery'
  | 'completed'
  | 'cancelled';

export type Order = {
  id: string;
  customerId: string;
  shopId: string;
  driverId?: string;
  status: OrderStatus;
  total: number;
  deliveryFee: number;
  deliveryAddress: string;
  paymentMethod: 'wallet' | 'cash';
  notes?: string;
  penalties: number;
  createdAt: string;
  completedAt?: string;
  items?: OrderItem[];
  pickupPhotoUrl?: string;
  readyPhotoUrl?: string;
  deliveryCode: string;
  verificationMethod?: 'code' | 'qr';
  shopName?: string;
};

export type OrderItem = {
  id: string;
  orderId: string;
  productId: string;
  shopId: string;
  name: string;
  price: number;
  quantity: number;
};

export type Violation = {
  id: string;
  profileId: string;
  type: 'policy-violation' | 'fraud' | 'abuse' | 'payment-issue' | 'other';
  reason: string;
  resolved: boolean;
  createdAt: string;
};

export type FareRules = {
  baseFare: number;
  perKm: number;
  perMinute: number;
  studentDiscount: number;
  workerDiscount: number;
  gracePeriod: number;
  noShowPenalty: number;
  maxDetourPct: number;
};

export type Promotion = {
  id: string;
  name: string;
  description?: string;
  discount: number;
  applicableTo: ProfileType[];
  active: boolean;
  usageCount: number;
  createdAt: string;
};

// =============================================
// Supabase row types (snake_case from DB)
// =============================================
export type ProfileRow = {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: UserRole;
  profile_type: ProfileType;
  wallet_balance: number;
  status: UserStatus;
  total_rides: number;
  rating: number;
  avatar_url: string | null;
  created_at: string;
  last_active: string;
};

export type DriverRow = {
  id: string;
  bike_type: string | null;
  plate_number: string | null;
  license_url: string | null;
  id_doc_url: string | null;
  rating: number;
  total_trips: number;
  earnings_today: number;
  earnings_week: number;
  earnings_month: number;
  earnings_total: number;
  cancel_rate: number;
  online: boolean;
  current_zone: string;
  approved: boolean;
  approved_at: string | null;
};

export type ShopRow = {
  id: string;
  name: string;
  owner_id: string | null;
  category: ShopCategory;
  logo: string;
  zone: string;
  distance: string | null;
  status: 'open' | 'closed' | 'suspended';
  closing_time: string | null;
  rating: number;
  created_at: string;
};

export type ProductRow = {
  id: string;
  shop_id: string;
  name: string;
  price: number;
  category: string;
  image: string;
  description: string | null;
  available: boolean;
  created_at: string;
};

export type RideRow = {
  id: string;
  customer_id: string;
  driver_id: string | null;
  type: RideType;
  pickup_location: string;
  dropoff_location: string;
  zone: string;
  status: RideStatus;
  fare: number;
  distance: number | null;
  penalties: number;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  dropoff_lat: number | null;
  dropoff_lng: number | null;
  passenger_count: number;
  has_luggage: boolean;
};

export type OrderRow = {
  id: string;
  customer_id: string;
  shop_id: string;
  driver_id: string | null;
  status: OrderStatus;
  total: number;
  delivery_fee: number;
  delivery_address: string;
  payment_method: 'wallet' | 'cash';
  notes: string | null;
  penalties: number;
  created_at: string;
  completed_at: string | null;
  pickup_photo_url: string | null;
  ready_photo_url: string | null;
  delivery_code: string;
  verification_method: 'code' | 'qr' | null;
};

// =============================================
// Mappers: DB row → app type
// =============================================
export function mapProfile(row: ProfileRow): Profile {
  const discount =
    row.profile_type === 'student' ? 15 :
    row.profile_type === 'worker'  ? 10 : 0;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    phone: row.phone ?? undefined,
    role: row.role,
    profileType: row.profile_type,
    walletBalance: row.wallet_balance,
    status: row.status,
    totalRides: row.total_rides,
    rating: row.rating,
    avatarUrl: row.avatar_url ?? undefined,
    createdAt: row.created_at,
    lastActive: row.last_active,
    discount,
  };
}

export function mapDriver(row: DriverRow): DriverRecord {
  return {
    id: row.id,
    bikeType: row.bike_type ?? undefined,
    plateNumber: row.plate_number ?? undefined,
    licenseUrl: row.license_url ?? undefined,
    idDocUrl: row.id_doc_url ?? undefined,
    rating: row.rating,
    totalTrips: row.total_trips,
    earningsToday: row.earnings_today,
    earningsWeek: row.earnings_week,
    earningsMonth: row.earnings_month,
    earningsTotal: row.earnings_total,
    cancelRate: row.cancel_rate,
    online: row.online,
    currentZone: row.current_zone,
    approved: row.approved,
    approvedAt: row.approved_at ?? undefined,
  };
}

export function mapShop(row: ShopRow): Shop {
  return {
    id: row.id,
    name: row.name,
    ownerId: row.owner_id ?? undefined,
    category: row.category,
    logo: row.logo,
    zone: row.zone,
    distance: row.distance ?? undefined,
    status: row.status,
    closingTime: row.closing_time ?? undefined,
    rating: row.rating,
  };
}

export function mapProduct(row: ProductRow): Product {
  return {
    id: row.id,
    shopId: row.shop_id,
    name: row.name,
    price: row.price,
    category: row.category,
    image: row.image,
    description: row.description ?? undefined,
    available: row.available,
  };
}
