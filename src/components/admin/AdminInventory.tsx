import { ChevronDown, Minus, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import type { Category, Product } from '../../shared/types.ts';
import { LOW_STOCK_THRESHOLD, formatCurrency, validateProductInput } from '../../shared/catalog.ts';
import { createProductApi, deleteProductApi, updateProductApi } from '../../lib/api.ts';
import { uploadProductImageFile } from '../../lib/imageUpload.ts';
import { PRESET_HAT_IMAGES } from '../../lib/presets.ts';
import { SafeImage } from '../SafeImage.tsx';

interface AdminInventoryProps {
  token: string;
  categories: Category[];
  products: Product[];
  onSyncProducts: (products: Product[]) => void;
  onNotify: (message: string, tone?: 'default' | 'error') => void;
  onAuthExpired: () => void;
}

interface ProductFormState {
  sku: string;
  name: string;
  categoryId: string;
  price: string;
  stock: string;
  shortDescription: string;
  description: string;
  brimCm: string;
  weightGrams: string;
  upfRating: string;
  sizes: string;
  materials: string;
  colorway: string;
  imageUrl: string;
  featured: boolean;
}

function emptyForm(defaultCategoryId: string): ProductFormState {
  return {
    sku: '',
    name: '',
    categoryId: defaultCategoryId,
    price: '9500',
    stock: '15',
    shortDescription: '',
    description: '',
    brimCm: '8.0',
    weightGrams: '165',
    upfRating: 'UPF 50+',
    sizes: 'S / M / L / XL',
    materials: '12oz cotton canvas, brass eyelets, saddle leather band',
    colorway: 'Sand',
    imageUrl: PRESET_HAT_IMAGES[0].url,
    featured: false,
  };
}

function productToForm(product: Product): ProductFormState {
  return {
    sku: product.sku,
    name: product.name,
    categoryId: product.categoryId,
    price: String(product.price),
    stock: String(product.stock),
    shortDescription: product.shortDescription,
    description: product.description,
    brimCm: String(product.brimCm),
    weightGrams: String(product.weightGrams),
    upfRating: product.upfRating,
    sizes: product.sizes,
    materials: product.materials,
    colorway: product.colorway,
    imageUrl: product.imageUrl,
    featured: product.featured,
  };
}

export function AdminInventory({
  token,
  categories,
  products,
  onSyncProducts,
  onNotify,
  onAuthExpired,
}: AdminInventoryProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(() => emptyForm(categories[0]?.id ?? ''));
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const imageFileInputRef = useRef<HTMLInputElement | null>(null);
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter === 'uncategorized' && p.categoryId !== '') return false;
      if (categoryFilter !== 'all' && categoryFilter !== 'uncategorized' && p.categoryId !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return `${p.name} ${p.sku} ${p.materials} ${p.colorway}`.toLowerCase().includes(q);
    });
  }, [products, search, categoryFilter]);

  const handleAuthOrError = (err: unknown, fallback: string) => {
    if ((err as { status?: number })?.status === 401) {
      onAuthExpired();
      return;
    }
    const msg = err instanceof Error ? err.message : fallback;
    onNotify(msg, 'error');
  };

  const openAddModal = () => {
    setEditingProduct(null);
    setForm(emptyForm(categories[0]?.id ?? ''));
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setForm(productToForm(product));
    setFormError(null);
    setModalOpen(true);
  };

  const handleStockAdjust = async (product: Product, delta: number) => {
    const nextStock = Math.max(0, Math.min(5000, product.stock + delta));
    if (nextStock === product.stock) return;
    setAdjustingId(product.id);
    try {
      const res = await updateProductApi(token, product.id, { stock: nextStock });
      onSyncProducts(res.products);
      onNotify(`${product.name} stock set to ${nextStock}.`);
    } catch (err) {
      handleAuthOrError(err, 'Failed to adjust stock.');
    } finally {
      setAdjustingId(null);
    }
  };

  const handleDelete = async (product: Product) => {
    try {
      const res = await deleteProductApi(token, product.id);
      onSyncProducts(res.products);
      setDeletingId(null);
      onNotify(`Deleted "${product.name}".`);
    } catch (err) {
      handleAuthOrError(err, 'Failed to delete hat.');
    }
  };

  const handleSubmitForm = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const validated = validateProductInput({
      ...form,
      price: Number(form.price),
      stock: Number(form.stock),
      brimCm: Number(form.brimCm),
      weightGrams: Number(form.weightGrams),
    });

    if (!validated.valid) {
      setFormError(validated.error);
      return;
    }

    setSaving(true);
    try {
      if (editingProduct) {
        const res = await updateProductApi(token, editingProduct.id, validated.data);
        onSyncProducts(res.products);
        onNotify(`Updated "${res.product.name}".`);
      } else {
        const res = await createProductApi(token, validated.data);
        onSyncProducts(res.products);
        onNotify(`Added "${res.product.name}" to catalog.`);
      }
      setModalOpen(false);
    } catch (err) {
      if ((err as { status?: number })?.status === 401) {
        onAuthExpired();
        return;
      }
      setFormError(err instanceof Error ? err.message : 'Unable to save hat.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#78756E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="inventory-search" className="sr-only">
              Search inventory
            </label>
            <input
              id="inventory-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, color, or SKU"
              className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm bg-white border border-[#E2E0D9] text-[#181816]"
            />
          </div>

          <div className="relative">
            <label htmlFor="inventory-category-filter" className="sr-only">
              Filter inventory by category
            </label>
            <select
              id="inventory-category-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="appearance-none w-full sm:w-auto pl-3.5 pr-9 py-2 text-sm bg-white border border-[#E2E0D9] text-[#181816] cursor-pointer"
            >
              <option value="all">All categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
              <option value="uncategorized">Uncategorized</option>
            </select>
            <ChevronDown
              className="w-4 h-4 text-[#78756E] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          disabled={categories.length === 0}
          className="px-4 py-2 text-sm font-medium bg-[#2E3B32] text-[#F8F8F6] hover:bg-[#222C25] disabled:opacity-50 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add Safari Hat</span>
        </button>
      </div>

      {/* Inventory Table */}
      <section className="bg-white border border-[#E2E0D9]">
        {filteredProducts.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm text-[#5C5A54] mb-4">No hats match your current filter.</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategoryFilter('all');
              }}
              className="px-4 py-2 text-xs border border-[#181816] text-[#181816] cursor-pointer"
            >
              Reset filter
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E2E0D9] text-left text-xs text-[#78756E]">
                  <th className="py-3 px-6 font-normal">Hat</th>
                  <th className="py-3 px-4 font-normal">Category</th>
                  <th className="py-3 px-4 font-normal text-right">Price</th>
                  <th className="py-3 px-4 font-normal text-center">Stock</th>
                  <th className="py-3 px-4 font-normal">Availability</th>
                  <th className="py-3 px-6 font-normal text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E0D9]">
                {filteredProducts.map((product) => {
                  const categoryName = categoryMap.get(product.categoryId)?.name ?? 'Uncategorized';
                  const isConfirmingDelete = deletingId === product.id;

                  return (
                    <tr key={product.id} className="hover:bg-[#F8F8F6] transition-colors">
                      <td className="py-3 px-6">
                        <div className="flex items-center gap-3">
                          <div className="w-14 aspect-[4/3] bg-[#ECEAE4] shrink-0 overflow-hidden">
                            <SafeImage
                              src={product.imageUrl}
                              alt={product.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-[#181816] truncate">{product.name}</p>
                            <p className="font-mono text-xs text-[#78756E]">
                              {product.sku} · {product.colorway}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#5C5A54] whitespace-nowrap">{categoryName}</td>
                      <td className="py-3 px-4 text-right font-mono text-[#181816] tabular-nums whitespace-nowrap">
                        {formatCurrency(product.price)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            aria-label={`Decrease stock for ${product.name}`}
                            disabled={adjustingId === product.id || product.stock <= 0}
                            onClick={() => void handleStockAdjust(product, -1)}
                            className="p-1 border border-[#E2E0D9] bg-white hover:bg-[#F0EEEA] disabled:opacity-40 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-8 text-center font-mono text-xs tabular-nums">
                            {product.stock}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase stock for ${product.name}`}
                            disabled={adjustingId === product.id}
                            onClick={() => void handleStockAdjust(product, 1)}
                            className="p-1 border border-[#E2E0D9] bg-white hover:bg-[#F0EEEA] disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                      <td
                        className={`py-3 px-4 text-xs whitespace-nowrap ${
                          product.stock === 0
                            ? 'text-[#8C3D2E] font-medium'
                            : product.stock <= LOW_STOCK_THRESHOLD
                              ? 'text-[#8A5A1A]'
                              : 'text-[#2E3B32]'
                        }`}
                      >
                        {product.stock === 0
                          ? 'Sold out'
                          : product.stock <= LOW_STOCK_THRESHOLD
                            ? 'Low stock'
                            : 'In stock'}
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        {isConfirmingDelete ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleDelete(product)}
                              className="px-2.5 py-1 text-xs font-medium bg-[#8C3D2E] text-white cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingId(null)}
                              className="px-2.5 py-1 text-xs border border-[#E2E0D9] bg-white cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Edit ${product.name}`}
                              onClick={() => openEditModal(product)}
                              className="p-2 text-[#5C5A54] hover:text-[#181816] hover:bg-[#ECEAE4] cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${product.name}`}
                              onClick={() => setDeletingId(product.id)}
                              className="p-2 text-[#5C5A54] hover:text-[#8C3D2E] hover:bg-[#F6ECE9] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add / Edit Hat Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#181816]/50 backdrop-blur-[1px]"
          onClick={() => setModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="hat-modal-title"
            className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white border border-[#E2E0D9]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 h-14 border-b border-[#E2E0D9] flex items-center justify-between sticky top-0 bg-white z-10">
              <h2 id="hat-modal-title" className="font-serif text-2xl text-[#181816]">
                {editingProduct ? 'Edit Safari Hat' : 'Add Safari Hat'}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-[#5C5A54] hover:text-[#181816] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="p-6 space-y-5">
              {formError && (
                <div role="alert" className="p-3 bg-[#F6ECE9] border border-[#DFC2BA] text-sm text-[#7A3022]">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="hat-name" className="block text-xs text-[#5C5A54] mb-1">
                    Style name
                  </label>
                  <input
                    id="hat-name"
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Mara Twill Explorer"
                    className="w-full px-3 py-2 text-sm border border-[#E2E0D9] bg-[#F8F8F6]"
                  />
                </div>
                <div>
                  <label htmlFor="hat-sku" className="block text-xs text-[#5C5A54] mb-1">
                    SKU
                  </label>
                  <input
                    id="hat-sku"
                    type="text"
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })}
                    placeholder="VH-WB-07"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2E0D9] bg-[#F8F8F6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="hat-category" className="block text-xs text-[#5C5A54] mb-1">
                    Category
                  </label>
                  <select
                    id="hat-category"
                    required
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#E2E0D9] bg-[#F8F8F6]"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="hat-price" className="block text-xs text-[#5C5A54] mb-1">
                    Unit price (KSh)
                  </label>
                  <input
                    id="hat-price"
                    type="number"
                    min={1}
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2E0D9] bg-[#F8F8F6] tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="hat-stock" className="block text-xs text-[#5C5A54] mb-1">
                    Stock units
                  </label>
                  <input
                    id="hat-stock"
                    type="number"
                    min={0}
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2E0D9] bg-[#F8F8F6] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="hat-short-desc" className="block text-xs text-[#5C5A54] mb-1">
                  Short summary (card copy)
                </label>
                <input
                  id="hat-short-desc"
                  type="text"
                  required
                  value={form.shortDescription}
                  onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
                  placeholder="Concise one-line overview of fabric and silhouette"
                  className="w-full px-3 py-2 text-sm border border-[#E2E0D9] bg-[#F8F8F6]"
                />
              </div>

              <div>
                <label htmlFor="hat-desc" className="block text-xs text-[#5C5A54] mb-1">
                  Full description
                </label>
                <textarea
                  id="hat-desc"
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#E2E0D9] bg-[#F8F8F6] resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="hat-colorway" className="block text-xs text-[#5C5A54] mb-1">
                    Colorway
                  </label>
                  <input
                    id="hat-colorway"
                    type="text"
                    value={form.colorway}
                    onChange={(e) => setForm({ ...form, colorway: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#E2E0D9] bg-[#F8F8F6]"
                  />
                </div>
                <div>
                  <label htmlFor="hat-sizes" className="block text-xs text-[#5C5A54] mb-1">
                    Sizes available
                  </label>
                  <input
                    id="hat-sizes"
                    type="text"
                    value={form.sizes}
                    onChange={(e) => setForm({ ...form, sizes: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E2E0D9] bg-[#F8F8F6]"
                  />
                </div>
                <div>
                  <label htmlFor="hat-materials" className="block text-xs text-[#5C5A54] mb-1">
                    Materials
                  </label>
                  <input
                    id="hat-materials"
                    type="text"
                    value={form.materials}
                    onChange={(e) => setForm({ ...form, materials: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#E2E0D9] bg-[#F8F8F6]"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-[#5C5A54]">Product detail photograph</p>
                  <div>
                    <input
                      ref={imageFileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      aria-label="Upload product photograph"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setFormError(null);
                        setUploadingImage(true);
                        void uploadProductImageFile(token, file)
                          .then((imageUrl) => {
                            setForm((prev) => ({ ...prev, imageUrl }));
                            onNotify('Product photo uploaded.');
                          })
                          .catch((err) => {
                            if ((err as { status?: number })?.status === 401) {
                              onAuthExpired();
                              return;
                            }
                            setFormError(err instanceof Error ? err.message : 'Unable to upload photo.');
                          })
                          .finally(() => setUploadingImage(false));
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => imageFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#181816] text-[#F8F8F6] hover:bg-[#2E3B32] disabled:opacity-60 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{uploadingImage ? 'Uploading…' : 'Upload from device'}</span>
                    </button>
                  </div>
                </div>
                <div className="w-40 aspect-[4/3] overflow-hidden bg-[#ECEAE4] border border-[#E2E0D9]">
                  <SafeImage
                    src={form.imageUrl}
                    alt="Selected product preview"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {PRESET_HAT_IMAGES.map((preset) => {
                    const active = form.imageUrl === preset.url;
                    return (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setForm({ ...form, imageUrl: preset.url })}
                        aria-label={`Select photo ${preset.label}`}
                        className={`aspect-[4/3] overflow-hidden border-2 cursor-pointer transition-colors ${
                          active ? 'border-[#2E3B32]' : 'border-transparent hover:border-[#A8A49B]'
                        }`}
                      >
                        <SafeImage
                          src={preset.url}
                          alt={preset.label}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
                <div>
                  <label htmlFor="hat-image-url" className="block text-xs text-[#78756E] mb-1">
                    Or custom image URL
                  </label>
                  <input
                    id="hat-image-url"
                    type="text"
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-mono border border-[#E2E0D9] bg-[#F8F8F6]"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-[#181816] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                  className="w-4 h-4 accent-[#2E3B32]"
                />
                <span>Prioritize in featured storefront sort order</span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E0D9]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm border border-[#E2E0D9] text-[#181816] hover:bg-[#F8F8F6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2 text-sm font-medium bg-[#2E3B32] text-[#F8F8F6] hover:bg-[#222C25] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving…' : editingProduct ? 'Save Changes' : 'Create Hat'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
