export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'in_production'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  slug: string;
  categoryId: string;
  price: number;
  stock: number;
  shortDescription: string;
  description: string;
  brimCm: number;
  weightGrams: number;
  upfRating: string;
  sizes: string;
  materials: string;
  colorway: string;
  imageUrl: string;
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  imageUrl: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  country: string;
  postalCode: string;
  notes: string;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  status: OrderStatus;
  trackingNumber: string;
  adminNotes: string;
  restocked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicOrderTracking {
  orderNumber: string;
  status: OrderStatus;
  trackingNumber: string;
  createdAt: string;
  updatedAt: string;
  subtotal: number;
  shippingFee: number;
  total: number;
  country: string;
  city: string;
  items: Array<{
    name: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
}

export interface StorefrontSettings {
  heroImageUrl: string;
  craftImageUrl: string;
}

export interface StoreData {
  categories: Category[];
  products: Product[];
  orders: Order[];
  storefront: StorefrontSettings;
  nextOrderSequence: number;
  adminPasswordHash: string | null;
}

export interface AdminAuthStatus {
  mode: 'env' | 'setup' | 'password';
  configured: boolean;
  authenticated: boolean;
}

export type RealtimeMessage =
  | { type: 'connected'; timestamp: string }
  | { type: 'categories:updated'; categories: Category[]; timestamp: string }
  | { type: 'products:updated'; products: Product[]; timestamp: string }
  | { type: 'storefront:updated'; storefront: StorefrontSettings; timestamp: string }
  | { type: 'orders:updated'; timestamp: string };
