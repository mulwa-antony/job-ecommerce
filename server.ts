import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import express, { type Request, type Response, type NextFunction } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import type { PublicOrderTracking, RealtimeMessage } from './src/shared/types.ts';
import { loadStore, saveStore } from './server/persistence.ts';
import {
  StoreError,
  addCategory,
  addProduct,
  createOrder,
  removeCategory,
  removeProduct,
  sortCategories,
  updateCategory,
  updateOrder,
  updateProduct,
  updateStorefrontSettings,
} from './server/storeLogic.ts';
import {
  parseAndValidateImageUpload,
  resolveUploadedImagePath,
  saveUploadedImage,
} from './server/uploads.ts';
import {
  claimInitialAdminPassword,
  createSessionToken,
  getAdminAuthStatus,
  isSessionValid,
  revokeSessionToken,
  verifyAdminPassword,
} from './server/auth.ts';

const PORT = Number(process.env.PORT ?? 3000);
const isProduction = process.env.NODE_ENV === 'production';

let store = loadStore();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '512kb' }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(message: RealtimeMessage): void {
  const payload = JSON.stringify(message);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

wss.on('connection', (socket) => {
  const hello: RealtimeMessage = { type: 'connected', timestamp: new Date().toISOString() };
  socket.send(JSON.stringify(hello));
  socket.on('error', () => {
    // Ignore transient client socket errors
  });
});

// Simple per-IP in-memory rate limit for admin login/setup
const authAttempts = new Map<string, { count: number; resetAt: number }>();
function checkAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  entry.count += 1;
  return entry.count <= 20;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!isSessionValid(req.headers.authorization)) {
    res.status(401).json({ error: 'Administrator sign-in required.' });
    return;
  }
  next();
}

function commitStore(next: typeof store): void {
  store = next;
  saveStore(store);
}

// Public uploaded images (strict UUID filename allowlist + directory confinement)
app.get('/uploads/:filename', (req, res) => {
  const resolved = resolveUploadedImagePath(req.params.filename);
  if (!resolved) {
    res.status(404).send('Image not found.');
    return;
  }
  res.setHeader('Content-Type', resolved.mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(resolved.filePath);
});

// Public Catalog
app.get('/api/catalog', (_req, res) => {
  res.json({
    categories: sortCategories(store.categories),
    products: store.products,
    storefront: store.storefront,
  });
});

// Public Order Tracking (requires both order number and matching email)
app.get('/api/orders/track', (req, res) => {
  const orderNumber = typeof req.query.orderNumber === 'string'
    ? req.query.orderNumber.trim().toUpperCase()
    : '';
  const email = typeof req.query.email === 'string'
    ? req.query.email.trim().toLowerCase()
    : '';

  if (!orderNumber || !email) {
    res.status(400).json({ error: 'Enter both your order number and email address.' });
    return;
  }

  const order = store.orders.find(
    (o) => o.orderNumber.toUpperCase() === orderNumber && o.customerEmail.toLowerCase() === email,
  );
  if (!order) {
    res.status(404).json({ error: 'No matching order found for those details.' });
    return;
  }

  const tracking: PublicOrderTracking = {
    orderNumber: order.orderNumber,
    status: order.status,
    trackingNumber: order.trackingNumber,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    subtotal: order.subtotal,
    shippingFee: order.shippingFee,
    total: order.total,
    country: order.country,
    city: order.city,
    items: order.items.map((item) => ({
      name: item.name,
      sku: item.sku,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
    })),
  };

  res.json({ order: tracking });
});

// Public Checkout
app.post('/api/orders', (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body as Record<string, unknown> : {};
  const result = createOrder(store, body);
  commitStore(result.store);

  const timestamp = new Date().toISOString();
  broadcast({ type: 'products:updated', products: store.products, timestamp });
  // Content-free signal so unauthenticated sockets never receive customer PII
  broadcast({ type: 'orders:updated', timestamp });

  res.status(201).json({
    order: {
      orderNumber: result.order.orderNumber,
      status: result.order.status,
      subtotal: result.order.subtotal,
      shippingFee: result.order.shippingFee,
      total: result.order.total,
      customerName: result.order.customerName,
      customerEmail: result.order.customerEmail,
      createdAt: result.order.createdAt,
      items: result.order.items,
    },
  });
});

// Admin Auth
app.get('/api/admin/auth/status', (req, res) => {
  res.json(getAdminAuthStatus(store, req.headers.authorization));
});

app.post('/api/admin/auth/setup', (req, res) => {
  if (!checkAuthRateLimit(req.ip ?? 'unknown')) {
    res.status(429).json({ error: 'Too many attempts. Please wait a minute.' });
    return;
  }
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const result = claimInitialAdminPassword(store, password);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  commitStore(result.nextStore);
  res.status(201).json({
    token: result.token,
    status: getAdminAuthStatus(store, `Bearer ${result.token}`),
  });
});

app.post('/api/admin/auth/login', (req, res) => {
  if (!checkAuthRateLimit(req.ip ?? 'unknown')) {
    res.status(429).json({ error: 'Too many attempts. Please wait a minute.' });
    return;
  }
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!password) {
    res.status(400).json({ error: 'Enter your administrator password.' });
    return;
  }
  if (!verifyAdminPassword(store, password)) {
    res.status(401).json({ error: 'Incorrect administrator password.' });
    return;
  }
  const token = createSessionToken();
  res.json({
    token,
    status: getAdminAuthStatus(store, `Bearer ${token}`),
  });
});

