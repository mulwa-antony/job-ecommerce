import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { Category, Product } from '../../shared/types.ts';
import {
  createCategoryApi,
  deleteCategoryApi,
  updateCategoryApi,
} from '../../lib/api.ts';

interface AdminCategoriesProps {
  token: string;
  categories: Category[];
  products: Product[];
  connected: boolean;
  onSyncCategories: (categories: Category[]) => void;
  onSyncProducts: (products: Product[]) => void;
  onNotify: (message: string, tone?: 'default' | 'error') => void;
  onAuthExpired: () => void;
}

export function AdminCategories({
  token,
  categories,
  products,
  connected,
  onSyncCategories,
  onSyncProducts,
  onNotify,
  onAuthExpired,
}: AdminCategoriesProps) {
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editSortOrder, setEditSortOrder] = useState(0);
  const [savingId, setSavingId] = useState<string | null>(null);

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reassignTo, setReassignTo] = useState<string>('');
  const [removingId, setRemovingId] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);

  const handleApiError = (err: unknown, fallback: string) => {
    const status = (err as { status?: number })?.status;
    if (status === 401) {
      onAuthExpired();
      return;
    }
    const msg = err instanceof Error ? err.message : fallback;
    setError(msg);
    onNotify(msg, 'error');
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await createCategoryApi(token, {
        name: newName,
        description: newDescription,
        sortOrder: categories.length + 1,
      });
      onSyncCategories(res.categories);
      setNewName('');
      setNewDescription('');
      onNotify(`Category "${res.category.name}" published live.`);
    } catch (err) {
      handleApiError(err, 'Unable to add category.');
    } finally {
      setCreating(false);
    }
  };

  const startEditing = (category: Category) => {
    setError(null);
    setDeletingId(null);
    setEditingId(category.id);
    setEditName(category.name);
    setEditDescription(category.description);
    setEditSortOrder(category.sortOrder);
  };

  const handleSaveEdit = async (categoryId: string) => {
    setError(null);
    setSavingId(categoryId);
    try {
      const res = await updateCategoryApi(token, categoryId, {
        name: editName,
        description: editDescription,
        sortOrder: editSortOrder,
      });
      onSyncCategories(res.categories);
      setEditingId(null);
      onNotify(`Updated category "${res.category.name}".`);
    } catch (err) {
      handleApiError(err, 'Unable to update category.');
    } finally {
      setSavingId(null);
    }
  };

  const startDelete = (category: Category) => {
    setError(null);
    setEditingId(null);
    setDeletingId(category.id);
    const other = categories.find((c) => c.id !== category.id);
    setReassignTo(other?.id ?? '');
  };

  const confirmDelete = async (category: Category) => {
    setError(null);
    setRemovingId(category.id);
    const assignedCount = products.filter((p) => p.categoryId === category.id).length;
    try {
      const res = await deleteCategoryApi(
        token,
        category.id,
        assignedCount > 0 ? reassignTo : undefined,
      );
      onSyncCategories(res.categories);
      if (res.reassignedCount > 0) {
        onSyncProducts(res.products);
      }
      setDeletingId(null);
      onNotify(
        res.reassignedCount > 0
          ? `Removed "${category.name}" and reassigned ${res.reassignedCount} hat${res.reassignedCount === 1 ? '' : 's'}.`
          : `Removed "${category.name}".`,
      );
    } catch (err) {
      handleApiError(err, 'Unable to delete category.');
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Add Category Bar */}
      <section className="bg-white border border-[#E2E0D9] p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
          <div>
            <h2 className="text-sm font-medium text-[#181816]">Add Category</h2>
            <p className="text-xs text-[#5C5A54] mt-0.5">
              Changes broadcast immediately to every open storefront session.
            </p>
          </div>
          <span className="text-xs font-mono text-[#5C5A54]">
            {connected ? 'Live sync active' : 'Reconnecting sync'}
          </span>
        </div>

        <form onSubmit={handleCreate} className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-4">
            <label htmlFor="new-category-name" className="block text-xs text-[#5C5A54] mb-1.5">
              Category name
            </label>
            <input
              id="new-category-name"
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Felt & Wool"
              className="w-full px-3 py-2 text-sm bg-[#F8F8F6] border border-[#E2E0D9] text-[#181816] focus:border-[#2E3B32]"
            />
          </div>
          <div className="lg:col-span-6">
            <label htmlFor="new-category-desc" className="block text-xs text-[#5C5A54] mb-1.5">
              Short storefront description (optional)
            </label>
            <input
              id="new-category-desc"
              type="text"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Weather-treated hats shaped for cooler dusk drives"
              className="w-full px-3 py-2 text-sm bg-[#F8F8F6] border border-[#E2E0D9] text-[#181816] focus:border-[#2E3B32]"
            />
          </div>
          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={creating}
              className="w-full px-4 py-2 text-sm font-medium bg-[#2E3B32] text-[#F8F8F6] hover:bg-[#222C25] disabled:opacity-60 transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{creating ? 'Adding…' : 'Add'}</span>
            </button>
          </div>
        </form>

        {error && (
          <div role="alert" className="mt-4 p-3 bg-[#F6ECE9] border border-[#DFC2BA] text-sm text-[#7A3022]">
            {error}
          </div>
        )}
      </section>

      {/* Live Category Table */}
      <section className="bg-white border border-[#E2E0D9]">
        <div className="px-6 py-4 border-b border-[#E2E0D9] flex items-center justify-between">
          <h2 className="text-sm font-medium text-[#181816]">
            Active Categories <span className="font-mono text-xs text-[#78756E] ml-1 tabular-nums">{categories.length}</span>
          </h2>
          <span className="text-xs text-[#78756E]">Sorted by display order</span>
        </div>

        {categories.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm text-[#5C5A54]">
              No categories defined yet. Add your first category above to organize the storefront.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E2E0D9] text-left text-xs text-[#78756E]">
                  <th className="py-3 px-6 font-normal w-20">Order</th>
                  <th className="py-3 px-4 font-normal">Name</th>
                  <th className="py-3 px-4 font-normal">Description</th>
                  <th className="py-3 px-4 font-normal text-right w-24">Hats</th>
                  <th className="py-3 px-6 font-normal text-right w-40">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E0D9]">
                {categories.map((category) => {
                  const hutCount = products.filter((p) => p.categoryId === category.id).length;
                  const isEditing = editingId === category.id;
                  const isDeleting = deletingId === category.id;
                  const reassignmentTargets = categories.filter((c) => c.id !== category.id);

                  if (isEditing) {
                    return (
                      <tr key={category.id} className="bg-[#F8F8F6]">
                        <td className="py-3 px-6">
                          <label htmlFor={`edit-order-${category.id}`} className="sr-only">
                            Sort order for {category.name}
                          </label>
                          <input
                            id={`edit-order-${category.id}`}
                            type="number"
                            min={0}
                            value={editSortOrder}
                            onChange={(e) => setEditSortOrder(Number(e.target.value))}
                            className="w-16 px-2 py-1.5 text-xs font-mono bg-white border border-[#E2E0D9] tabular-nums"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <label htmlFor={`edit-name-${category.id}`} className="sr-only">
                            Category name
                          </label>
                          <input
                            id={`edit-name-${category.id}`}
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full min-w-[160px] px-2.5 py-1.5 text-sm bg-white border border-[#2E3B32]"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <label htmlFor={`edit-desc-${category.id}`} className="sr-only">
                            Category description
                          </label>
                          <input
                            id={`edit-desc-${category.id}`}
                            type="text"
                            value={editDescription}
                            onChange={(e) => setEditDescription(e.target.value)}
                            className="w-full min-w-[200px] px-2.5 py-1.5 text-sm bg-white border border-[#E2E0D9]"
                          />
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-[#5C5A54] tabular-nums">
                          {hutCount}
                        </td>
                        <td className="py-3 px-6 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              aria-label={`Save ${category.name}`}
                              disabled={savingId === category.id}
                              onClick={() => void handleSaveEdit(category.id)}
                              className="px-2.5 py-1.5 text-xs font-medium bg-[#2E3B32] text-[#F8F8F6] hover:bg-[#222C25] cursor-pointer inline-flex items-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Cancel editing ${category.name}`}
                              onClick={() => setEditingId(null)}
                              className="p-1.5 text-[#5C5A54] hover:text-[#181816] hover:bg-[#ECEAE4] cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  if (isDeleting) {
                    return (
                      <tr key={category.id} className="bg-[#F6ECE9]">
                        <td colSpan={5} className="py-4 px-6">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="space-y-2">
                              <p className="text-sm text-[#181816]">
                                Remove category <strong>{category.name}</strong>?
                                {hutCount > 0 && (
                                  <span className="text-[#5C5A54]">
                                    {' '}
                                    It currently holds {hutCount} hat{hutCount === 1 ? '' : 's'}.
                                  </span>
                                )}
                              </p>
                              {hutCount > 0 && (
                                <div className="flex items-center gap-2">
                                  <label
                                    htmlFor={`reassign-${category.id}`}
                                    className="text-xs text-[#5C5A54]"
                                  >
                                    Move hats to:
                                  </label>
                                  <select
                                    id={`reassign-${category.id}`}
                                    value={reassignTo}
                                    onChange={(e) => setReassignTo(e.target.value)}
                                    className="px-2.5 py-1 text-xs bg-white border border-[#DFC2BA] text-[#181816]"
                                  >
                                    {reassignmentTargets.map((target) => (
                                      <option key={target.id} value={target.id}>
                                        {target.name}
                                      </option>
                                    ))}
                                    <option value="">Leave uncategorized</option>
                                  </select>
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={removingId === category.id}
                                onClick={() => void confirmDelete(category)}
                                className="px-3 py-1.5 text-xs font-medium bg-[#8C3D2E] text-white hover:bg-[#702F23] cursor-pointer"
                              >
                                {removingId === category.id ? 'Removing…' : 'Confirm Remove'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingId(null)}
                                className="px-3 py-1.5 text-xs border border-[#DFC2BA] bg-white text-[#181816] hover:bg-[#F8F8F6] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={category.id} className="hover:bg-[#F8F8F6] transition-colors">
                      <td className="py-3.5 px-6 font-mono text-xs text-[#78756E] tabular-nums">
                        {category.sortOrder}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#181816]">{category.name}</p>
                        <p className="font-mono text-[11px] text-[#78756E]">{category.slug}</p>
                      </td>
                      <td className="py-3.5 px-4 text-[#5C5A54] max-w-md">
                        {category.description || <span className="text-[#A8A49B]">—</span>}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-[#181816] tabular-nums">
                        {hutCount}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Edit category ${category.name}`}
                            onClick={() => startEditing(category)}
                            className="p-2 text-[#5C5A54] hover:text-[#181816] hover:bg-[#ECEAE4] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete category ${category.name}`}
                            onClick={() => startDelete(category)}
                            className="p-2 text-[#5C5A54] hover:text-[#8C3D2E] hover:bg-[#F6ECE9] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
