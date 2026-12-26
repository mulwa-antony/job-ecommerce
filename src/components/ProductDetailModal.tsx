import { Minus, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Category, Product } from '../shared/types.ts';
import { FREE_SHIPPING_THRESHOLD, formatCurrency } from '../shared/catalog.ts';
import { SafeImage } from './SafeImage.tsx';

interface ProductDetailModalProps {
  product: Product | null;
  categories: Category[];
  onClose: () => void;
  onAddToBag: (product: Product, quantity: number) => void;
}

export function ProductDetailModal({
  product,
  categories,
  onClose,
  onAddToBag,
}: ProductDetailModalProps) {
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setQuantity(1);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  const categoryName = categories.find((c) => c.id === product.categoryId)?.name ?? 'Uncategorized';
  const maxQty = Math.max(1, product.stock);
  const inStock = product.stock > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#181816]/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdp-title"
        className="w-full max-w-5xl max-h-[92vh] overflow-y-auto bg-[#F8F8F6] border border-[#E2E0D9] grid grid-cols-1 lg:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left: Architectural photo */}
        <div className="lg:col-span-7 bg-[#ECEAE4] relative min-h-[280px] lg:min-h-[540px]">
          <SafeImage
            src={product.imageUrl}
            alt={product.name}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Right: Contiguous purchase module */}
        <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between bg-white">
          <div>
            <div className="flex items-start justify-between gap-4 mb-5">
              <div className="text-xs text-[#5C5A54] flex items-center gap-2">
                <span>{categoryName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{product.sku}</span>
              </div>
              <button
                type="button"
                aria-label="Close product details"
                onClick={onClose}
                className="p-1.5 -mr-1.5 -mt-1.5 text-[#5C5A54] hover:text-[#181816] hover:bg-[#F0EEEA] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h2 id="pdp-title" className="font-serif text-3xl font-medium text-[#181816] leading-tight">
              {product.name}
            </h2>

            <div className="flex items-baseline justify-between gap-4 mt-3 pb-5 border-b border-[#E2E0D9]">
              <p className="font-mono text-2xl text-[#181816] tabular-nums">
                {formatCurrency(product.price)}
              </p>
              <span className={`text-xs ${inStock ? 'text-[#2E3B32]' : 'text-[#8C3D2E]'}`}>
                {inStock ? `${product.stock} in stock` : 'Out of stock'}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-[#5C5A54] mt-5 mb-6">
              {product.description}
            </p>

            {/* Product Details */}
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 py-5 border-y border-[#E2E0D9] text-sm">
              <div>
                <dt className="text-xs text-[#78756E] mb-0.5">Colorway</dt>
                <dd className="text-[#181816]">{product.colorway}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#78756E] mb-0.5">Sizes</dt>
                <dd className="font-mono text-xs text-[#181816]">{product.sizes}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-[#78756E] mb-0.5">Materials</dt>
                <dd className="text-[#181816]">{product.materials}</dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 pt-2">
            <div className="flex items-center gap-3">
              <div className="flex items-center border border-[#E2E0D9]">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={!inStock || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-3 text-[#181816] hover:bg-[#F0EEEA] disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center font-mono text-sm tabular-nums" aria-live="polite">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={!inStock || quantity >= maxQty}
                  onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                  className="p-3 text-[#181816] hover:bg-[#F0EEEA] disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={!inStock}
                onClick={() => {
                  onAddToBag(product, quantity);
                  onClose();
                }}
                className="flex-1 py-3 px-6 text-sm font-medium bg-[#2E3B32] text-[#F8F8F6] hover:bg-[#222C25] disabled:bg-[#D5D2CA] disabled:text-[#78756E] disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {inStock ? `Add to Bag · ${formatCurrency(product.price * quantity)}` : 'Currently Sold Out'}
              </button>
            </div>
            <p className="text-xs text-[#78756E] mt-3">
              Free shipping on orders over {formatCurrency(FREE_SHIPPING_THRESHOLD)}. Includes cotton dust bag.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
