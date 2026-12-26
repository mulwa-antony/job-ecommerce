import { RotateCcw, Upload } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { Product, StorefrontSettings } from '../../shared/types.ts';
import { isSafeImageUrl } from '../../shared/catalog.ts';
import { updateProductApi, updateStorefrontApi } from '../../lib/api.ts';
import { uploadProductImageFile } from '../../lib/imageUpload.ts';
import { CRAFT_IMAGE, HERO_IMAGE, PRESET_HAT_IMAGES } from '../../lib/presets.ts';
import { SafeImage } from '../SafeImage.tsx';

interface AdminStorefrontProps {
  token: string;
  storefront: StorefrontSettings;
  products: Product[];
  onSyncStorefront: (storefront: StorefrontSettings) => void;
  onSyncProducts: (products: Product[]) => void;
  onNotify: (message: string, tone?: 'default' | 'error') => void;
  onAuthExpired: () => void;
}

interface ImageFieldCardProps {
  id: string;
  title: string;
  description: string;
  aspectClass: string;
  value: string;
  uploading: boolean;
  onChange: (nextUrl: string) => void;
  onUploadFile: (file: File) => void;
  onReset?: () => void;
  resetLabel?: string;
}

function ImageFieldCard({
  id,
  title,
  description,
  aspectClass,
  value,
  uploading,
  onChange,
  onUploadFile,
  onReset,
  resetLabel,
}: ImageFieldCardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      onUploadFile(file);
    }
  };

  return (
    <section className="bg-white border border-[#E2E0D9] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-medium text-[#181816]">{title}</h2>
          <p className="text-xs text-[#5C5A54] mt-0.5">{description}</p>
        </div>
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#E2E0D9] text-[#5C5A54] hover:text-[#181816] hover:bg-[#F8F8F6] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{resetLabel ?? 'Reset default'}</span>
          </button>
        )}
      </div>

      <div className={`w-full ${aspectClass} overflow-hidden bg-[#ECEAE4] border border-[#E2E0D9]`}>
        <SafeImage src={value} alt={`${title} preview`} className="w-full h-full object-cover" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="hidden"
          aria-label={`Upload photo for ${title}`}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#181816] text-[#F8F8F6] hover:bg-[#2E3B32] disabled:opacity-60 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{uploading ? 'Uploading…' : 'Upload from device'}</span>
        </button>
        <span className="text-xs text-[#78756E]">JPEG, PNG, or WebP · Max 5 MB</span>
      </div>

      <div>
        <p className="text-xs text-[#5C5A54] mb-2">Or choose a studio photo</p>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {PRESET_HAT_IMAGES.map((preset) => {
            const active = value === preset.url;
            return (
              <button
                key={preset.url}
                type="button"
                onClick={() => onChange(preset.url)}
                aria-label={`Use ${preset.label} for ${title}`}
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
      </div>

      <div>
        <label htmlFor={id} className="block text-xs text-[#78756E] mb-1">
          Or paste image URL
        </label>
        <input
          id={id}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://example.com/photo.jpg"
          className="w-full px-3 py-2 text-xs font-mono border border-[#E2E0D9] bg-[#F8F8F6] text-[#181816]"
        />
      </div>
    </section>
  );
}

export function AdminStorefront({
  token,
  storefront,
  products,
  onSyncStorefront,
  onSyncProducts,
  onNotify,
  onAuthExpired,
}: AdminStorefrontProps) {
  const [heroImageUrl, setHeroImageUrl] = useState(storefront.heroImageUrl);
  const [craftImageUrl, setCraftImageUrl] = useState(storefront.craftImageUrl);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [savingStorefront, setSavingStorefront] = useState(false);
  const [savingProductId, setSavingProductId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setHeroImageUrl(storefront.heroImageUrl);
    setCraftImageUrl(storefront.craftImageUrl);
  }, [storefront.heroImageUrl, storefront.craftImageUrl]);

  const isDirty =
    heroImageUrl.trim() !== storefront.heroImageUrl ||
    craftImageUrl.trim() !== storefront.craftImageUrl;

  const handleUploadStorefrontSlot = async (slot: 'hero' | 'craft', file: File) => {
    setError(null);
    setUploadingSlot(slot);
    try {
      const imageUrl = await uploadProductImageFile(token, file);
      if (slot === 'hero') {
        setHeroImageUrl(imageUrl);
      } else {
        setCraftImageUrl(imageUrl);
      }
      onNotify('Image uploaded. Save changes to publish live.');
    } catch (err) {
      if ((err as { status?: number })?.status === 401) {
        onAuthExpired();
        return;
      }
      const message = err instanceof Error ? err.message : 'Unable to upload image.';
      setError(message);
      onNotify(message, 'error');
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleSaveStorefront = async () => {
    setError(null);
    if (!isSafeImageUrl(heroImageUrl)) {
      setError('Enter a valid hero image URL or upload a photo.');
      return;
    }
    if (!isSafeImageUrl(craftImageUrl)) {
      setError('Enter a valid craft section image URL or upload a photo.');
      return;
    }
    setSavingStorefront(true);
    try {
      const res = await updateStorefrontApi(token, {
        heroImageUrl: heroImageUrl.trim(),
        craftImageUrl: craftImageUrl.trim(),
      });
      onSyncStorefront(res.storefront);
      onNotify('Storefront images updated live.');
    } catch (err) {
      if ((err as { status?: number })?.status === 401) {
        onAuthExpired();
        return;
      }
      const message = err instanceof Error ? err.message : 'Unable to save storefront images.';
      setError(message);
      onNotify(message, 'error');
    } finally {
      setSavingStorefront(false);
    }
  };

  const handleProductImageUpload = async (product: Product, file: File) => {
    setError(null);
    setUploadingSlot(`prod-${product.id}`);
    try {
      const imageUrl = await uploadProductImageFile(token, file);
      const res = await updateProductApi(token, product.id, { imageUrl });
      onSyncProducts(res.products);
      onNotify(`Updated photo for "${product.name}".`);
    } catch (err) {
      if ((err as { status?: number })?.status === 401) {
        onAuthExpired();
        return;
      }
      const message = err instanceof Error ? err.message : 'Unable to update product photo.';
      setError(message);
      onNotify(message, 'error');
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleProductImagePreset = async (product: Product, imageUrl: string) => {
    if (product.imageUrl === imageUrl) return;
    setError(null);
    setSavingProductId(product.id);
    try {
      const res = await updateProductApi(token, product.id, { imageUrl });
      onSyncProducts(res.products);
      onNotify(`Updated photo for "${product.name}".`);
    } catch (err) {
      if ((err as { status?: number })?.status === 401) {
        onAuthExpired();
        return;
      }
      const message = err instanceof Error ? err.message : 'Unable to update product photo.';
      setError(message);
      onNotify(message, 'error');
    } finally {
      setSavingProductId(null);
    }
  };

  return (
    <div className="space-y-8">
      {error && (
        <div role="alert" className="p-3 bg-[#F6ECE9] border border-[#DFC2BA] text-sm text-[#7A3022]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ImageFieldCard
          id="storefront-hero-url"
          title="Hero Section Image"
          description="Main banner photograph shown at the top of your storefront."
          aspectClass="aspect-[16/10]"
          value={heroImageUrl}
          uploading={uploadingSlot === 'hero'}
          onChange={setHeroImageUrl}
          onUploadFile={(file) => void handleUploadStorefrontSlot('hero', file)}
          onReset={() => setHeroImageUrl(HERO_IMAGE)}
          resetLabel="Use default"
        />

        <ImageFieldCard
          id="storefront-craft-url"
          title="Materials & Craft Image"
          description="Feature photograph displayed in the lower craft section."
          aspectClass="aspect-[4/3]"
          value={craftImageUrl}
          uploading={uploadingSlot === 'craft'}
          onChange={setCraftImageUrl}
          onUploadFile={(file) => void handleUploadStorefrontSlot('craft', file)}
          onReset={() => setCraftImageUrl(CRAFT_IMAGE)}
          resetLabel="Use default"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 py-4 px-5 bg-white border border-[#E2E0D9]">
        <p className="text-xs text-[#5C5A54]">
          {isDirty
            ? 'Unsaved storefront image changes.'
            : 'Storefront images are live on the homepage.'}
        </p>
        <button
          type="button"
          disabled={!isDirty || savingStorefront || uploadingSlot === 'hero' || uploadingSlot === 'craft'}
          onClick={() => void handleSaveStorefront()}
          className="px-6 py-2.5 text-sm font-medium bg-[#2E3B32] text-[#F8F8F6] hover:bg-[#222C25] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {savingStorefront ? 'Saving…' : 'Save Storefront Images'}
        </button>
      </div>

      {/* Quick Product Detail Photo Switcher */}
      <section className="bg-white border border-[#E2E0D9] p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="font-serif text-xl font-medium text-[#181816]">Product Detail Photos</h2>
          <p className="text-xs text-[#5C5A54] mt-0.5">
            Upload or switch the main photograph used on each product card and detail view. Changes publish immediately.
          </p>
        </div>

        {products.length === 0 ? (
          <p className="text-sm text-[#78756E] py-4">No products in inventory yet.</p>
        ) : (
          <div className="divide-y divide-[#E2E0D9] border-t border-[#E2E0D9]">
            {products.map((product) => {
              const isBusy =
                uploadingSlot === `prod-${product.id}` || savingProductId === product.id;
              return (
                <div
                  key={product.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-20 aspect-[4/3] bg-[#ECEAE4] border border-[#E2E0D9] overflow-hidden shrink-0">
                      <SafeImage
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#181816] truncate">{product.name}</p>
                      <p className="font-mono text-xs text-[#78756E] truncate">{product.sku}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      {PRESET_HAT_IMAGES.map((preset) => {
                        const active = product.imageUrl === preset.url;
                        return (
                          <button
                            key={preset.url}
                            type="button"
                            disabled={isBusy}
                            aria-label={`Set ${preset.label} for ${product.name}`}
                            onClick={() => void handleProductImagePreset(product, preset.url)}
                            className={`w-10 aspect-[4/3] overflow-hidden border-2 cursor-pointer disabled:opacity-50 ${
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

                    <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#181816] text-[#F8F8F6] hover:bg-[#2E3B32] cursor-pointer whitespace-nowrap">
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{uploadingSlot === `prod-${product.id}` ? 'Uploading…' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={isBusy}
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (file) {
                            void handleProductImageUpload(product, file);
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
