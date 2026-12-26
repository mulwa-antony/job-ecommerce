import type {
  AdminAuthStatus,
  CartItem,
  Category,
  Order,
  OrderStatus,
  Product,
  PublicOrderTracking,
  StorefrontSettings,
} from '../shared/types.ts';
import type { CheckoutInput, ProductInput } from '../shared/catalog.ts';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const res = await fetch(path, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : 'Request failed. Please try again.';
    throw new ApiError(message, res.status);
  }
  return data as T;
}

export async function fetchCatalog(): Promise<{
  categories: Category[];
  products: Product[];
  storefront: StorefrontSettings;
}> {
  return request('/api/catalog');
}

export async function submitOrder(payload: CheckoutInput & { items: CartItem[] }): Promise<{
  order: {
    orderNumber: string;
    status: OrderStatus;
    subtotal: number;
    shippingFee: number;
    total: number;
    customerName: string;
    customerEmail: string;
    createdAt: string;
    items: Order['items'];
  };
}> {
  return request('/api/orders', { method: 'POST', body: payload });
}

export async function trackOrder(orderNumber: string, email: string): Promise<{ order: PublicOrderTracking }> {
  const params = new URLSearchParams({ orderNumber, email });
  return request(`/api/orders/track?${params.toString()}`);
}

export async function fetchAdminAuthStatus(token: string | null): Promise<AdminAuthStatus> {
  return request('/api/admin/auth/status', { token });
}

export async function setupAdminPassword(password: string): Promise<{ token: string; status: AdminAuthStatus }> {
  return request('/api/admin/auth/setup', { method: 'POST', body: { password } });
}

export async function loginAdmin(password: string): Promise<{ token: string; status: AdminAuthStatus }> {
  return request('/api/admin/auth/login', { method: 'POST', body: { password } });
}

export async function logoutAdmin(token: string | null): Promise<void> {
  await request('/api/admin/auth/logout', { method: 'POST', token });
}

export async function createCategoryApi(
  token: string,
  input: { name: string; description: string; sortOrder?: number },
): Promise<{ category: Category; categories: Category[] }> {
  return request('/api/admin/categories', { method: 'POST', body: input, token });
}

export async function updateCategoryApi(
  token: string,
  id: string,
  input: Partial<{ name: string; description: string; sortOrder: number }>,
): Promise<{ category: Category; categories: Category[] }> {
  return request(`/api/admin/categories/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: input,
    token,
  });
}

export async function deleteCategoryApi(
  token: string,
  id: string,
  reassignTo?: string,
): Promise<{ categories: Category[]; products: Product[]; reassignedCount: number }> {
  const query = reassignTo !== undefined ? `?reassignTo=${encodeURIComponent(reassignTo)}` : '';
  return request(`/api/admin/categories/${encodeURIComponent(id)}${query}`, {
    method: 'DELETE',
    token,
  });
}

export async function createProductApi(
  token: string,
  input: ProductInput,
): Promise<{ product: Product; products: Product[] }> {
  return request('/api/admin/products', { method: 'POST', body: input, token });
}

export async function updateProductApi(
  token: string,
  id: string,
  input: Partial<ProductInput>,
): Promise<{ product: Product; products: Product[] }> {
  return request(`/api/admin/products/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: input,
    token,
  });
}

export async function deleteProductApi(
  token: string,
  id: string,
): Promise<{ products: Product[] }> {
  return request(`/api/admin/products/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export async function fetchAdminOrders(token: string): Promise<{ orders: Order[] }> {
  return request('/api/admin/orders', { token });
}

export async function updateAdminOrder(
  token: string,
  id: string,
  input: Partial<{ status: OrderStatus; trackingNumber: string; adminNotes: string }>,
): Promise<{ order: Order; stockRestored: boolean; products: Product[] }> {
  return request(`/api/admin/orders/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: input,
    token,
  });
}

export async function uploadImageApi(token: string, dataUrl: string): Promise<{ imageUrl: string }> {
  return request('/api/admin/uploads', {
    method: 'POST',
    body: { dataUrl },
    token,
  });
}

export async function updateStorefrontApi(
  token: string,
  input: Partial<StorefrontSettings>,
): Promise<{ storefront: StorefrontSettings }> {
  return request('/api/admin/storefront', {
    method: 'PATCH',
    body: input,
    token,
  });
}
