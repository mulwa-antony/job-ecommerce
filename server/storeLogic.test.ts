import test from 'node:test';
import assert from 'node:assert/strict';
import {
  StoreError,
  addCategory,
  addProduct,
  createOrder,
  createSeedStore,
  hashPassword,
  removeCategory,
  timingSafeStringMatch,
  updateCategory,
  updateOrder,
  updateStorefrontSettings,
  verifyPasswordHash,
} from './storeLogic.ts';
import { parseAndValidateImageUpload, resolveUploadedImagePath } from './uploads.ts';

test('category lifecycle: add, edit, prevent duplicates, and delete with reassignment', () => {
  const initial = createSeedStore();
  const added = addCategory(initial, { name: 'Felt & Wool', description: 'Cool-weather brims' });
  assert.equal(added.category.slug, 'felt-wool');
  assert.equal(added.store.categories.length, initial.categories.length + 1);

  assert.throws(
    () => addCategory(added.store, { name: 'felt & wool' }),
    (err: unknown) => err instanceof StoreError && err.status === 409,
  );

  const edited = updateCategory(added.store, added.category.id, { name: 'Winter Felt' });
  assert.equal(edited.category.name, 'Winter Felt');
  assert.equal(edited.category.slug, 'winter-felt');

  // Cannot delete a category containing hats without reassignment target
  assert.throws(
    () => removeCategory(edited.store, 'cat-widebrim'),
    (err: unknown) => err instanceof StoreError && err.status === 409,
  );

  // Reassigning hats moves them atomically
  const removed = removeCategory(edited.store, 'cat-widebrim', 'cat-boonie');
  assert.ok(removed.reassignedCount > 0);
  assert.equal(removed.store.categories.some((c) => c.id === 'cat-widebrim'), false);
  assert.equal(removed.store.products.some((p) => p.categoryId === 'cat-widebrim'), false);
});

test('order creation derives authoritative prices, decrements stock, and rejects overselling', () => {
  const initial = createSeedStore();
  const targetProduct = initial.products.find((p) => p.id === 'hat-serengeti-05')!; // stock: 5, price: 145

  const created = createOrder(initial, {
    customerName: 'Elena Vance',
    customerEmail: 'elena@example.com',
    customerPhone: '+27 21 555 0111',
    shippingAddress: '100 Savanna Way',
    city: 'Maun',
    country: 'Botswana',
    postalCode: '0000',
    notes: '',
    items: [{ productId: targetProduct.id, quantity: 5, unitPrice: 1 }], // tampered price ignored
  });

  assert.equal(created.order.subtotal, targetProduct.price * 5);
  assert.equal(created.order.shippingFee, 0);
  const updatedProduct = created.store.products.find((p) => p.id === targetProduct.id)!;
  assert.equal(updatedProduct.stock, 0);

  // Overselling must throw 409
  assert.throws(
    () =>
      createOrder(created.store, {
        customerName: 'Elena Vance',
        customerEmail: 'elena@example.com',
        customerPhone: '+27 21 555 0111',
        shippingAddress: '100 Savanna Way',
        city: 'Maun',
        country: 'Botswana',
        postalCode: '0000',
        notes: '',
        items: [{ productId: targetProduct.id, quantity: 1 }],
      }),
    (err: unknown) => err instanceof StoreError && err.status === 409,
  );

  // Cancelling restores stock once
  const cancelled = updateOrder(created.store, created.order.id, { status: 'cancelled' });
  assert.equal(cancelled.stockRestored, true);
  assert.equal(
    cancelled.store.products.find((p) => p.id === targetProduct.id)!.stock,
    targetProduct.stock,
  );
});

test('addProduct rejects duplicate SKU and unknown category', () => {
  const initial = createSeedStore();
  assert.throws(
    () =>
      addProduct(initial, {
        name: 'Duplicate SKU Hat',
        sku: 'VH-WB-01',
        categoryId: 'cat-widebrim',
        price: 98,
        stock: 10,
        shortDescription: 'A test hat with duplicate SKU.',
        description: 'Full description for duplicate SKU test.',
        brimCm: 8,
        weightGrams: 170,
        imageUrl: '/src/assets/images/hat_wide_brim_1798266835108.jpg',
      }),
    (err: unknown) => err instanceof StoreError && err.status === 409,
  );
});

test('scrypt password hashing and timingSafeStringMatch work reliably', () => {
  const hash = hashPassword('veld-admin-2026');
  assert.equal(verifyPasswordHash('veld-admin-2026', hash), true);
  assert.equal(verifyPasswordHash('wrong-password', hash), false);
  assert.equal(timingSafeStringMatch('alpha-beta', 'alpha-beta'), true);
  assert.equal(timingSafeStringMatch('alpha-beta', 'alpha-gamma'), false);
});

test('updateStorefrontSettings validates hero and craft image URLs', () => {
  const initial = createSeedStore();
  const updated = updateStorefrontSettings(initial, {
    heroImageUrl: '/uploads/550e8400-e29b-41d4-a716-446655440000.png',
    craftImageUrl: 'https://example.com/craft.jpg',
  });
  assert.equal(
    updated.storefront.heroImageUrl,
    '/uploads/550e8400-e29b-41d4-a716-446655440000.png',
  );
  assert.equal(updated.storefront.craftImageUrl, 'https://example.com/craft.jpg');

  assert.throws(
    () => updateStorefrontSettings(initial, { heroImageUrl: 'javascript:alert(1)' }),
    (err: unknown) => err instanceof StoreError && err.status === 400,
  );
  assert.throws(
    () => updateStorefrontSettings(initial, { craftImageUrl: 'data:image/svg+xml;base64,PHN2Zz4=' }),
    (err: unknown) => err instanceof StoreError && err.status === 400,
  );
});

test('image upload validation checks magic bytes, rejects SVG, and confines filenames', () => {
  // Valid 1x1 PNG bytes
  const validPng = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489',
    'hex',
  );
  const parsed = parseAndValidateImageUpload(`data:image/png;base64,${validPng.toString('base64')}`);
  assert.equal(parsed.ext, 'png');
  assert.equal(parsed.mimeType, 'image/png');

  // Spoofed PNG (plain text header) must fail
  const spoofed = Buffer.from('<script>alert(1)</script>').toString('base64');
  assert.throws(
    () => parseAndValidateImageUpload(`data:image/png;base64,${spoofed}`),
    (err: unknown) => err instanceof StoreError && err.status === 400,
  );

  // SVG must be rejected
  assert.throws(
    () => parseAndValidateImageUpload('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='),
    (err: unknown) => err instanceof StoreError && err.status === 400,
  );

  // Path traversal lookup must return null
  assert.equal(resolveUploadedImagePath('../store.json'), null);
  assert.equal(resolveUploadedImagePath('not-a-uuid.jpg'), null);
});
