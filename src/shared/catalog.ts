import type { CartItem, Category, OrderStatus, Product } from './types.ts';

export const FREE_SHIPPING_THRESHOLD = 15000;
export const STANDARD_FREIGHT_FEE = 500;
export const LOW_STOCK_THRESHOLD = 8;

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  in_production: 'Packing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const ORDER_STATUS_LIST: OrderStatus[] = [
  'pending',
  'confirmed',
  'in_production',
  'shipped',
  'delivered',
  'cancelled',
];

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'in_production', 'cancelled'],
  confirmed: ['in_production', 'shipped', 'cancelled'],
  in_production: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  if (from === to) return true;
  return ALLOWED_ORDER_TRANSITIONS[from].includes(to);
}

export function slugifyText(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/src/assets/images/') && !trimmed.includes('..')) {
    return /^\/src\/assets\/images\/[a-zA-Z0-9._-]+$/.test(trimmed);
  }
  if (trimmed.startsWith('/uploads/') && !trimmed.includes('..')) {
    return /^\/uploads\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatCurrency(amount: number): string {
  const formatted = new Intl.NumberFormat('en-KE', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return `KSh ${formatted}`;
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export interface CartSummaryLine {
  product: Product;
  quantity: number;
  lineTotal: number;
}

export interface CartSummary {
  lines: CartSummaryLine[];
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  total: number;
  qualifiesForFreeShipping: boolean;
}

export function calculateCartSummary(items: CartItem[], products: Product[]): CartSummary {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const lines: CartSummaryLine[] = [];
  let subtotal = 0;
  let itemCount = 0;

  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) continue;
    const product = productMap.get(item.productId);
    if (!product) continue;
    const clampedQty = product.stock > 0 ? Math.min(item.quantity, product.stock) : item.quantity;
    const lineTotal = product.price * clampedQty;
    lines.push({ product, quantity: clampedQty, lineTotal });
    subtotal += lineTotal;
    itemCount += clampedQty;
  }

  const qualifiesForFreeShipping = subtotal >= FREE_SHIPPING_THRESHOLD;
  const shippingFee = subtotal === 0 || qualifiesForFreeShipping ? 0 : STANDARD_FREIGHT_FEE;

  return {
    lines,
    itemCount,
    subtotal,
    shippingFee,
    total: subtotal + shippingFee,
    qualifiesForFreeShipping,
  };
}

export type ProductSortOption = 'featured' | 'price_asc' | 'price_desc' | 'newest';

export function filterProducts(
  products: Product[],
  categories: Category[],
  options: {
    categorySlug?: string;
    search?: string;
    sort?: ProductSortOption;
  },
): Product[] {
  const activeSlug = options.categorySlug && options.categorySlug !== 'all' ? options.categorySlug : null;
  const matchingCategory = activeSlug ? categories.find((c) => c.slug === activeSlug) : null;
  const query = (options.search ?? '').trim().toLowerCase();

  let result = products.filter((product) => {
    if (activeSlug) {
      if (!matchingCategory || product.categoryId !== matchingCategory.id) {
        return false;
      }
    }
    if (query) {
      const catName = categories.find((c) => c.id === product.categoryId)?.name ?? '';
      const haystack = `${product.name} ${product.sku} ${product.shortDescription} ${product.materials} ${product.colorway} ${catName}`.toLowerCase();
      return haystack.includes(query);
    }
    return true;
  });

  switch (options.sort ?? 'featured') {
    case 'price_asc':
      result = [...result].sort((a, b) => a.price - b.price);
      break;
    case 'price_desc':
      result = [...result].sort((a, b) => b.price - a.price);
      break;
    case 'newest':
      result = [...result].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      break;
    case 'featured':
    default:
      result = [...result].sort((a, b) => {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      break;
  }

  return result;
}

export function validateCategoryInput(
  input: { name?: unknown; description?: unknown; sortOrder?: unknown },
): { valid: true; data: { name: string; slug: string; description: string; sortOrder: number } } | { valid: false; error: string } {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const description = typeof input.description === 'string' ? input.description.trim() : '';
  const sortOrderRaw = input.sortOrder;
  const sortOrder = typeof sortOrderRaw === 'number' && Number.isFinite(sortOrderRaw)
    ? Math.max(0, Math.round(sortOrderRaw))
    : 0;

  if (name.length < 2) {
    return { valid: false, error: 'Category name must be at least 2 characters.' };
  }
  if (name.length > 48) {
    return { valid: false, error: 'Category name must be 48 characters or fewer.' };
  }
  if (description.length > 200) {
    return { valid: false, error: 'Description must be 200 characters or fewer.' };
  }

  const slug = slugifyText(name);
  if (!slug) {
    return { valid: false, error: 'Category name must include letters or numbers.' };
  }

  return { valid: true, data: { name, slug, description, sortOrder } };
}

export interface ProductInput {
  sku: string;
  name: string;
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
}

export function validateProductInput(
  input: Record<string, unknown>,
): { valid: true; data: ProductInput } | { valid: false; error: string } {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const sku = typeof input.sku === 'string' ? input.sku.trim().toUpperCase() : '';
  const categoryId = typeof input.categoryId === 'string' ? input.categoryId.trim() : '';
  const price = Number(input.price);
  const stock = Number(input.stock);
  const shortDescription = typeof input.shortDescription === 'string' ? input.shortDescription.trim() : '';
  const description = typeof input.description === 'string' ? input.description.trim() : '';
  const brimCm = Number(input.brimCm);
  const weightGrams = Number(input.weightGrams);
  const upfRating = typeof input.upfRating === 'string' ? input.upfRating.trim() : '';
  const sizes = typeof input.sizes === 'string' ? input.sizes.trim() : '';
  const materials = typeof input.materials === 'string' ? input.materials.trim() : '';
  const colorway = typeof input.colorway === 'string' ? input.colorway.trim() : '';
  const imageUrl = typeof input.imageUrl === 'string' ? input.imageUrl.trim() : '';
  const featured = Boolean(input.featured);

  if (name.length < 2 || name.length > 80) {
    return { valid: false, error: 'Hat name must be between 2 and 80 characters.' };
  }
  if (!/^[A-Z0-9-]{3,24}$/.test(sku)) {
    return { valid: false, error: 'SKU must be 3–24 uppercase letters, numbers, or hyphens.' };
  }
  if (!categoryId) {
    return { valid: false, error: 'Select a category.' };
  }
  if (!Number.isFinite(price) || price <= 0 || price > 500000) {
    return { valid: false, error: 'Price must be a positive amount up to KSh 500,000.' };
  }
  if (!Number.isInteger(stock) || stock < 0 || stock > 5000) {
    return { valid: false, error: 'Stock must be a whole number between 0 and 5,000.' };
  }
  if (shortDescription.length < 8 || shortDescription.length > 160) {
    return { valid: false, error: 'Short summary must be between 8 and 160 characters.' };
  }
  if (description.length < 12 || description.length > 1200) {
    return { valid: false, error: 'Full description must be between 12 and 1,200 characters.' };
  }
  if (!Number.isFinite(brimCm) || brimCm < 3 || brimCm > 18) {
    return { valid: false, error: 'Brim width must be between 3 and 18 cm.' };
  }
  if (!Number.isInteger(weightGrams) || weightGrams < 40 || weightGrams > 900) {
    return { valid: false, error: 'Weight must be between 40 and 900 grams.' };
  }
  if (!isSafeImageUrl(imageUrl)) {
    return { valid: false, error: 'Provide a valid image URL or select a studio photo.' };
  }

  return {
    valid: true,
    data: {
      sku,
      name,
      categoryId,
      price: Math.round(price),
      stock,
      shortDescription,
      description,
      brimCm: Math.round(brimCm * 10) / 10,
      weightGrams,
      upfRating: upfRating.slice(0, 24) || 'UPF 50+',
      sizes: sizes.slice(0, 48) || 'S / M / L / XL',
      materials: materials.slice(0, 200) || 'Heavyweight cotton canvas, brass eyelets',
      colorway: colorway.slice(0, 48) || 'Sand',
      imageUrl,
      featured,
    },
  };
}

export interface CheckoutInput {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  country: string;
  postalCode: string;
  notes: string;
}

export function validateCheckoutInput(
  input: Record<string, unknown>,
): { valid: true; data: CheckoutInput } | { valid: false; error: string } {
  const customerName = typeof input.customerName === 'string' ? input.customerName.trim() : '';
  const customerEmail = typeof input.customerEmail === 'string' ? input.customerEmail.trim().toLowerCase() : '';
  const customerPhone = typeof input.customerPhone === 'string' ? input.customerPhone.trim() : '';
  const shippingAddress = typeof input.shippingAddress === 'string' ? input.shippingAddress.trim() : '';
  const city = typeof input.city === 'string' ? input.city.trim() : '';
  const country = typeof input.country === 'string' ? input.country.trim() : '';
  const postalCode = typeof input.postalCode === 'string' ? input.postalCode.trim() : '';
  const notes = typeof input.notes === 'string' ? input.notes.trim() : '';

  if (customerName.length < 2 || customerName.length > 100) {
    return { valid: false, error: 'Enter a valid full name.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail) || customerEmail.length > 120) {
    return { valid: false, error: 'Enter a valid email address.' };
  }
  if (customerPhone.length < 6 || customerPhone.length > 32) {
    return { valid: false, error: 'Enter a valid contact phone number.' };
  }
  if (shippingAddress.length < 5 || shippingAddress.length > 200) {
    return { valid: false, error: 'Enter a complete delivery address.' };
  }
  if (city.length < 2 || city.length > 80) {
    return { valid: false, error: 'Enter the destination city.' };
  }
  if (country.length < 2 || country.length > 80) {
    return { valid: false, error: 'Enter the destination country.' };
  }
  if (postalCode.length < 2 || postalCode.length > 24) {
    return { valid: false, error: 'Enter a valid postal code.' };
  }
  if (notes.length > 400) {
    return { valid: false, error: 'Delivery notes must be 400 characters or fewer.' };
  }

  return {
    valid: true,
    data: {
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      city,
      country,
      postalCode,
      notes,
    },
  };
}
