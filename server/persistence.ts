import fs from 'node:fs';
import path from 'node:path';
import type { StoreData } from '../src/shared/types.ts';
import { DEFAULT_STOREFRONT, createSeedStore } from './storeLogic.ts';
import { isSafeImageUrl } from '../src/shared/catalog.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');

export function loadStore(): StoreData {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreData>;
      if (
        Array.isArray(parsed.categories) &&
        Array.isArray(parsed.products) &&
        Array.isArray(parsed.orders)
      ) {
        const rawStorefront = parsed.storefront;
        const heroImageUrl =
          rawStorefront && typeof rawStorefront.heroImageUrl === 'string' && isSafeImageUrl(rawStorefront.heroImageUrl)
            ? rawStorefront.heroImageUrl
            : DEFAULT_STOREFRONT.heroImageUrl;
        const craftImageUrl =
          rawStorefront && typeof rawStorefront.craftImageUrl === 'string' && isSafeImageUrl(rawStorefront.craftImageUrl)
            ? rawStorefront.craftImageUrl
            : DEFAULT_STOREFRONT.craftImageUrl;

        return {
          categories: parsed.categories,
          products: parsed.products,
          orders: parsed.orders,
          storefront: { heroImageUrl, craftImageUrl },
          nextOrderSequence:
            typeof parsed.nextOrderSequence === 'number' && parsed.nextOrderSequence >= 1000
              ? parsed.nextOrderSequence
              : 1044,
          adminPasswordHash:
            typeof parsed.adminPasswordHash === 'string' && parsed.adminPasswordHash.length > 0
              ? parsed.adminPasswordHash
              : null,
        };
      }
    }
  } catch (err) {
    console.error('Failed to read store file; initializing fresh seed store.', err);
  }

  const seed = createSeedStore();
  saveStore(seed);
  return seed;
}

export function saveStore(store: StoreData): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempPath = path.join(DATA_DIR, `store.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tempPath, STORE_FILE);
}
