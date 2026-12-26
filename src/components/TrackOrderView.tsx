import { useEffect, useState, type FormEvent } from 'react';
import type { OrderStatus, PublicOrderTracking } from '../shared/types.ts';
import { ORDER_STATUS_LABELS, formatCurrency, formatShortDate } from '../shared/catalog.ts';
import { trackOrder } from '../lib/api.ts';

interface TrackOrderViewProps {
  initialOrderNumber?: string;
  initialEmail?: string;
  onBackToStore: () => void;
}

const PROGRESS_STEPS: OrderStatus[] = [
  'pending',
  'confirmed',
  'in_production',
  'shipped',
  'delivered',
];

export function TrackOrderView({
  initialOrderNumber = '',
  initialEmail = '',
  onBackToStore,
}: TrackOrderViewProps) {
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber);
  const [email, setEmail] = useState(initialEmail);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PublicOrderTracking | null>(null);

  const runLookup = async (num: string, mail: string) => {
    setError(null);
    setLoading(true);
    try {
      const response = await trackOrder(num.trim(), mail.trim());
      setResult(response.order);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'Unable to locate order.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrderNumber && initialEmail) {
      setOrderNumber(initialOrderNumber);
      setEmail(initialEmail);
      void runLookup(initialOrderNumber, initialEmail);
    }
  }, [initialOrderNumber, initialEmail]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runLookup(orderNumber, email);
  };

  const activeStepIndex = result ? PROGRESS_STEPS.indexOf(result.status) : -1;

  return (
    <main className="max-w-3xl mx-auto px-5 sm:px-8 py-16">
      <div className="mb-10">
        <button
          type="button"
          onClick={onBackToStore}
          className="text-sm text-[#5C5A54] hover:text-[#181816] mb-6 inline-block cursor-pointer"
        >
          ← Back to collection
        </button>
        <h1 className="font-serif text-4xl font-normal tracking-tight text-[#181816]">
          Track Your Order
        </h1>
        <p className="text-sm text-[#5C5A54] mt-2">
          Enter your order reference and email address to view current packing and shipping status.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-[#E2E0D9] p-6 sm:p-8 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="track-number" className="block text-xs text-[#5C5A54] mb-1.5">
              Order reference
            </label>
            <input
              id="track-number"
              type="text"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="VH-1041"
              className="w-full px-3 py-2.5 text-sm font-mono bg-[#F8F8F6] border border-[#E2E0D9] text-[#181816] focus:border-[#2E3B32]"
            />
          </div>
          <div>
            <label htmlFor="track-email" className="block text-xs text-[#5C5A54] mb-1.5">
              Email address
            </label>
            <input
              id="track-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full px-3 py-2.5 text-sm bg-[#F8F8F6] border border-[#E2E0D9] text-[#181816] focus:border-[#2E3B32]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <p className="text-xs text-[#78756E]">
            Example seeded order: <span className="font-mono text-[#5C5A54]">VH-1042</span> ·{' '}
            <span className="text-[#5C5A54]">h.lindholm@nordicfield.example</span>
          </p>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 text-sm font-medium bg-[#2E3B32] text-[#F8F8F6] hover:bg-[#222C25] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loading ? 'Searching…' : 'Check Status'}
          </button>
        </div>

        {error && (
          <div role="alert" className="p-3 bg-[#F6ECE9] border border-[#DFC2BA] text-sm text-[#7A3022]">
            {error}
          </div>
        )}
      </form>

      {result && (
        <section className="mt-8 bg-white border border-[#E2E0D9] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[#E2E0D9] pb-5">
            <div>
              <p className="text-xs text-[#78756E] mb-1">Order Reference</p>
              <h2 className="font-mono text-2xl text-[#181816] tabular-nums">{result.orderNumber}</h2>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-[#78756E] mb-1">Current Status</p>
              <p
                className={`text-sm font-medium ${
                  result.status === 'cancelled' ? 'text-[#8C3D2E]' : 'text-[#2E3B32]'
                }`}
              >
                {ORDER_STATUS_LABELS[result.status]}
              </p>
            </div>
          </div>

          {result.status !== 'cancelled' && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 py-2">
              {PROGRESS_STEPS.map((stepStatus, idx) => {
                const completed = idx <= activeStepIndex;
                return (
                  <div key={stepStatus} className="space-y-2">
                    <div
                      className={`h-1 w-full ${completed ? 'bg-[#2E3B32]' : 'bg-[#E2E0D9]'}`}
                    />
                    <p
                      className={`text-xs ${
                        completed ? 'text-[#181816] font-medium' : 'text-[#78756E]'
                      }`}
                    >
                      {ORDER_STATUS_LABELS[stepStatus]}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-4 border-y border-[#E2E0D9] text-sm">
            <div>
              <p className="text-xs text-[#78756E] mb-0.5">Destination</p>
              <p className="text-[#181816]">
                {result.city}, {result.country}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#78756E] mb-0.5">Tracking Number</p>
              <p className="font-mono text-[#181816]">
                {result.trackingNumber || 'Pending dispatch'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#78756E] mb-0.5">Last Updated</p>
              <p className="text-[#181816] tabular-nums">{formatShortDate(result.updatedAt)}</p>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            {result.items.map((item) => (
              <div key={item.sku} className="flex justify-between">
                <span className="text-[#181816]">
                  {item.name} <span className="text-[#78756E] font-mono">×{item.quantity}</span>
                </span>
                <span className="font-mono text-[#181816] tabular-nums">
                  {formatCurrency(item.lineTotal)}
                </span>
              </div>
            ))}
            <div className="flex justify-between pt-3 border-t border-[#E2E0D9] font-medium text-[#181816]">
              <span>Total</span>
              <span className="font-mono tabular-nums">{formatCurrency(result.total)}</span>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
