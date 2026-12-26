/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AdminAuthStatus, CartItem, Category, Order, Product, StorefrontSettings } from './shared/types.ts';
import { calculateCartSummary } from './shared/catalog.ts';
import {
  fetchAdminAuthStatus,
  fetchAdminOrders,
  fetchCatalog,
  logoutAdmin,
} from './lib/api.ts';
import { CRAFT_IMAGE, HERO_IMAGE } from './lib/presets.ts';
import { useRealtimeSync } from './lib/realtime.ts';
import { Header, type AppView } from './components/Header.tsx';
import { StorefrontView } from './components/StorefrontView.tsx';
import { ProductDetailModal } from './components/ProductDetailModal.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { TrackOrderView } from './components/TrackOrderView.tsx';
import { AdminAuthGate } from './components/AdminAuthGate.tsx';
import { AdminPanel } from './components/AdminPanel.tsx';

const CART_STORAGE_KEY = 'veld_structures_bag_v1';

function readInitialCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        item &&
        typeof item === 'object' &&
        typeof item.productId === 'string' &&
        typeof item.quantity === 'number' &&
        Number.isInteger(item.quantity) &&
        item.quantity > 0,
    );
  } catch {
    return [];
  }
}

interface ToastState {
  id: number;
  message: string;
  tone: 'default' | 'error';
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('store');
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [storefront, setStorefront] = useState<StorefrontSettings>({
    heroImageUrl: HERO_IMAGE,
    craftImageUrl: CRAFT_IMAGE,
  });
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>(readInitialCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const [trackPrefill, setTrackPrefill] = useState<{ orderNumber: string; email: string }>({
    orderNumber: '',
    email: '',
  });

  // Admin auth token stays strictly in React memory (never persisted in localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string, tone: 'default' | 'error' = 'default') => {
    setToast({ id: Date.now(), message, tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3600);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart]);

  const loadCatalog = useCallback(async () => {
    setCatalogError(null);
    try {
      const data = await fetchCatalog();
      setCategories(data.categories);
      setProducts(data.products);
      if (data.storefront) {
        setStorefront(data.storefront);
      }
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to load catalog.');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const loadAdminOrders = useCallback(async (token: string) => {
    try {
      const data = await fetchAdminOrders(token);
      setAdminOrders(data.orders);
    } catch (err) {
      if ((err as { status?: number })?.status === 401) {
        setAdminToken(null);
        setAdminOrders([]);
        setAuthStatus((prev) => (prev ? { ...prev, authenticated: false } : prev));
      }
    }
  }, []);

  const loadAuthStatus = useCallback(async (token: string | null) => {
    setAuthLoading(true);
    try {
      const status = await fetchAdminAuthStatus(token);
      setAuthStatus(status);
      if (status.authenticated && token) {
        await loadAdminOrders(token);
      }
    } catch {
      setAuthStatus(null);
    } finally {
      setAuthLoading(false);
    }
  }, [loadAdminOrders]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    if (activeView === 'admin') {
      void loadAuthStatus(adminToken);
    }
  }, [activeView, adminToken, loadAuthStatus]);

  const { connected } = useRealtimeSync({
    onCategoriesUpdated: (nextCategories) => {
      setCategories(nextCategories);
    },
    onProductsUpdated: (nextProducts) => {
      setProducts(nextProducts);
      setSelectedProduct((prev) =>
        prev ? nextProducts.find((p) => p.id === prev.id) ?? null : null,
      );
    },
    onStorefrontUpdated: (nextStorefront) => {
      setStorefront(nextStorefront);
    },
    onOrdersUpdated: () => {
      if (adminToken) {
        void loadAdminOrders(adminToken);
      }
    },
    onReconnect: () => {
      void loadCatalog();
      if (adminToken) {
        void loadAdminOrders(adminToken);
      }
    },
  });

  const cartSummary = calculateCartSummary(cart, products);