app.post('/api/admin/auth/logout', (req, res) => {
  revokeSessionToken(req.headers.authorization);
  res.json({ ok: true });
});

// Admin Categories (Real-Time)
app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body as Record<string, unknown> : {};
  const result = addCategory(store, body);
  commitStore(result.store);

  broadcast({
    type: 'categories:updated',
    categories: store.categories,
    timestamp: new Date().toISOString(),
  });
  res.status(201).json({ category: result.category, categories: store.categories });
});

app.patch('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body as Record<string, unknown> : {};
  const result = updateCategory(store, req.params.id, body);
  commitStore(result.store);

  broadcast({
    type: 'categories:updated',
    categories: store.categories,
    timestamp: new Date().toISOString(),
  });
  res.json({ category: result.category, categories: store.categories });
});

app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const reassignParam = req.query.reassignTo;
  const reassignToId = typeof reassignParam === 'string' ? reassignParam : undefined;
  const result = removeCategory(store, req.params.id, reassignToId);
  commitStore(result.store);

  const timestamp = new Date().toISOString();
  broadcast({ type: 'categories:updated', categories: store.categories, timestamp });
  if (result.reassignedCount > 0) {
    broadcast({ type: 'products:updated', products: store.products, timestamp });
  }
  res.json({
    categories: store.categories,
    products: store.products,
    reassignedCount: result.reassignedCount,
  });
});

// Admin Products / Inventory
app.post('/api/admin/products', requireAdmin, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body as Record<string, unknown> : {};
  const result = addProduct(store, body);
  commitStore(result.store);

  broadcast({
    type: 'products:updated',
    products: store.products,
    timestamp: new Date().toISOString(),
  });
  res.status(201).json({ product: result.product, products: store.products });
});

app.patch('/api/admin/products/:id', requireAdmin, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body as Record<string, unknown> : {};
  const result = updateProduct(store, req.params.id, body);
  commitStore(result.store);

  broadcast({
    type: 'products:updated',
    products: store.products,
    timestamp: new Date().toISOString(),
  });
  res.json({ product: result.product, products: store.products });
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  const next = removeProduct(store, req.params.id);
  commitStore(next);

  broadcast({
    type: 'products:updated',
    products: store.products,
    timestamp: new Date().toISOString(),
  });
  res.json({ products: store.products });
});

// Admin Orders
app.get('/api/admin/orders', requireAdmin, (_req, res) => {
  res.json({ orders: store.orders });
});

app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body as Record<string, unknown> : {};
  const result = updateOrder(store, req.params.id, body);
  commitStore(result.store);

  const timestamp = new Date().toISOString();
  broadcast({ type: 'orders:updated', timestamp });
  if (result.stockRestored) {
    broadcast({ type: 'products:updated', products: store.products, timestamp });
  }
  res.json({
    order: result.order,
    stockRestored: result.stockRestored,
    products: store.products,
  });
});

// Admin Image Upload (route-scoped body limit so global limit stays 512kb)
app.post(
  '/api/admin/uploads',
  requireAdmin,
  express.json({ limit: '8mb' }),
  (req, res) => {
    const dataUrl = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>).dataUrl : undefined;
    const validated = parseAndValidateImageUpload(dataUrl);
    const imageUrl = saveUploadedImage(validated);
    res.status(201).json({ imageUrl });
  },
);

// Admin Storefront Imagery Settings (Real-Time)
app.patch('/api/admin/storefront', requireAdmin, (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body as Record<string, unknown> : {};
  const result = updateStorefrontSettings(store, body);
  commitStore(result.store);

  broadcast({
    type: 'storefront:updated',
    storefront: result.storefront,
    timestamp: new Date().toISOString(),
  });
  res.json({ storefront: result.storefront });
});

// Unknown API route handler
app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

// Error handler
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof StoreError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error('Server error:', err);
  res.status(500).json({ error: 'Unexpected server error.' });
});

async function start(): Promise<void> {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`The Mara Tailor server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
