import { ArrowLeft, Check, Minus, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { CartItem, Order, Product } from '../shared/types.ts';
import {
  FREE_SHIPPING_THRESHOLD,
  calculateCartSummary,
  formatCurrency,
  validateCheckoutInput,
} from '../shared/catalog.ts';
import { submitOrder } from '../lib/api.ts';
import { SafeImage } from './SafeImage.tsx';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  products: Product[];
  onClose: () => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onOrderComplete: (orderNumber: string) => void;
  onTrackOrder: (orderNumber: string, email: string) => void;
}

interface ConfirmationReceipt {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  subtotal: number;
  shippingFee: number;
  total: number;
  items: Order['items'];
}

type DrawerStep = 'bag' | 'checkout' | 'confirmed';

export function CartDrawer({
  open,
  items,
  products,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onOrderComplete,
  onTrackOrder,
}: CartDrawerProps) {
  const [step, setStep] = useState<DrawerStep>('bag');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ConfirmationReceipt | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) {
      // Reset back to bag step only if closed after confirmation
      if (step === 'confirmed') {
        setStep('bag');
        setReceipt(null);
      }
      setError(null);
    }
  }, [open, step]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const summary = calculateCartSummary(items, products);

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const validated = validateCheckoutInput({
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      city,
      country,
      postalCode,
      notes,
    });
    if (!validated.valid) {
      setError(validated.error);
      return;
    }

    setSubmitting(true);
    try {
      const response = await submitOrder({
        ...validated.data,
        items: summary.lines.map((line) => ({
          productId: line.product.id,
          quantity: line.quantity,
        })),
      });
      setReceipt({
        orderNumber: response.order.orderNumber,
        customerName: response.order.customerName,
        customerEmail: response.order.customerEmail,
        subtotal: response.order.subtotal,
        shippingFee: response.order.shippingFee,
        total: response.order.total,
        items: response.order.items,
      });
      setStep('confirmed');
      onOrderComplete(response.order.orderNumber);
      setCustomerName('');
      setCustomerEmail('');
      setCustomerPhone('');
      setShippingAddress('');
      setCity('');
      setCountry('');
      setPostalCode('');
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#181816]/45 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          step === 'bag'
            ? 'Shopping bag'
            : step === 'checkout'
              ? 'Checkout details'
              : 'Order confirmation'
        }
        className="w-full max-w-md bg-[#F8F8F6] h-full flex flex-col border-l border-[#E2E0D9]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-6 h-16 border-b border-[#E2E0D9] flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-3">
            {step === 'checkout' && (
              <button
                type="button"
                aria-label="Back to bag"
                onClick={() => {
                  setStep('bag');
                  setError(null);
                }}
                className="p-1.5 -ml-1.5 text-[#5C5A54] hover:text-[#181816] hover:bg-[#F0EEEA] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="font-serif text-2xl text-[#181816]">
              {step === 'bag' && `Bag (${summary.itemCount})`}
              {step === 'checkout' && 'Delivery Details'}
              {step === 'confirmed' && 'Order Received'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close bag"
            onClick={onClose}
            className="p-1.5 -mr-1.5 text-[#5C5A54] hover:text-[#181816] hover:bg-[#F0EEEA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {step === 'bag' && (
            <>
              {summary.lines.length === 0 ? (
                <div className="py-16 text-center">
                  <p className="font-serif text-2xl text-[#181816] mb-2">Your bag is empty</p>
                  <p className="text-sm text-[#5C5A54] mb-6">
                    Browse our wide-brim, waxed canvas, and packable safari hats to start your order.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-5 py-2.5 text-sm border border-[#181816] text-[#181816] hover:bg-[#181816] hover:text-[#F8F8F6] transition-colors cursor-pointer"
                  >
                    Browse Collection
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#E2E0D9]">
                  {summary.lines.map(({ product, quantity, lineTotal }) => (
                    <div key={product.id} className="py-5 first:pt-0 flex gap-4">
                      <div className="w-24 aspect-[4/3] bg-[#ECEAE4] shrink-0 overflow-hidden">
                        <SafeImage
                          src={product.imageUrl}
                          alt={product.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-medium text-[#181816] leading-snug">
                              {product.name}
                            </h3>
                            <p className="font-mono text-xs text-[#78756E] mt-0.5">{product.sku}</p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Remove ${product.name}`}
                            onClick={() => onRemoveItem(product.id)}
                            className="p-1 text-[#78756E] hover:text-[#8C3D2E] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between mt-3">
                          <div className="flex items-center border border-[#E2E0D9] bg-white">
                            <button
                              type="button"
                              aria-label={`Decrease quantity of ${product.name}`}
                              onClick={() => onUpdateQuantity(product.id, quantity - 1)}
                              className="p-1.5 text-[#181816] hover:bg-[#F0EEEA] cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-7 text-center font-mono text-xs tabular-nums">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase quantity of ${product.name}`}
                              disabled={quantity >= product.stock}
                              onClick={() => onUpdateQuantity(product.id, quantity + 1)}
                              className="p-1.5 text-[#181816] hover:bg-[#F0EEEA] disabled:opacity-40 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="font-mono text-sm text-[#181816] tabular-nums">
                            {formatCurrency(lineTotal)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
              {error && (
                <div role="alert" className="p-3 bg-[#F6ECE9] border border-[#DFC2BA] text-sm text-[#7A3022]">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="checkout-name" className="block text-xs text-[#5C5A54] mb-1.5">
                  Full name
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E0D9] text-[#181816] focus:border-[#2E3B32]"
                  placeholder="Elena Vance"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="checkout-email" className="block text-xs text-[#5C5A54] mb-1.5">
                    Email address
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E2E0D9] text-[#181816] focus:border-[#2E3B32]"
                    placeholder="name@company.com"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-phone" className="block text-xs text-[#5C5A54] mb-1.5">
                    Phone number
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E2E0D9] text-[#181816] focus:border-[#2E3B32]"
                    placeholder="+254 712 345 678"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="checkout-address" className="block text-xs text-[#5C5A54] mb-1.5">
                  Site / delivery address
                </label>
                <input
                  id="checkout-address"
                  type="text"
                  required
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E0D9] text-[#181816] focus:border-[#2E3B32]"
                  placeholder="14 Ngong Ridge Road, Karen"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="checkout-city" className="block text-xs text-[#5C5A54] mb-1.5">
                    City
                  </label>
                  <input
                    id="checkout-city"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E2E0D9] text-[#181816] focus:border-[#2E3B32]"
                    placeholder="Nairobi"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-postal" className="block text-xs text-[#5C5A54] mb-1.5">
                    Postal code
                  </label>
                  <input
                    id="checkout-postal"
                    type="text"
                    required
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#E2E0D9] text-[#181816] focus:border-[#2E3B32]"
                    placeholder="00100"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="checkout-country" className="block text-xs text-[#5C5A54] mb-1.5">
                  Country / region
                </label>
                <input
                  id="checkout-country"
                  type="text"
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E0D9] text-[#181816] focus:border-[#2E3B32]"
                  placeholder="Kenya"
                />
              </div>

              <div>
                <label htmlFor="checkout-notes" className="block text-xs text-[#5C5A54] mb-1.5">
                  Sizing or delivery notes (optional)
                </label>
                <textarea
                  id="checkout-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2E0D9] text-[#181816] focus:border-[#2E3B32] resize-none"
                  placeholder="Preferred hat size (S, M, L, XL), gift box, or drop-off note"
                />
              </div>

              <p className="text-xs text-[#78756E] pt-1">
                No card is charged online. Placing an order reserves stock and issues an order confirmation.
              </p>
            </form>
          )}

          {step === 'confirmed' && receipt && (
            <div className="space-y-6">
              <div className="border-b border-[#E2E0D9] pb-5">
                <div className="inline-flex items-center gap-2 text-sm text-[#2E3B32] mb-2">
                  <Check className="w-4 h-4" />
                  <span>Confirmed and reserved</span>
                </div>
                <p className="font-mono text-2xl text-[#181816] tabular-nums">
                  {receipt.orderNumber}
                </p>
                <p className="text-sm text-[#5C5A54] mt-2">
                  Thank you, {receipt.customerName}. Your order summary has been recorded under{' '}
                  <span className="text-[#181816]">{receipt.customerEmail}</span>.
                </p>
              </div>

              <div className="space-y-3">
                {receipt.items.map((item) => (
                  <div key={item.productId} className="flex items-center justify-between text-sm">
                    <span className="text-[#181816]">
                      {item.name} <span className="text-[#78756E] font-mono">×{item.quantity}</span>
                    </span>
                    <span className="font-mono text-[#181816] tabular-nums">
                      {formatCurrency(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-[#E2E0D9] space-y-2 text-sm">
                <div className="flex justify-between text-[#5C5A54]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatCurrency(receipt.subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#5C5A54]">
                  <span>Shipping</span>
                  <span className="font-mono tabular-nums">
                    {receipt.shippingFee === 0 ? 'Free' : formatCurrency(receipt.shippingFee)}
                  </span>
                </div>
                <div className="flex justify-between text-[#181816] font-medium pt-2 border-t border-[#E2E0D9]">
                  <span>Total</span>
                  <span className="font-mono tabular-nums">{formatCurrency(receipt.total)}</span>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onTrackOrder(receipt.orderNumber, receipt.customerEmail);
                  }}
                  className="w-full py-3 px-4 text-sm font-medium bg-[#2E3B32] text-[#F8F8F6] hover:bg-[#222C25] transition-colors cursor-pointer"
                >
                  Track Order Status
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 px-4 text-sm text-[#181816] border border-[#E2E0D9] hover:bg-white transition-colors cursor-pointer"
                >
                  Continue Browsing
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Drawer Footer for bag / checkout */}
        {step !== 'confirmed' && summary.lines.length > 0 && (
          <div className="px-6 py-5 border-t border-[#E2E0D9] bg-white shrink-0 space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#5C5A54]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatCurrency(summary.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#5C5A54]">
                <span>Shipping</span>
                <span className="font-mono tabular-nums">
                  {summary.shippingFee === 0 ? 'Free' : formatCurrency(summary.shippingFee)}
                </span>
              </div>
              {!summary.qualifiesForFreeShipping && (
                <p className="text-xs text-[#78756E]">
                  Add {formatCurrency(FREE_SHIPPING_THRESHOLD - summary.subtotal)} more for free shipping.
                </p>
              )}
              <div className="flex justify-between text-[#181816] font-medium pt-2 border-t border-[#E2E0D9]">
                <span>Estimated total</span>
                <span className="font-mono tabular-nums">{formatCurrency(summary.total)}</span>
              </div>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full py-3 text-sm font-medium bg-[#2E3B32] text-[#F8F8F6] hover:bg-[#222C25] transition-colors cursor-pointer"
              >
                Proceed to Order Details
              </button>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting}
                className="w-full py-3 text-sm font-medium bg-[#2E3B32] text-[#F8F8F6] hover:bg-[#222C25] disabled:bg-[#8E9690] transition-colors cursor-pointer"
              >
                {submitting ? 'Placing Order…' : `Place Order · ${formatCurrency(summary.total)}`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