  const handleAddToBag = (product: Product, quantity = 1) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        const nextQty = Math.min(product.stock, existing.quantity + quantity);
        return prev.map((item) =>
          item.productId === product.id ? { ...item, quantity: nextQty } : item,
        );
      }
      return [...prev, { productId: product.id, quantity: Math.min(product.stock, quantity) }];
    });
    notify(`Added ${product.name} to bag.`);
  };

  const handleUpdateCartQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((item) => item.productId !== productId));
      return;
    }
    const product = products.find((p) => p.id === productId);
    const maxQty = product ? product.stock : quantity;
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId ? { ...item, quantity: Math.min(maxQty, quantity) } : item,
      ),
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const handleNavigate = (view: AppView, sectionId?: string) => {
    setActiveView(view);
    if (view === 'store' && sectionId) {
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOrderComplete = (orderNumber: string) => {
    setCart([]);
    notify(`Order ${orderNumber} placed.`);
    void loadCatalog();
    if (adminToken) {
      void loadAdminOrders(adminToken);
    }
  };

  const handleAdminAuthenticated = (token: string, status: AdminAuthStatus) => {
    setAdminToken(token);
    setAuthStatus(status);
    void loadAdminOrders(token);
    notify('Signed in to administrator panel.');
  };

  const handleAdminSignOut = async () => {
    try {
      await logoutAdmin(adminToken);
    } catch {
      // Ignore network errors on sign out
    }
    setAdminToken(null);
    setAdminOrders([]);
    setAuthStatus((prev) => (prev ? { ...prev, authenticated: false } : prev));
    notify('Signed out of administrator panel.');
  };

  const handleAuthExpired = () => {
    setAdminToken(null);
    setAdminOrders([]);
    setAuthStatus((prev) => (prev ? { ...prev, authenticated: false } : prev));
    notify('Session expired. Please sign in again.', 'error');
  };

  return (
    <div className="min-h-screen bg-[#F8F8F6] text-[#181816] flex flex-col">
      <Header
        activeView={activeView}
        cartCount={cartSummary.itemCount}
        onNavigate={handleNavigate}
        onOpenCart={() => setCartOpen(true)}
      />

      <div className="flex-1">
        {activeView === 'store' && (
          <StorefrontView
            categories={categories}
            products={products}
            heroImageUrl={storefront.heroImageUrl}
            craftImageUrl={storefront.craftImageUrl}
            loading={catalogLoading}
            error={catalogError}
            onRetry={() => void loadCatalog()}
            onSelectProduct={setSelectedProduct}
            onQuickAdd={(product) => {
              handleAddToBag(product, 1);
              setCartOpen(true);
            }}
            onNavigateAdmin={() => handleNavigate('admin')}
            onNavigateTrack={() => handleNavigate('track')}
          />
        )}

        {activeView === 'track' && (
          <TrackOrderView
            initialOrderNumber={trackPrefill.orderNumber}
            initialEmail={trackPrefill.email}
            onBackToStore={() => handleNavigate('store')}
          />
        )}

        {activeView === 'admin' && (
          adminToken && authStatus?.authenticated ? (
            <AdminPanel
              token={adminToken}
              categories={categories}
              products={products}
              storefront={storefront}
              orders={adminOrders}
              connected={connected}
              onSyncCategories={setCategories}
              onSyncProducts={setProducts}
              onSyncStorefront={setStorefront}
              onOrderUpdated={(updatedOrder, nextProducts) => {
                setAdminOrders((prev) =>
                  prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o)),
                );
                setProducts(nextProducts);
              }}
              onNotify={notify}
              onSignOut={() => void handleAdminSignOut()}
              onAuthExpired={handleAuthExpired}
              onBackToStore={() => handleNavigate('store')}
            />
          ) : (
            <AdminAuthGate
              authStatus={authStatus}
              loading={authLoading}
              onAuthenticated={handleAdminAuthenticated}
              onBackToStore={() => handleNavigate('store')}
            />
          )
        )}
      </div>

      <ProductDetailModal
        product={selectedProduct}
        categories={categories}
        onClose={() => setSelectedProduct(null)}
        onAddToBag={handleAddToBag}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        products={products}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onOrderComplete={handleOrderComplete}
        onTrackOrder={(orderNumber, email) => {
          setTrackPrefill({ orderNumber, email });
          handleNavigate('track');
        }}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-[60] px-4 py-2.5 text-sm shadow-sm border whitespace-nowrap max-w-[90vw] truncate ${
            toast.tone === 'error'
              ? 'bg-[#7A3022] text-white border-[#5E2419]'
              : 'bg-[#181816] text-[#F8F8F6] border-[#181816]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
