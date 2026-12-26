import { ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Order, OrderStatus, Product } from '../../shared/types.ts';
import {
  ALLOWED_ORDER_TRANSITIONS,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_LIST,
  formatCurrency,
  formatShortDate,
} from '../../shared/catalog.ts';
import { updateAdminOrder } from '../../lib/api.ts';

interface AdminOrdersProps {
  token: string;
  orders: Order[];
  selectedOrderId: string | null;
  onSelectOrderId: (id: string | null) => void;
  onOrderUpdated: (order: Order, products: Product[], stockRestored: boolean) => void;
  onNotify: (message: string, tone?: 'default' | 'error') => void;
  onAuthExpired: () => void;
}

export function AdminOrders({
  token,
  orders,
  selectedOrderId,
  onSelectOrderId,
  onOrderUpdated,
  onNotify,
  onAuthExpired,
}: AdminOrdersProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [search, setSearch] = useState('');

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId],
  );

  const [draftStatus, setDraftStatus] = useState<OrderStatus>('pending');
  const [draftTracking, setDraftTracking] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedOrder) {
      setDraftStatus(selectedOrder.status);
      setDraftTracking(selectedOrder.trackingNumber);
      setDraftNotes(selectedOrder.adminNotes);
      setDrawerError(null);
    }
  }, [selectedOrder]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (!q) return true;
      return `${order.orderNumber} ${order.customerName} ${order.customerEmail} ${order.city} ${order.country}`
        .toLowerCase()
        .includes(q);
    });
  }, [orders, statusFilter, search]);

  const allowedNextStatuses = selectedOrder
    ? [selectedOrder.status, ...ALLOWED_ORDER_TRANSITIONS[selectedOrder.status]]
    : [];

  const handleSaveOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setDrawerError(null);
    setSaving(true);
    try {
      const res = await updateAdminOrder(token, selectedOrder.id, {
        status: draftStatus,
        trackingNumber: draftTracking,
        adminNotes: draftNotes,
      });
      onOrderUpdated(res.order, res.products, res.stockRestored);
      onNotify(
        res.stockRestored
          ? `Order ${res.order.orderNumber} cancelled and stock restored.`
          : `Order ${res.order.orderNumber} updated to ${ORDER_STATUS_LABELS[res.order.status]}.`,
      );
    } catch (err) {
      if ((err as { status?: number })?.status === 401) {
        onAuthExpired();
        return;
      }
      setDrawerError(err instanceof Error ? err.message : 'Unable to update order.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Status filter tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Filter orders by status"
          className="flex items-center gap-1 overflow-x-auto pb-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={statusFilter === 'all'}
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 text-xs whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
              statusFilter === 'all'
                ? 'bg-[#2E3B32] text-[#F8F8F6] border-[#2E3B32]'
                : 'bg-white text-[#5C5A54] border-[#E2E0D9] hover:text-[#181816]'
            }`}
          >
            All <span className="font-mono ml-1 tabular-nums">{orders.length}</span>
          </button>
          {ORDER_STATUS_LIST.map((status) => {
            const count = orders.filter((o) => o.status === status).length;
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                  active
                    ? 'bg-[#2E3B32] text-[#F8F8F6] border-[#2E3B32]'
                    : 'bg-white text-[#5C5A54] border-[#E2E0D9] hover:text-[#181816]'
                }`}
              >
                {ORDER_STATUS_LABELS[status]} <span className="font-mono ml-1 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search
            className="w-4 h-4 text-[#78756E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="orders-search" className="sr-only">
            Search orders
          </label>
          <input
            id="orders-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order # or customer"
            className="w-full lg:w-64 pl-9 pr-3 py-2 text-sm bg-white border border-[#E2E0D9]"
          />
        </div>
      </div>

      {/* Orders table */}
      <section className="bg-white border border-[#E2E0D9]">
        {filteredOrders.length === 0 ? (
          <p className="p-12 text-sm text-[#5C5A54] text-center">
            No orders match your current filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E2E0D9] text-left text-xs text-[#78756E]">
                  <th className="py-3 px-6 font-normal">Order</th>
                  <th className="py-3 px-4 font-normal">Customer</th>
                  <th className="py-3 px-4 font-normal">Destination</th>
                  <th className="py-3 px-4 font-normal">Items</th>
                  <th className="py-3 px-4 font-normal">Status</th>
                  <th className="py-3 px-4 font-normal">Date</th>
                  <th className="py-3 px-6 font-normal text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E0D9]">
                {filteredOrders.map((order) => {
                  const unitCount = order.items.reduce((sum, i) => sum + i.quantity, 0);
                  return (
                    <tr
                      key={order.id}
                      onClick={() => onSelectOrderId(order.id)}
                      className={`hover:bg-[#F8F8F6] cursor-pointer transition-colors ${
                        selectedOrderId === order.id ? 'bg-[#F0EEEA]' : ''
                      }`}
                    >
                      <td className="py-3.5 px-6 font-mono text-xs text-[#181816] whitespace-nowrap">
                        {order.orderNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#181816]">{order.customerName}</p>
                        <p className="text-xs text-[#78756E]">{order.customerEmail}</p>
                      </td>
                      <td className="py-3.5 px-4 text-[#5C5A54] whitespace-nowrap">
                        {order.city}, {order.country}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#5C5A54] tabular-nums whitespace-nowrap">
                        {unitCount} {unitCount === 1 ? 'unit' : 'units'}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-xs font-medium whitespace-nowrap ${
                          order.status === 'cancelled'
                            ? 'text-[#8C3D2E]'
                            : order.status === 'delivered' || order.status === 'shipped'
                              ? 'text-[#2E3B32]'
                              : order.status === 'pending'
                                ? 'text-[#8A5A1A]'
                                : 'text-[#181816]'
                        }`}
                      >
                        {ORDER_STATUS_LABELS[order.status]}
                      </td>
                      <td className="py-3.5 px-4 text-[#5C5A54] tabular-nums whitespace-nowrap">
                        {formatShortDate(order.createdAt)}
                      </td>
                      <td className="py-3.5 px-6 text-right font-mono text-[#181816] tabular-nums whitespace-nowrap">
                        {formatCurrency(order.total)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Order Processing Slide-Over Drawer */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#181816]/45 backdrop-blur-[1px]"
          onClick={() => onSelectOrderId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Order ${selectedOrder.orderNumber}`}
            className="w-full max-w-lg bg-[#F8F8F6] h-full flex flex-col border-l border-[#E2E0D9]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 h-16 border-b border-[#E2E0D9] flex items-center justify-between bg-white shrink-0">
              <div>
                <p className="text-xs text-[#78756E]">Process Order</p>
                <h2 className="font-mono text-lg text-[#181816] tabular-nums">
                  {selectedOrder.orderNumber}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close order drawer"
                onClick={() => onSelectOrderId(null)}
                className="p-1.5 text-[#5C5A54] hover:text-[#181816] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Customer info */}
              <section className="bg-white border border-[#E2E0D9] p-5 space-y-2 text-sm">
                <p className="text-xs text-[#78756E]">Customer &amp; Site</p>
                <p className="font-medium text-[#181816]">{selectedOrder.customerName}</p>
                <p className="text-[#5C5A54]">
                  {selectedOrder.customerEmail} · {selectedOrder.customerPhone}
                </p>
                <p className="text-[#5C5A54]">
                  {selectedOrder.shippingAddress}, {selectedOrder.city} {selectedOrder.postalCode},{' '}
                  {selectedOrder.country}
                </p>
                {selectedOrder.notes && (
                  <p className="pt-2 border-t border-[#E2E0D9] text-xs text-[#5C5A54]">
                    Customer note: {selectedOrder.notes}
                  </p>
                )}
              </section>

              {/* Items */}
              <section className="bg-white border border-[#E2E0D9] p-5 space-y-3 text-sm">
                <p className="text-xs text-[#78756E]">Line Items</p>
                <div className="divide-y divide-[#E2E0D9]">
                  {selectedOrder.items.map((item) => (
                    <div key={item.productId} className="py-2.5 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-[#181816] font-medium">{item.name}</p>
                        <p className="font-mono text-xs text-[#78756E]">
                          {item.sku} · {formatCurrency(item.unitPrice)} × {item.quantity}
                        </p>
                      </div>
                      <span className="font-mono text-[#181816] tabular-nums">
                        {formatCurrency(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="pt-3 border-t border-[#E2E0D9] space-y-1 text-sm">
                  <div className="flex justify-between text-[#5C5A54]">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">{formatCurrency(selectedOrder.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#5C5A54]">
                    <span>Shipping</span>
                    <span className="font-mono tabular-nums">
                      {selectedOrder.shippingFee === 0
                        ? 'Free'
                        : formatCurrency(selectedOrder.shippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#181816] font-medium pt-1.5 border-t border-[#E2E0D9]">
                    <span>Total</span>
                    <span className="font-mono tabular-nums">{formatCurrency(selectedOrder.total)}</span>
                  </div>
                </div>
              </section>

              {/* Processing form */}
              <form id="order-update-form" onSubmit={handleSaveOrder} className="bg-white border border-[#E2E0D9] p-5 space-y-4">
                <p className="text-xs text-[#78756E]">Fulfillment Update</p>

                {drawerError && (
                  <div role="alert" className="p-3 bg-[#F6ECE9] border border-[#DFC2BA] text-sm text-[#7A3022]">
                    {drawerError}
                  </div>
                )}

                <div>
                  <label htmlFor="order-status-select" className="block text-xs text-[#5C5A54] mb-1.5">
                    Order status
                  </label>
                  <div className="relative">
                    <select
                      id="order-status-select"
                      value={draftStatus}
                      disabled={selectedOrder.status === 'delivered' || selectedOrder.status === 'cancelled'}
                      onChange={(e) => setDraftStatus(e.target.value as OrderStatus)}
                      className="appearance-none w-full pl-3.5 pr-9 py-2 text-sm bg-[#F8F8F6] border border-[#E2E0D9] disabled:opacity-60 cursor-pointer"
                    >
                      {allowedNextStatuses.map((status) => (
                        <option key={status} value={status}>
                          {ORDER_STATUS_LABELS[status]}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-[#78756E] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                  </div>
                  {draftStatus === 'cancelled' && selectedOrder.status !== 'cancelled' && (
                    <p className="text-xs text-[#8C3D2E] mt-1.5">
                      Cancelling this order automatically restores reserved units back to inventory.
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="order-tracking-input" className="block text-xs text-[#5C5A54] mb-1.5">
                    Courier tracking number
                  </label>
                  <input
                    id="order-tracking-input"
                    type="text"
                    value={draftTracking}
                    onChange={(e) => setDraftTracking(e.target.value)}
                    placeholder="e.g. VLD-EXP-90124"
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F8F8F6] border border-[#E2E0D9]"
                  />
                </div>

                <div>
                  <label htmlFor="order-notes-input" className="block text-xs text-[#5C5A54] mb-1.5">
                    Internal fulfillment notes
                  </label>
                  <textarea
                    id="order-notes-input"
                    rows={3}
                    value={draftNotes}
                    onChange={(e) => setDraftNotes(e.target.value)}
                    placeholder="Deposit status, workshop milestones, carrier instructions"
                    className="w-full px-3 py-2 text-sm bg-[#F8F8F6] border border-[#E2E0D9] resize-none"
                  />
                </div>
              </form>
            </div>

            <div className="px-6 py-4 border-t border-[#E2E0D9] bg-white shrink-0 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => onSelectOrderId(null)}
                className="px-4 py-2 text-sm border border-[#E2E0D9] text-[#181816] hover:bg-[#F8F8F6] cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                form="order-update-form"
                disabled={saving}
                className="px-5 py-2 text-sm font-medium bg-[#2E3B32] text-[#F8F8F6] hover:bg-[#222C25] disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving…' : 'Save Update'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
