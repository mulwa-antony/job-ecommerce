import crypto from 'node:crypto';
import type { Category, Order, OrderItem, OrderStatus, Product, StoreData, StorefrontSettings } from '../src/shared/types.ts';
import {
  FREE_SHIPPING_THRESHOLD,
  STANDARD_FREIGHT_FEE,
  canTransitionOrder,
  isSafeImageUrl,
  slugifyText,
  validateCategoryInput,
  validateCheckoutInput,
  validateProductInput,
} from '../src/shared/catalog.ts';

export const DEFAULT_STOREFRONT: StorefrontSettings = {
  heroImageUrl: '/src/assets/images/hero_safari_hat_1798266835065.jpg',
  craftImageUrl: '/src/assets/images/craft_hat_detail_1798266835686.jpg',
};

export class StoreError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(keyHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function timingSafeStringMatch(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function createSeedStore(): StoreData {
  const now = '2026-12-18T09:00:00.000Z';
  const categories: Category[] = [
    {
      id: 'cat-widebrim',
      name: 'Wide-Brim',
      slug: 'wide-brim',
      description: 'Structured cotton canvas silhouettes built for high-glare plains and long drives.',
      sortOrder: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'cat-boonie',
      name: 'Boonie Hats',
      slug: 'boonie-hats',
      description: 'Soft-crowned waxed canvas field hats with wind cords and ventilated brass eyelets.',
      sortOrder: 2,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'cat-linen',
      name: 'Linen Sun Hats',
      slug: 'linen-sun-hats',
      description: 'Lightweight breathable flax weaves shaped for calm heat and effortless airflow.',
      sortOrder: 3,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'cat-packable',
      name: 'Packable Bush',
      slug: 'packable-bush',
      description: 'Crush-resistant travel hats that spring back into shape straight from a duffel bag.',
      sortOrder: 4,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const products: Product[] = [
    {
      id: 'hat-kalahari-01',
      sku: 'VH-WB-01',
      name: 'Kalahari Canvas Wide-Brim',
      slug: 'kalahari-canvas-wide-brim',
      categoryId: 'cat-widebrim',
      price: 11800,
      stock: 24,
      shortDescription: 'Heavyweight sand canvas safari hat with saddle leather band and braided chin cord.',
      description:
        'Cut from 12oz unbleached cotton duck and reinforced with concentric brim stitching, the Kalahari Wide-Brim balances rigid sun protection with natural breathability. Finished with a vegetable-tanned leather band and removable braided cord.',
      brimCm: 8.5,
      weightGrams: 185,
      upfRating: 'UPF 50+',
      sizes: 'S / M / L / XL',
      materials: '12oz cotton canvas, saddle leather, brass eyelets',
      colorway: 'Sand',
      imageUrl: '/src/assets/images/hat_wide_brim_1798266835108.jpg',
      featured: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'hat-okavango-02',
      sku: 'VH-BN-02',
      name: 'Okavango Waxed Boonie',
      slug: 'okavango-waxed-boonie',
      categoryId: 'cat-boonie',
      price: 9500,
      stock: 19,
      shortDescription: 'Weather-resistant olive-charcoal waxed canvas boonie with blackened brass vents.',
      description:
        'Dry-waxed in small batches to shed sudden afternoon squalls without feeling heavy or sticky. Its soft, low-profile crown folds flat into a pack pocket while the tonal stitched brim holds a clean downward drape.',
      brimCm: 7.5,
      weightGrams: 142,
      upfRating: 'UPF 50+',
      sizes: 'S / M / L / XL',
      materials: 'Dry-waxed cotton twill, blackened brass eyelets, cotton cord',
      colorway: 'Olive Charcoal',
      imageUrl: '/src/assets/images/hat_canvas_boonie_1798266835269.jpg',
      featured: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'hat-namib-03',
      sku: 'VH-LN-03',
      name: 'Namib Linen Explorer',
      slug: 'namib-linen-explorer',
      categoryId: 'cat-linen',
      price: 12800,
      stock: 6,
      shortDescription: 'Unstructured Belgian flax sun hat with subtle pinch crown and raw-edge stitched brim.',
      description:
        'Spun from coarse pale stone linen for peak midday airflow across arid terrain. An interior cotton grosgrain sweatband softens gently over wear, paired with a tonal buckle tab.',
      brimCm: 9.0,
      weightGrams: 118,
      upfRating: 'UPF 40+',
      sizes: 'S / M / L',
      materials: 'Belgian raw linen, cotton sweatband, antique brass buckle',
      colorway: 'Stone',
      imageUrl: '/src/assets/images/hat_linen_explorer_1798266837033.jpg',
      featured: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'hat-samburu-04',
      sku: 'VH-PB-04',
      name: 'Samburu Packable Bush Hat',
      slug: 'samburu-packable-bush-hat',
      categoryId: 'cat-packable',
      price: 8800,
      stock: 31,
      shortDescription: 'Crush-resistant khaki twill bush hat with woven band and brass-toggle wind strap.',
      description:
        'Built for light-packing overland travel, the Samburu retains a crisp pinch crown after rolling neatly into a duffel bag. Features a dark bound brim edge and quick-adjust canvas chin strap.',
      brimCm: 7.8,
      weightGrams: 136,
      upfRating: 'UPF 50+',
      sizes: 'S / M / L / XL',
      materials: 'Brushed khaki twill, braided leather cord, matte brass toggle',
      colorway: 'Warm Khaki',
      imageUrl: '/src/assets/images/hat_packable_bush_1798266837137.jpg',
      featured: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'hat-serengeti-05',
      sku: 'VH-WB-05',
      name: 'Serengeti Field Fedora',
      slug: 'serengeti-field-fedora',
      categoryId: 'cat-widebrim',
      price: 14500,
      stock: 5,
      shortDescription: 'Oatmeal canvas dress-field silhouette with narrow bridle leather strap and brass buckle.',
      description:
        'Our signature structured oatmeal safari hat pairs tailored urban proportions with rugged field construction. Designed to transition effortlessly from dusty airstrips to evening camp terraces.',
      brimCm: 8.0,
      weightGrams: 172,
      upfRating: 'UPF 50+',
      sizes: 'S / M / L / XL',
      materials: 'Tight-weave oatmeal canvas, bridle leather strap, solid brass',
      colorway: 'Oatmeal',
      imageUrl: '/src/assets/images/hero_safari_hat_1798266835065.jpg',
      featured: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'hat-laikipia-06',
      sku: 'VH-BN-06',
      name: 'Laikipia Bridle-Trim Hat',
      slug: 'laikipia-bridle-trim-hat',
      categoryId: 'cat-boonie',
      price: 16200,
      stock: 11,
      shortDescription: 'Small-batch waxed canvas field hat bound with hand-stitched saddle leather brim trim.',
      description:
        'Reinforced along the entire brim perimeter with oiled saddle leather binding and oversized dark bronze ventilation grommets. Each hat develops a quiet patina shaped by sun, dust, and salt air.',
      brimCm: 8.2,
      weightGrams: 198,
      upfRating: 'UPF 50+',
      sizes: 'M / L / XL',
      materials: 'Waxed cotton canvas, hand-stitched saddle leather, bronze grommets',
      colorway: 'Driftwood',
      imageUrl: '/src/assets/images/craft_hat_detail_1798266835686.jpg',
      featured: false,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const orders: Order[] = [
    {
      id: 'ord-1001',
      orderNumber: 'VH-1041',
      customerName: 'Amara Okafor',
      customerEmail: 'amara@riftvalleyretreats.example',
      customerPhone: '+254 711 402 890',
      shippingAddress: '14 Ngong Ridge Road',
      city: 'Nairobi',
      country: 'Kenya',
      postalCode: '00502',
      notes: 'Please include size M sizing tape insert.',
      items: [
        {
          productId: 'hat-kalahari-01',
          sku: 'VH-WB-01',
          name: 'Kalahari Canvas Wide-Brim',
          unitPrice: 11800,
          quantity: 1,
          lineTotal: 11800,
          imageUrl: '/src/assets/images/hat_wide_brim_1798266835108.jpg',
        },
      ],
      subtotal: 11800,
      shippingFee: 500,
      total: 12300,
      status: 'confirmed',
      trackingNumber: '',
      adminNotes: 'Payment cleared. Queued for afternoon dispatch.',
      restocked: false,
      createdAt: '2026-12-20T14:22:00.000Z',
      updatedAt: '2026-12-21T08:10:00.000Z',
    },
    {
      id: 'ord-1002',
      orderNumber: 'VH-1042',
      customerName: 'Henrik Lindholm',
      customerEmail: 'h.lindholm@nordicfield.example',
      customerPhone: '+46 8 555 2104',
      shippingAddress: '8 Skeppsbron Quay',
      city: 'Stockholm',
      country: 'Sweden',
      postalCode: '111 30',
      notes: 'Gift box preferred with dust bag.',
      items: [
        {
          productId: 'hat-okavango-02',
          sku: 'VH-BN-02',
          name: 'Okavango Waxed Boonie',
          unitPrice: 9500,
          quantity: 1,
          lineTotal: 9500,
          imageUrl: '/src/assets/images/hat_canvas_boonie_1798266835269.jpg',
        },
        {
          productId: 'hat-samburu-04',
          sku: 'VH-PB-04',
          name: 'Samburu Packable Bush Hat',
          unitPrice: 8800,
          quantity: 1,
          lineTotal: 8800,
          imageUrl: '/src/assets/images/hat_packable_bush_1798266837137.jpg',
        },
      ],
      subtotal: 18300,
      shippingFee: 0,
      total: 18300,
      status: 'in_production',
      trackingNumber: 'VLD-EXP-88412',
      adminNotes: 'Packed in rigid travel box with cotton dust bag.',
      restocked: false,
      createdAt: '2026-12-22T11:05:00.000Z',
      updatedAt: '2026-12-23T16:40:00.000Z',
    },
    {
      id: 'ord-1003',
      orderNumber: 'VH-1043',
      customerName: 'Clara Wanjiku',
      customerEmail: 'clara@riftatelier.example',
      customerPhone: '+254 722 555 0148',
      shippingAddress: '22 Riverside Drive',
      city: 'Nairobi',
      country: 'Kenya',
      postalCode: '00100',
      notes: 'Leave at reception desk.',
      items: [
        {
          productId: 'hat-namib-03',
          sku: 'VH-LN-03',
          name: 'Namib Linen Explorer',
          unitPrice: 12800,
          quantity: 1,
          lineTotal: 12800,
          imageUrl: '/src/assets/images/hat_linen_explorer_1798266837033.jpg',
        },
      ],
      subtotal: 12800,
      shippingFee: 500,
      total: 13300,
      status: 'pending',
      trackingNumber: '',
      adminNotes: '',
      restocked: false,
      createdAt: '2026-12-24T17:15:00.000Z',
      updatedAt: '2026-12-24T17:15:00.000Z',
    },
  ];

  return {
    categories,
    products,
    orders,
    storefront: { ...DEFAULT_STOREFRONT },
    nextOrderSequence: 1044,
    adminPasswordHash: null,
  };
}

export function sortCategories(categories: Category[]): Category[] {
  return [...categories].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.name.localeCompare(b.name);
  });
}

export function addCategory(
  store: StoreData,
  rawInput: Record<string, unknown>,
  nowIso = new Date().toISOString(),
): { store: StoreData; category: Category } {
  const parsed = validateCategoryInput({
    name: rawInput.name,
    description: rawInput.description,
    sortOrder: rawInput.sortOrder ?? store.categories.length + 1,
  });
  if (!parsed.valid) throw new StoreError(parsed.error, 400);

  const duplicate = store.categories.find(
    (c) => c.slug === parsed.data.slug || c.name.toLowerCase() === parsed.data.name.toLowerCase(),
  );
  if (duplicate) {
    throw new StoreError(`A category named "${parsed.data.name}" already exists.`, 409);
  }

  const category: Category = {
    id: `cat-${crypto.randomUUID().slice(0, 8)}`,
    name: parsed.data.name,
    slug: parsed.data.slug,
    description: parsed.data.description,
    sortOrder: parsed.data.sortOrder,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    category,
    store: {
      ...store,
      categories: sortCategories([...store.categories, category]),
    },
  };
}

export function updateCategory(
  store: StoreData,
  categoryId: string,
  rawInput: Record<string, unknown>,
  nowIso = new Date().toISOString(),
): { store: StoreData; category: Category } {
  const existing = store.categories.find((c) => c.id === categoryId);
  if (!existing) throw new StoreError('Category not found.', 404);

  const parsed = validateCategoryInput({
    name: rawInput.name ?? existing.name,
    description: rawInput.description ?? existing.description,
    sortOrder: rawInput.sortOrder ?? existing.sortOrder,
  });
  if (!parsed.valid) throw new StoreError(parsed.error, 400);

  const conflict = store.categories.find(
    (c) =>
      c.id !== categoryId &&
      (c.slug === parsed.data.slug || c.name.toLowerCase() === parsed.data.name.toLowerCase()),
  );
  if (conflict) {
    throw new StoreError(`Another category named "${parsed.data.name}" already exists.`, 409);
  }

  const updated: Category = {
    ...existing,
    name: parsed.data.name,
    slug: parsed.data.slug,
    description: parsed.data.description,
    sortOrder: parsed.data.sortOrder,
    updatedAt: nowIso,
  };

  return {
    category: updated,
    store: {
      ...store,
      categories: sortCategories(store.categories.map((c) => (c.id === categoryId ? updated : c))),
    },
  };
}

export function removeCategory(
  store: StoreData,
  categoryId: string,
  reassignToId?: string | null,
  nowIso = new Date().toISOString(),
): { store: StoreData; reassignedCount: number } {
  const existing = store.categories.find((c) => c.id === categoryId);
  if (!existing) throw new StoreError('Category not found.', 404);

  const assignedProducts = store.products.filter((p) => p.categoryId === categoryId);
  let targetCategoryId = '';

  if (assignedProducts.length > 0) {
    if (reassignToId && reassignToId !== categoryId) {
      const target = store.categories.find((c) => c.id === reassignToId);
      if (!target) throw new StoreError('Reassignment category not found.', 400);
      targetCategoryId = target.id;
    } else if (reassignToId === null || reassignToId === '') {
      targetCategoryId = '';
    } else {
      throw new StoreError(
        `This category holds ${assignedProducts.length} hat${assignedProducts.length === 1 ? '' : 's'}. Choose a category to reassign them to.`,
        409,
      );
    }
  }

  const updatedProducts = store.products.map((product) =>
    product.categoryId === categoryId
      ? { ...product, categoryId: targetCategoryId, updatedAt: nowIso }
      : product,
  );

  return {
    reassignedCount: assignedProducts.length,
    store: {
      ...store,
      categories: store.categories.filter((c) => c.id !== categoryId),
      products: updatedProducts,
    },
  };
}

export function addProduct(
  store: StoreData,
  rawInput: Record<string, unknown>,
  nowIso = new Date().toISOString(),
): { store: StoreData; product: Product } {
  const parsed = validateProductInput(rawInput);
  if (!parsed.valid) throw new StoreError(parsed.error, 400);

  if (!store.categories.some((c) => c.id === parsed.data.categoryId)) {
    throw new StoreError('Selected category does not exist.', 400);
  }
  if (store.products.some((p) => p.sku === parsed.data.sku)) {
    throw new StoreError(`SKU "${parsed.data.sku}" is already assigned to another hat.`, 409);
  }

  const baseSlug = slugifyText(parsed.data.name) || 'safari-hat';
  const existingSlugs = new Set(store.products.map((p) => p.slug));
  let slug = baseSlug;
  let suffix = 2;
  while (existingSlugs.has(slug)) {
    slug = `${baseSlug}-${suffix++}`;
  }

  const product: Product = {
    id: `hat-${crypto.randomUUID().slice(0, 8)}`,
    slug,
    ...parsed.data,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    product,
    store: {
      ...store,
      products: [product, ...store.products],
    },
  };
}

export function updateProduct(
  store: StoreData,
  productId: string,
  rawInput: Record<string, unknown>,
  nowIso = new Date().toISOString(),
): { store: StoreData; product: Product } {
  const existing = store.products.find((p) => p.id === productId);
  if (!existing) throw new StoreError('Hat not found.', 404);

  const keys = Object.keys(rawInput);
  if (keys.length === 1 && keys[0] === 'stock') {
    const nextStock = Number(rawInput.stock);
    if (!Number.isInteger(nextStock) || nextStock < 0 || nextStock > 5000) {
      throw new StoreError('Stock must be a whole number between 0 and 5,000.', 400);
    }
    const updated: Product = { ...existing, stock: nextStock, updatedAt: nowIso };
    return {
      product: updated,
      store: {
        ...store,
        products: store.products.map((p) => (p.id === productId ? updated : p)),
      },
    };
  }

  const merged: Record<string, unknown> = {
    sku: rawInput.sku ?? existing.sku,
    name: rawInput.name ?? existing.name,
    categoryId: rawInput.categoryId ?? existing.categoryId,
    price: rawInput.price ?? existing.price,
    stock: rawInput.stock ?? existing.stock,
    shortDescription: rawInput.shortDescription ?? existing.shortDescription,
    description: rawInput.description ?? existing.description,
    brimCm: rawInput.brimCm ?? existing.brimCm,
    weightGrams: rawInput.weightGrams ?? existing.weightGrams,
    upfRating: rawInput.upfRating ?? existing.upfRating,
    sizes: rawInput.sizes ?? existing.sizes,
    materials: rawInput.materials ?? existing.materials,
    colorway: rawInput.colorway ?? existing.colorway,
    imageUrl: rawInput.imageUrl ?? existing.imageUrl,
    featured: rawInput.featured ?? existing.featured,
  };

  const parsed = validateProductInput(merged);
  if (!parsed.valid) throw new StoreError(parsed.error, 400);

  if (parsed.data.categoryId && !store.categories.some((c) => c.id === parsed.data.categoryId)) {
    throw new StoreError('Selected category does not exist.', 400);
  }
  if (store.products.some((p) => p.id !== productId && p.sku === parsed.data.sku)) {
    throw new StoreError(`SKU "${parsed.data.sku}" is already assigned to another hat.`, 409);
  }

  const updated: Product = {
    ...existing,
    ...parsed.data,
    slug: slugifyText(parsed.data.name) || existing.slug,
    updatedAt: nowIso,
  };

  return {
    product: updated,
    store: {
      ...store,
      products: store.products.map((p) => (p.id === productId ? updated : p)),
    },
  };
}

export function removeProduct(
  store: StoreData,
  productId: string,
): StoreData {
  if (!store.products.some((p) => p.id === productId)) {
    throw new StoreError('Hat not found.', 404);
  }
  return {
    ...store,
    products: store.products.filter((p) => p.id !== productId),
  };
}

export function createOrder(
  store: StoreData,
  rawInput: Record<string, unknown>,
  nowIso = new Date().toISOString(),
): { store: StoreData; order: Order } {
  const customerParsed = validateCheckoutInput(rawInput);
  if (!customerParsed.valid) throw new StoreError(customerParsed.error, 400);

  const rawItems = Array.isArray(rawInput.items) ? rawInput.items : [];
  if (rawItems.length === 0) {
    throw new StoreError('Your bag is empty.', 400);
  }

  const requestedQty = new Map<string, number>();
  for (const item of rawItems) {
    if (!item || typeof item !== 'object') {
      throw new StoreError('Invalid order item.', 400);
    }
    const productId = typeof (item as Record<string, unknown>).productId === 'string'
      ? ((item as Record<string, unknown>).productId as string).trim()
      : '';
    const quantity = Number((item as Record<string, unknown>).quantity);
    if (!productId || !Number.isInteger(quantity) || quantity <= 0 || quantity > 50) {
      throw new StoreError('Each order item must have a valid quantity between 1 and 50.', 400);
    }
    requestedQty.set(productId, (requestedQty.get(productId) ?? 0) + quantity);
  }

  const orderItems: OrderItem[] = [];
  let subtotal = 0;

  for (const [productId, quantity] of requestedQty.entries()) {
    const product = store.products.find((p) => p.id === productId);
    if (!product) {
      throw new StoreError('One of the selected hats is no longer available.', 400);
    }
    if (product.stock < quantity) {
      throw new StoreError(
        `Insufficient inventory for ${product.name} (${product.stock} available).`,
        409,
      );
    }
    const lineTotal = product.price * quantity;
    orderItems.push({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      unitPrice: product.price,
      quantity,
      lineTotal,
      imageUrl: product.imageUrl,
    });
    subtotal += lineTotal;
  }

  const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_FREIGHT_FEE;
  const orderNumber = `VH-${store.nextOrderSequence}`;

  const order: Order = {
    id: `ord-${crypto.randomUUID().slice(0, 8)}`,
    orderNumber,
    ...customerParsed.data,
    items: orderItems,
    subtotal,
    shippingFee,
    total: subtotal + shippingFee,
    status: 'pending',
    trackingNumber: '',
    adminNotes: '',
    restocked: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const updatedProducts = store.products.map((product) => {
    const qty = requestedQty.get(product.id);
    if (!qty) return product;
    return {
      ...product,
      stock: product.stock - qty,
      updatedAt: nowIso,
    };
  });

  return {
    order,
    store: {
      ...store,
      products: updatedProducts,
      orders: [order, ...store.orders],
      nextOrderSequence: store.nextOrderSequence + 1,
    },
  };
}

export function updateOrder(
  store: StoreData,
  orderId: string,
  rawInput: Record<string, unknown>,
  nowIso = new Date().toISOString(),
): { store: StoreData; order: Order; stockRestored: boolean } {
  const existing = store.orders.find((o) => o.id === orderId);
  if (!existing) throw new StoreError('Order not found.', 404);

  const nextStatus = typeof rawInput.status === 'string'
    ? (rawInput.status as OrderStatus)
    : existing.status;

  if (!canTransitionOrder(existing.status, nextStatus)) {
    throw new StoreError(
      `Cannot move an order from "${existing.status}" to "${nextStatus}".`,
      400,
    );
  }

  const trackingNumber = typeof rawInput.trackingNumber === 'string'
    ? rawInput.trackingNumber.trim().slice(0, 64)
    : existing.trackingNumber;
  const adminNotes = typeof rawInput.adminNotes === 'string'
    ? rawInput.adminNotes.trim().slice(0, 600)
    : existing.adminNotes;

  let stockRestored = false;
  let updatedProducts = store.products;
  let restocked = existing.restocked;

  if (nextStatus === 'cancelled' && existing.status !== 'cancelled' && !existing.restocked) {
    const returnMap = new Map<string, number>();
    for (const item of existing.items) {
      returnMap.set(item.productId, (returnMap.get(item.productId) ?? 0) + item.quantity);
    }
    updatedProducts = store.products.map((product) => {
      const qty = returnMap.get(product.id);
      if (!qty) return product;
      return {
        ...product,
        stock: product.stock + qty,
        updatedAt: nowIso,
      };
    });
    restocked = true;
    stockRestored = true;
  }

  const updatedOrder: Order = {
    ...existing,
    status: nextStatus,
    trackingNumber,
    adminNotes,
    restocked,
    updatedAt: nowIso,
  };

  return {
    order: updatedOrder,
    stockRestored,
    store: {
      ...store,
      products: updatedProducts,
      orders: store.orders.map((o) => (o.id === orderId ? updatedOrder : o)),
    },
  };
}

export function updateStorefrontSettings(
  store: StoreData,
  rawInput: Record<string, unknown>,
): { store: StoreData; storefront: StorefrontSettings } {
  const current = store.storefront ?? DEFAULT_STOREFRONT;
  const heroCandidate =
    typeof rawInput.heroImageUrl === 'string' ? rawInput.heroImageUrl.trim() : current.heroImageUrl;
  const craftCandidate =
    typeof rawInput.craftImageUrl === 'string' ? rawInput.craftImageUrl.trim() : current.craftImageUrl;

  if (!isSafeImageUrl(heroCandidate)) {
    throw new StoreError('Hero image must be an uploaded photo, studio image, or valid http(s) URL.', 400);
  }
  if (!isSafeImageUrl(craftCandidate)) {
    throw new StoreError('Craft image must be an uploaded photo, studio image, or valid http(s) URL.', 400);
  }

  const nextStorefront: StorefrontSettings = {
    heroImageUrl: heroCandidate,
    craftImageUrl: craftCandidate,
  };

  return {
    storefront: nextStorefront,
    store: {
      ...store,
      storefront: nextStorefront,
    },
  };
}
