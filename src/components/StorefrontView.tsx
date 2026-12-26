import { ChevronDown, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Category, Product } from '../shared/types.ts';
import {
  FREE_SHIPPING_THRESHOLD,
  filterProducts,
  formatCurrency,
  type ProductSortOption,
} from '../shared/catalog.ts';
import { CRAFT_IMAGE, HERO_IMAGE } from '../lib/presets.ts';
import { SafeImage } from './SafeImage.tsx';

interface StorefrontViewProps {
  categories: Category[];
  products: Product[];
  heroImageUrl: string;
  craftImageUrl: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onNavigateAdmin: () => void;
  onNavigateTrack: () => void;
}

export function StorefrontView({
  categories,
  products,
  heroImageUrl,
  craftImageUrl,
  loading,
  error,
  onRetry,
  onSelectProduct,
  onQuickAdd,
  onNavigateAdmin,
  onNavigateTrack,
}: StorefrontViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<ProductSortOption>('featured');

  // Reset active category if it was removed in real-time by an admin
  const activeCategorySlug = useMemo(() => {
    if (selectedCategory === 'all') return 'all';
    return categories.some((c) => c.slug === selectedCategory) ? selectedCategory : 'all';
  }, [categories, selectedCategory]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const visibleProducts = useMemo(
    () => filterProducts(products, categories, { categorySlug: activeCategorySlug, search, sort }),
    [products, categories, activeCategorySlug, search, sort],
  );

  const activeCategoryMeta = categories.find((c) => c.slug === activeCategorySlug);

  const scrollToCollection = () => {
    document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <main>
      {/* Section 1: Minimalist Editorial Hero */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-10 pb-16 lg:pt-14 lg:pb-20 border-b border-[#E2E0D9]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center py-4 lg:py-8">
            <div>
              <p className="text-xs tracking-wide text-[#5C5A54] mb-5">
                Field Headwear · Small-Batch Canvas &amp; Linen
              </p>
              <h1 className="font-serif text-[clamp(2.5rem,4.4vw,4rem)] leading-[1.06] font-normal tracking-tight text-[#181816] mb-6">
                Quiet shade built for open sun
              </h1>
              <p className="text-[15px] leading-relaxed text-[#5C5A54] max-w-md mb-8">
                Structured cotton canvas wide-brims, dry-waxed boonies, and packable bush hats sewn for long days on dusty tracks and coastal ridges.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={scrollToCollection}
                  className="px-6 py-3 text-sm font-medium bg-[#2E3B32] text-[#F8F8F6] hover:bg-[#222C25] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Shop Collection
                </button>
                <a
                  href="#craft"
                  className="px-2 py-3 text-sm text-[#181816] underline underline-offset-4 hover:text-[#2E3B32] transition-colors whitespace-nowrap"
                >
                  Materials &amp; Care
                </a>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="aspect-[16/10] lg:aspect-auto lg:h-full w-full overflow-hidden bg-[#ECEAE4]">
              <SafeImage
                src={heroImageUrl || HERO_IMAGE}
                alt="Structured pale oatmeal canvas safari hat with dark leather strap on travertine stone"
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Collection Grid with Live Real-Time Categories */}
      <section id="collection" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <h2 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[#181816]">
              The Collection
            </h2>
            <p className="text-sm text-[#5C5A54] mt-2 max-w-2xl">
              {activeCategoryMeta?.description || (
                <>
                  Breathable, packable safari hats crafted for long wear. Free shipping on orders over{' '}
                  <span className="whitespace-nowrap">{formatCurrency(FREE_SHIPPING_THRESHOLD)}.</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#78756E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="store-search" className="sr-only">
                Search safari hats
              </label>
              <input
                id="store-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search hats or fabrics"
                className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm bg-white border border-[#E2E0D9] text-[#181816] placeholder:text-[#78756E] focus:border-[#2E3B32]"
              />
            </div>

            <div className="relative">
              <label htmlFor="store-sort" className="sr-only">
                Sort products
              </label>
              <select
                id="store-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as ProductSortOption)}
                className="appearance-none w-full sm:w-auto pl-3.5 pr-9 py-2 text-sm bg-white border border-[#E2E0D9] text-[#181816] focus:border-[#2E3B32] cursor-pointer"
              >
                <option value="featured">Featured order</option>
                <option value="price_asc">Price: Low to high</option>
                <option value="price_desc">Price: High to low</option>
                <option value="newest">Newest additions</option>
              </select>
              <ChevronDown
                className="w-4 h-4 text-[#78756E] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        {/* Interactive real-time category filter tabs */}
        <div
          role="tablist"
          aria-label="Filter hats by category"
          className="flex items-center gap-2 overflow-x-auto pb-3 mb-10 border-b border-[#E2E0D9]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCategorySlug === 'all'}
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-2 text-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 -mb-[13px] ${
              activeCategorySlug === 'all'
                ? 'border-[#2E3B32] text-[#181816] font-medium'
                : 'border-transparent text-[#5C5A54] hover:text-[#181816]'
            }`}
          >
            All Hats <span className="font-mono text-xs text-[#78756E] ml-1 tabular-nums">{products.length}</span>
          </button>

          {categories.map((category) => {
            const count = products.filter((p) => p.categoryId === category.id).length;
            const isSelected = activeCategorySlug === category.slug;
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedCategory(category.slug)}
                className={`px-3.5 py-2 text-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 -mb-[13px] ${
                  isSelected
                    ? 'border-[#2E3B32] text-[#181816] font-medium'
                    : 'border-transparent text-[#5C5A54] hover:text-[#181816]'
                }`}
              >
                {category.name} <span className="font-mono text-xs text-[#78756E] ml-1 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>

        {loading && products.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="animate-pulse">
                <div className="aspect-[4/3] bg-[#ECEAE4] mb-4" />
                <div className="h-3 w-24 bg-[#ECEAE4] mb-2" />
                <div className="h-5 w-48 bg-[#ECEAE4] mb-2" />
                <div className="h-4 w-28 bg-[#ECEAE4]" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="py-16 border border-[#E2E0D9] bg-white text-center px-6">
            <p className="text-sm text-[#181816] mb-4">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="px-5 py-2 text-sm bg-[#2E3B32] text-[#F8F8F6] hover:bg-[#222C25] transition-colors cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : visibleProducts.length === 0 ? (
          <div className="py-20 border border-[#E2E0D9] bg-white text-center px-6">
            <p className="font-serif text-2xl text-[#181816] mb-2">No hats match your filter</p>
            <p className="text-sm text-[#5C5A54] mb-6">
              Try clearing your search or selecting another category.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSearch('');
              }}
              className="px-5 py-2 text-sm border border-[#181816] text-[#181816] hover:bg-[#181816] hover:text-[#F8F8F6] transition-colors cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div
            data-testid="product-grid"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12"
          >
            {visibleProducts.map((product) => {
              const categoryName = categoryMap.get(product.categoryId)?.name ?? 'Uncategorized';
              const inStock = product.stock > 0;
              return (
                <article
                  key={product.id}
                  className="group flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="text-left block w-full overflow-hidden bg-[#ECEAE4] aspect-[4/3] mb-4 cursor-pointer focus-visible:outline-offset-4"
                  >
                    <SafeImage
                      src={product.imageUrl}
                      alt={product.name}
                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  </button>

                  <div className="flex items-center gap-2 text-xs text-[#5C5A54] mb-1.5">
                    <span>{categoryName}</span>
                    <span aria-hidden="true">·</span>
                    <span className={inStock ? 'text-[#2E3B32]' : 'text-[#8C3D2E]'}>
                      {inStock ? `${product.stock} in stock` : 'Sold out'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="text-left cursor-pointer group-hover:underline underline-offset-4 decoration-[#A8A49B]"
                  >
                    <h3 className="font-serif text-2xl font-medium text-[#181816] leading-snug">
                      {product.name}
                    </h3>
                  </button>

                  <p className="text-sm text-[#5C5A54] leading-relaxed mt-1.5 mb-5 line-clamp-2 flex-1">
                    {product.shortDescription}
                  </p>

                  <div className="flex items-center justify-between pt-4 border-t border-[#E2E0D9] mt-auto">
                    <span className="font-mono text-[15px] text-[#181816] tabular-nums">
                      {formatCurrency(product.price)}
                    </span>
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="text-sm text-[#5C5A54] hover:text-[#181816] transition-colors cursor-pointer"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        disabled={!inStock}
                        onClick={() => onQuickAdd(product)}
                        aria-label={`Add ${product.name} to bag`}
                        className="px-4 py-2 text-xs font-medium bg-[#181816] text-[#F8F8F6] hover:bg-[#2E3B32] disabled:bg-[#D5D2CA] disabled:text-[#78756E] disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {inStock ? 'Add to Bag' : 'Sold Out'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Craft & Material Honesty */}
      <section id="craft" className="border-t border-[#E2E0D9] bg-[#F0EEEA]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-stretch">
            <div className="lg:col-span-6">
              <div className="aspect-[4/3] lg:h-full w-full overflow-hidden bg-[#E2E0D9]">
                <SafeImage
                  src={craftImageUrl || CRAFT_IMAGE}
                  alt="Multi-row brim stitching on waxed cotton canvas with bronze eyelets and saddle leather binding"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs tracking-wide text-[#5C5A54] mb-4">
                Materials &amp; Longevity
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[#181816] mb-6">
                Waxed cotton, saddle leather, and hardware made to weather
              </h2>
              <p className="text-[15px] leading-relaxed text-[#5C5A54] mb-10 max-w-lg">
                Each hat is cut, stitched, and steam-blocked in small runs so brims hold their shape after packing, rain, and years of open sun.
              </p>

              <div className="divide-y divide-[#D7D4CC] border-y border-[#D7D4CC]">
                <div className="py-5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <span className="text-sm font-medium text-[#181816]">01. Natural Cloth</span>
                  <span className="sm:col-span-2 text-sm text-[#5C5A54]">
                    Unbleached cotton canvas, dry-waxed twill, and breathable linen built for daily wear.
                  </span>
                </div>
                <div className="py-5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <span className="text-sm font-medium text-[#181816]">02. Hardware &amp; Trim</span>
                  <span className="sm:col-span-2 text-sm text-[#5C5A54]">
                    Solid blackened brass ventilation eyelets paired with vegetable-tanned bridle leather straps.
                  </span>
                </div>
                <div className="py-5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <span className="text-sm font-medium text-[#181816]">03. Dispatch &amp; Fit</span>
                  <span className="sm:col-span-2 text-sm text-[#5C5A54]">
                    Ships in crush-proof travel boxes with complimentary delivery on orders over {formatCurrency(FREE_SHIPPING_THRESHOLD)}.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Quiet Minimal Footer */}
      <footer className="border-t border-[#E2E0D9] bg-[#F8F8F6]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="font-serif text-xl text-[#181816]">The Mara Tailor</p>
            <p className="text-xs text-[#5C5A54] mt-1">
              Minimalist safari hats · Nairobi workshop
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-[#5C5A54]">
            <button
              type="button"
              onClick={scrollToCollection}
              className="hover:text-[#181816] transition-colors cursor-pointer"
            >
              Collection
            </button>
            <button
              type="button"
              onClick={onNavigateTrack}
              className="hover:text-[#181816] transition-colors cursor-pointer"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={onNavigateAdmin}
              className="hover:text-[#181816] transition-colors cursor-pointer"
            >
              Admin Panel
            </button>
            <span className="text-xs text-[#78756E]">© 2026 The Mara Tailor</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
