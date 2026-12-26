import { ArrowLeft, Image as ImageIcon, Layers, LayoutGrid, LogOut, Package, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import type { Category, Order, Product, StorefrontSettings } from '../shared/types.ts';
import { AdminOverview } from './admin/AdminOverview.tsx';
import { AdminInventory } from './admin/AdminInventory.tsx';
import { AdminCategories } from './admin/AdminCategories.tsx';
import { AdminStorefront } from './admin/AdminStorefront.tsx';
import { AdminOrders } from './admin/AdminOrders.tsx';

type AdminTab = 'overview' | 'inventory' | 'categories' | 'storefront' | 'orders';

interface AdminPanelProps {
  token: string;
  categories: Category[];
  products: Product[];
  storefront: StorefrontSettings;
  orders: Order[];
  connected: boolean;
  onSyncCategories: (categories: Category[]) => void;
  onSyncProducts: (products: Product[]) => void;
  onSyncStorefront: (storefront: StorefrontSettings) => void;
  onOrderUpdated: (order: Order, products: Product[], stockRestored: boolean) => void;
  onNotify: (message: string, tone?: 'default' | 'error') => void;
  onSignOut: () => void;
  onAuthExpired: () => void;
  onBackToStore: () => void;
}

const TAB_TITLES: Record<AdminTab, { title: string; subtitle: string }> = {
  overview: {
    title: 'Overview',
    subtitle: 'Operational summary across inventory, orders, and live storefront categories.',
  },
  inventory: {
    title: 'Inventory',
    subtitle: 'Add, edit, or remove safari hat styles and adjust stock quantities.',
  },
  categories: {
    title: 'Categories',
    subtitle: 'Real-time storefront category management with automatic hat reassignment.',
  },
  storefront: {
    title: 'Images',
    subtitle: 'Update hero banner, craft feature, and product detail photographs in real time.',
  },
  orders: {
    title: 'Orders',
    subtitle: 'Review orders, update fulfillment stages, and assign tracking numbers.',
  },
};

export function AdminPanel({
  token,
  categories,
  products,
  storefront,
  orders,
  connected,
  onSyncCategories,
  onSyncProducts,
  onSyncStorefront,
  onOrderUpdated,
  onNotify,
  onSignOut,
  onAuthExpired,
  onBackToStore,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutGrid; count?: number }> = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'inventory', label: 'Inventory', icon: Package, count: products.length },
    { id: 'categories', label: 'Categories', icon: Layers, count: categories.length },
    { id: 'storefront', label: 'Images', icon: ImageIcon },
    { id: 'orders', label: 'Orders', icon: ShoppingBag, count: orders.length },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col lg:flex-row bg-[#F8F8F6]">
      {/* Sidebar navigation */}
      <aside className="lg:w-60 bg-white border-b lg:border-b-0 lg:border-r border-[#E2E0D9] shrink-0 flex flex-col justify-between">
        <div className="p-4 lg:p-6">
          <p className="hidden lg:block text-xs text-[#78756E] mb-4 px-2">Admin Console</p>
          <nav
            aria-label="Admin sections"
            className="flex lg:flex-col gap-1 overflow-x-auto"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center justify-between gap-3 px-3 py-2.5 text-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#2E3B32] text-[#F8F8F6] font-medium'
                      : 'text-[#5C5A54] hover:text-[#181816] hover:bg-[#F0EEEA]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        active ? 'text-[#DCE3DD]' : 'text-[#78756E]'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-6 border-t border-[#E2E0D9] space-y-3 text-xs">
          <p className="font-mono text-[#78756E]">
            {connected ? 'Realtime: Connected' : 'Realtime: Reconnecting'}
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onBackToStore}
              className="flex items-center gap-2 text-[#5C5A54] hover:text-[#181816] cursor-pointer text-left"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>View storefront</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="flex items-center gap-2 text-[#5C5A54] hover:text-[#8C3D2E] cursor-pointer text-left"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main workspace */}
      <main className="flex-1 min-w-0 p-5 sm:p-8 lg:p-10 max-w-[1280px]">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 mb-8 border-b border-[#E2E0D9]">
          <div>
            <p className="text-xs text-[#78756E] mb-1">
              Admin / {TAB_TITLES[activeTab].title}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#181816] leading-tight">
              {TAB_TITLES[activeTab].title}
            </h1>
            <p className="text-sm text-[#5C5A54] mt-1">{TAB_TITLES[activeTab].subtitle}</p>
          </div>
          <div className="flex lg:hidden items-center gap-4 text-xs">
            <button
              type="button"
              onClick={onBackToStore}
              className="text-[#5C5A54] hover:text-[#181816] cursor-pointer"
            >
              Storefront
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="text-[#8C3D2E] cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>

        {activeTab === 'overview' && (
          <AdminOverview
            categories={categories}
            products={products}
            orders={orders}
            onNavigateTab={setActiveTab}
            onSelectOrder={(order) => {
              setSelectedOrderId(order.id);
              setActiveTab('orders');
            }}
          />
        )}

        {activeTab === 'inventory' && (
          <AdminInventory
            token={token}
            categories={categories}
            products={products}
            onSyncProducts={onSyncProducts}
            onNotify={onNotify}
            onAuthExpired={onAuthExpired}
          />
        )}

        {activeTab === 'categories' && (
          <AdminCategories
            token={token}
            categories={categories}
            products={products}
            connected={connected}
            onSyncCategories={onSyncCategories}
            onSyncProducts={onSyncProducts}
            onNotify={onNotify}
            onAuthExpired={onAuthExpired}
          />
        )}

        {activeTab === 'storefront' && (
          <AdminStorefront
            token={token}
            storefront={storefront}
            products={products}
            onSyncStorefront={onSyncStorefront}
            onSyncProducts={onSyncProducts}
            onNotify={onNotify}
            onAuthExpired={onAuthExpired}
          />
        )}

        {activeTab === 'orders' && (
          <AdminOrders
            token={token}
            orders={orders}
            selectedOrderId={selectedOrderId}
            onSelectOrderId={setSelectedOrderId}
            onOrderUpdated={onOrderUpdated}
            onNotify={onNotify}
            onAuthExpired={onAuthExpired}
          />
        )}
      </main>
    </div>
  );
}
