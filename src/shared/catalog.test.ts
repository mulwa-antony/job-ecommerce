import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FREE_SHIPPING_THRESHOLD,
  STANDARD_FREIGHT_FEE,
  calculateCartSummary,
  canTransitionOrder,
  filterProducts,
  formatCurrency,
  isSafeImageUrl,
  slugifyText,
  validateCategoryInput,
  validateCheckoutInput,
  validateProductInput,
} from './catalog.ts';
import { createSeedStore } from '../../server/storeLogic.ts';

test('slugifyText normalizes category titles cleanly', () => {
  assert.equal(slugifyText('Felt & Wool Hats!'), 'felt-wool-hats');
  assert.equal(slugifyText('  Packable   Bush  '), 'packable-bush');
});

test('isSafeImageUrl accepts local generated images, uploaded images, and https, rejects javascript/data/svg', () => {
  assert.equal(isSafeImageUrl('/src/assets/images/hat_wide_brim_1798266835108.jpg'), true);
  assert.equal(isSafeImageUrl('/uploads/550e8400-e29b-41d4-a716-446655440000.webp'), true);
  assert.equal(isSafeImageUrl('/uploads/550e8400-e29b-41d4-a716-446655440000.svg'), false);
  assert.equal(isSafeImageUrl('/uploads/../secret.jpg'), false);
  assert.equal(isSafeImageUrl('https://example.com/hat.jpg'), true);
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:image/svg+xml;base64,abc'), false);
  assert.equal(isSafeImageUrl('/src/assets/images/../../secret'), false);
});

test('formatCurrency outputs KSh with grouped whole shillings', () => {
  assert.equal(formatCurrency(12500), 'KSh 12,500');
  assert.equal(formatCurrency(500), 'KSh 500');
});

test('calculateCartSummary computes shipping fee and free threshold', () => {
  const { products } = createSeedStore();
  const wideBrim = products.find((p) => p.id === 'hat-kalahari-01')!; // 11800
  const belowThreshold = calculateCartSummary([{ productId: wideBrim.id, quantity: 1 }], products);
  assert.equal(belowThreshold.subtotal, 11800);
  assert.equal(belowThreshold.shippingFee, STANDARD_FREIGHT_FEE);
  assert.equal(belowThreshold.qualifiesForFreeShipping, false);
  assert.equal(belowThreshold.total, 11800 + STANDARD_FREIGHT_FEE);

  const aboveThreshold = calculateCartSummary([{ productId: wideBrim.id, quantity: 2 }], products);
  assert.equal(aboveThreshold.subtotal, 23600);
  assert.ok(aboveThreshold.subtotal >= FREE_SHIPPING_THRESHOLD);
  assert.equal(aboveThreshold.shippingFee, 0);
  assert.equal(aboveThreshold.qualifiesForFreeShipping, true);
  assert.equal(aboveThreshold.total, 23600);
});

test('filterProducts filters by category slug, search text, and sort order', () => {
  const { categories, products } = createSeedStore();
  const booniesOnly = filterProducts(products, categories, { categorySlug: 'boonie-hats' });
  assert.ok(booniesOnly.length > 0);
  assert.ok(booniesOnly.every((p) => p.categoryId === 'cat-boonie'));

  const searched = filterProducts(products, categories, { search: 'Okavango' });
  assert.equal(searched.length, 1);
  assert.equal(searched[0].sku, 'VH-BN-02');

  const byPriceAsc = filterProducts(products, categories, { sort: 'price_asc' });
  for (let i = 1; i < byPriceAsc.length; i += 1) {
    assert.ok(byPriceAsc[i].price >= byPriceAsc[i - 1].price);
  }
});

test('order status transitions follow fulfillment lifecycle', () => {
  assert.equal(canTransitionOrder('pending', 'confirmed'), true);
  assert.equal(canTransitionOrder('pending', 'cancelled'), true);
  assert.equal(canTransitionOrder('pending', 'delivered'), false);
  assert.equal(canTransitionOrder('shipped', 'delivered'), true);
  assert.equal(canTransitionOrder('shipped', 'cancelled'), false);
  assert.equal(canTransitionOrder('cancelled', 'confirmed'), false);
});

test('validation helpers reject malformed inputs cleanly', () => {
  assert.equal(validateCategoryInput({ name: 'A' }).valid, false);
  assert.equal(validateCategoryInput({ name: 'Canvas Caps', description: 'Field caps' }).valid, true);

  assert.equal(
    validateProductInput({
      name: 'Test Hat',
      sku: 'bad sku!',
      categoryId: 'cat-widebrim',
      price: 95,
      stock: 10,
      shortDescription: 'Minimal hat test description.',
      description: 'Detailed craft description for testing.',
      brimCm: 8,
      weightGrams: 160,
      imageUrl: '/src/assets/images/hat_wide_brim_1798266835108.jpg',
    }).valid,
    false,
  );

  assert.equal(
    validateCheckoutInput({
      customerName: 'Sam',
      customerEmail: 'not-an-email',
      customerPhone: '123456',
      shippingAddress: '12 Road',
      city: 'Nairobi',
      country: 'Kenya',
      postalCode: '00100',
    }).valid,
    false,
  );
});
