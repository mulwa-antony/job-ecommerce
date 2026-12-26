import type { Category, Order, Product } from '../../shared/types.ts';
import {
  LOW_STOCK_THRESHOLD,
  ORDER_STATUS_LABELS,
  formatCurrency,
  formatShortDate,
} from '../../shared/catalog.ts';

interface AdminOverviewProps {
  categories: Category[];
  products: Product[];
  orders: Order[];
  onNavigateTab: (tab: 'inventory' | 'categories' | 'orders') => void;
  onSelectOrder: (order: Order) => void;
}

export function AdminOverview({
  categories,
  products,
  orders,
  onNavigateTab,
  onSelectOrder,
}: AdminOverviewProps) {
  const activeOrders = orders.filter((o) => o.status !== 'cancelled');
  const openOrders = orders.filter((o) => o.status === 'pending' || o.status === 'confirmed' || o.status === 'in_production');
  const totalRevenue = activeOrders.reduce((sum, o) => sum + o.total, 0);
  const lowStockProducts = products.filter((p) => p.stock <= LOW_STOCK_THRESHOLD);
  const totalUnitsInStock = products.reduce((sum, p) => sum + p.stock, 0);
  const recentOrders = orders.slice(0, 6);

  return (
    <div className="space-y-8">
      {/* Flat single-level hairline KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E2E0D9] bg-white divide-y lg:divide-y-0 lg:divide-x divide-[#E2E0D9]">
        <div className="p-6">
          <p className="text-xs text-[#5C5A54] mb-2">Order Volume</p>
          <p className="font-mono text-2xl text-[#181816] tabular-nums">{formatCurrency(totalRevenue)}</p>
          <p className="text-xs text-[#78756E] mt-1 tabular-nums">{activeOrders.length} active orders</p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#5C5A54] mb-2">Open Fulfillment</p>
          <p className="font-mono text-2xl text-[#181816] tabular-nums">{openOrders.length}</p>
          <p className="text-xs text-[#78756E] mt-1">Pending, confirmed, or packing</p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#5C5A54] mb-2">Catalog Units</p>
          <p className="font-mono text-2xl text-[#181816] tabular-nums">{totalUnitsInStock}</p>
          <p className="text-xs text-[#78756E] mt-1 tabular-nums">
            {products.length} styles · {categories.length} categories
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#5C5A54] mb-2">Low Stock Alerts</p>
          <p
            className={`font-mono text-2xl tabular-nums ${
              lowStockProducts.length > 0 ? 'text-[#8C3D2E]' : 'text-[#181816]'
            }`}
          >
            {lowStockProducts.length}
          </p>
          <p className="text-xs text-[#78756E] mt-1">At or below {LOW_STOCK_THRESHOLD} units</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
        {/* Recent Orders */}
        <section className="xl:col-span-8 bg-white border border-[#E2E0D9]">
          <div className="px-6 py-4 border-b border-[#E2E0D9] flex items-center justify-between">
            <h2 className="text-sm font-medium text-[#181816]">Recent Orders</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="text-xs text-[#5C5A54] hover:text-[#181816] underline underline-offset-4 cursor-pointer"
            >
              Manage all orders
            </button>
          </div>

          {recentOrders.length === 0 ? (
            <p className="p-8 text-sm text-[#5C5A54] text-center">No customer orders placed yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E2E0D9] text-left text-xs text-[#78756E]">
                    <th className="py-3 px-6 font-normal">Order</th>
                    <th className="py-3 px-4 font-normal">Customer</th>
                    <th className="py-3 px-4 font-normal">Date</th>
                    <th className="py-3 px-4 font-normal">Status</th>
                    <th className="py-3 px-6 font-normal text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E0D9]">
                  {recentOrders.map((order) => (
                    <tr
                      key={order.id}
                      onClick={() => onSelectOrder(order)}
                      className="hover:bg-[#F8F8F6] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-6 font-mono text-xs text-[#181816] whitespace-nowrap">
                        {order.orderNumber}
                      </td>
                      <td className="py-3 px-4 text-[#181816]">{order.customerName}</td>
                      <td className="py-3 px-4 text-[#5C5A54] tabular-nums whitespace-nowrap">
                        {formatShortDate(order.createdAt)}
                      </td>
                      <td
                        className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${
                          order.status === 'cancelled'
                            ? 'text-[#8C3D2E]'
                            : order.status === 'delivered' || order.status === 'shipped'
                              ? 'text-[#2E3B32]'
                              : 'text-[#5C5A54]'
                        }`}
                      >
                        {ORDER_STATUS_LABELS[order.status]}
                      </td>
                      <td className="py-3 px-6 font-mono text-right text-[#181816] tabular-nums whitespace-nowrap">
                        {formatCurrency(order.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Low Stock & Category Shortcuts */}
        <section className="xl:col-span-4 bg-white border border-[#E2E0D9] flex flex-col">
          <div className="px-6 py-4 border-b border-[#E2E0D9] flex items-center justify-between">
            <h2 className="text-sm font-medium text-[#181816]">Restock Attention</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('inventory')}
              className="text-xs text-[#5C5A54] hover:text-[#181816] underline underline-offset-4 cursor-pointer"
            >
              Open inventory
            </button>
          </div>
          <div className="divide-y divide-[#E2E0D9] flex-1">
            {lowStockProducts.length === 0 ? (
              <p className="p-8 text-sm text-[#5C5A54] text-center">
                All hat styles are sufficiently stocked.
              </p>
            ) : (
              lowStockProducts.map((product) => (
                <div key={product.id} className="px-6 py-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm text-[#181816] truncate">{product.name}</p>
                    <p className="font-mono text-xs text-[#78756E]">{product.sku}</p>
                  </div>
                  <span
                    className={`font-mono text-xs whitespace-nowrap tabular-nums ${
                      product.stock === 0 ? 'text-[#8C3D2E] font-medium' : 'text-[#8A5A1A]'
                    }`}
                  >
                    {product.stock === 0 ? 'Out of stock' : `${product.stock} left`}
                  </span>
                </div>
              ))
            )}
          </div>
          <div className="px-6 py-4 border-t border-[#E2E0D9] bg-[#F8F8F6] flex items-center justify-between">
            <span className="text-xs text-[#5C5A54]">Live storefront categories</span>
            <button
              type="button"
              onClick={() => onNavigateTab('categories')}
              className="text-xs font-medium text-[#2E3B32] hover:underline underline-offset-4 cursor-pointer"
            >
              Edit categories ({categories.length})
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
