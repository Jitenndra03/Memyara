import type {
  AdminProduct,
  AdminProfile,
  CartValidateResponse,
  CategorySummary,
  InventoryMovement,
  InventoryOverview,
  PaginatedResponse,
  ProductImage,
  PublicProductDetail,
  PublicProductListItem,
  SortOption,
  StorefrontConfig,
  UploadAsset,
} from './types';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api/v1';

const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1\/?$/, '');

export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return '/assets/products/carafe-1.png';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/api/')) return `${API_ORIGIN}${url}`;
  return url;
}

export class ApiError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}, csrfToken?: string | null): Promise<T> {
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (csrfToken) {
    headers.set('X-CSRF-Token', csrfToken);
  }
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });
  if (!response.ok) {
    let code = 'request_error';
    let message = 'Request failed. Please try again.';
    try {
      const payload = (await response.json()) as {
        error?: { code?: string; message?: string };
      };
      if (payload?.error?.code) code = payload.error.code;
      if (payload?.error?.message) message = payload.error.message;
    } catch {
      // Keep default message.
    }
    throw new ApiError(code, message, response.status);
  }
  return response.json() as Promise<T>;
}

// Public endpoints
export function fetchStorefrontConfig(): Promise<StorefrontConfig> {
  return request<StorefrontConfig>('/storefront/config');
}

export function fetchPublicCategories(): Promise<CategorySummary[]> {
  return request<CategorySummary[]>('/categories');
}

export interface ProductQueryParams {
  q?: string;
  category?: string;
  min_price_paise?: number;
  max_price_paise?: number;
  in_stock?: boolean;
  sort?: SortOption;
  page?: number;
  page_size?: number;
}

export function fetchPublicProducts(
  params: ProductQueryParams = {},
): Promise<PaginatedResponse<PublicProductListItem>> {
  const search = new URLSearchParams();
  if (params.q) search.set('q', params.q);
  if (params.category) search.set('category', params.category);
  if (params.min_price_paise !== undefined)
    search.set('min_price_paise', String(params.min_price_paise));
  if (params.max_price_paise !== undefined)
    search.set('max_price_paise', String(params.max_price_paise));
  if (params.in_stock) search.set('in_stock', 'true');
  if (params.sort) search.set('sort', params.sort);
  if (params.page) search.set('page', String(params.page));
  if (params.page_size) search.set('page_size', String(params.page_size));
  const qs = search.toString();
  return request<PaginatedResponse<PublicProductListItem>>(`/products${qs ? `?${qs}` : ''}`);
}

export function fetchPublicProduct(slug: string): Promise<PublicProductDetail> {
  return request<PublicProductDetail>(`/products/${encodeURIComponent(slug)}`);
}

export function validateCart(
  items: Array<{ product_id: string; quantity: number; expected_price_paise?: number }>,
): Promise<CartValidateResponse> {
  return request<CartValidateResponse>('/cart/validate', {
    method: 'POST',
    body: JSON.stringify({ items }),
  });
}

// Auth endpoints
export function loginAdmin(email: string, password: string): Promise<AdminProfile> {
  return request<AdminProfile>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function fetchAdminMe(): Promise<AdminProfile> {
  return request<AdminProfile>('/auth/me');
}

export function logoutAdmin(csrfToken: string | null): Promise<{ status: string }> {
  return request<{ status: string }>('/auth/logout', { method: 'POST' }, csrfToken);
}

// Admin endpoints
export function fetchAdminOverview(): Promise<InventoryOverview> {
  return request<InventoryOverview>('/admin/overview');
}

export function fetchAdminProducts(params: {
  q?: string;
  category?: string;
  status?: string;
  stock_status?: string;
  page?: number;
  page_size?: number;
} = {}): Promise<PaginatedResponse<AdminProduct>> {
  const search = new URLSearchParams();
  if (params.q) search.set('q', params.q);
  if (params.category) search.set('category', params.category);
  if (params.status) search.set('status', params.status);
  if (params.stock_status) search.set('stock_status', params.stock_status);
  if (params.page) search.set('page', String(params.page));
  if (params.page_size) search.set('page_size', String(params.page_size));
  const qs = search.toString();
  return request<PaginatedResponse<AdminProduct>>(`/admin/products${qs ? `?${qs}` : ''}`);
}

export function createAdminProduct(
  payload: Record<string, unknown>,
  csrfToken: string | null,
): Promise<AdminProduct> {
  return request<AdminProduct>(
    '/admin/products',
    { method: 'POST', body: JSON.stringify(payload) },
    csrfToken,
  );
}

export function updateAdminProduct(
  id: string,
  payload: Record<string, unknown>,
  csrfToken: string | null,
): Promise<AdminProduct> {
  return request<AdminProduct>(
    `/admin/products/${id}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    csrfToken,
  );
}

export function deleteAdminProduct(
  id: string,
  csrfToken: string | null,
): Promise<{ status: string }> {
  return request<{ status: string }>(`/admin/products/${id}`, { method: 'DELETE' }, csrfToken);
}

export function uploadAdminImage(file: File, csrfToken: string | null): Promise<UploadAsset> {
  const form = new FormData();
  form.append('file', file);
  return request<UploadAsset>('/admin/uploads', { method: 'POST', body: form }, csrfToken);
}

export function attachProductImage(
  productId: string,
  payload: { object_key: string; alt_text: string; sort_order?: number; is_primary?: boolean },
  csrfToken: string | null,
): Promise<ProductImage> {
  return request<ProductImage>(
    `/admin/products/${productId}/images`,
    { method: 'POST', body: JSON.stringify(payload) },
    csrfToken,
  );
}

export function updateProductImage(
  productId: string,
  imageId: string,
  payload: { alt_text?: string; sort_order?: number; is_primary?: boolean },
  csrfToken: string | null,
): Promise<ProductImage> {
  return request<ProductImage>(
    `/admin/products/${productId}/images/${imageId}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    csrfToken,
  );
}

export function deleteProductImage(
  productId: string,
  imageId: string,
  csrfToken: string | null,
): Promise<{ status: string }> {
  return request<{ status: string }>(
    `/admin/products/${productId}/images/${imageId}`,
    { method: 'DELETE' },
    csrfToken,
  );
}

export function fetchAdminCategories(): Promise<CategorySummary[]> {
  return request<CategorySummary[]>('/admin/categories');
}

export function createAdminCategory(
  payload: Record<string, unknown>,
  csrfToken: string | null,
): Promise<CategorySummary> {
  return request<CategorySummary>(
    '/admin/categories',
    { method: 'POST', body: JSON.stringify(payload) },
    csrfToken,
  );
}

export function updateAdminCategory(
  id: string,
  payload: Record<string, unknown>,
  csrfToken: string | null,
): Promise<CategorySummary> {
  return request<CategorySummary>(
    `/admin/categories/${id}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    csrfToken,
  );
}

export function deleteAdminCategory(
  id: string,
  csrfToken: string | null,
): Promise<{ status: string }> {
  return request<{ status: string }>(`/admin/categories/${id}`, { method: 'DELETE' }, csrfToken);
}

export function fetchAdminInventory(params: {
  q?: string;
  stock_status?: string;
  page?: number;
  page_size?: number;
} = {}): Promise<PaginatedResponse<AdminProduct>> {
  const search = new URLSearchParams();
  if (params.q) search.set('q', params.q);
  if (params.stock_status) search.set('stock_status', params.stock_status);
  if (params.page) search.set('page', String(params.page));
  if (params.page_size) search.set('page_size', String(params.page_size));
  const qs = search.toString();
  return request<PaginatedResponse<AdminProduct>>(`/admin/inventory${qs ? `?${qs}` : ''}`);
}

export function fetchInventoryMovements(params: {
  product_id?: string;
  page?: number;
  page_size?: number;
} = {}): Promise<PaginatedResponse<InventoryMovement>> {
  const search = new URLSearchParams();
  if (params.product_id) search.set('product_id', params.product_id);
  if (params.page) search.set('page', String(params.page));
  if (params.page_size) search.set('page_size', String(params.page_size));
  const qs = search.toString();
  return request<PaginatedResponse<InventoryMovement>>(
    `/admin/inventory/movements${qs ? `?${qs}` : ''}`,
  );
}

export function createInventoryAdjustment(
  payload: {
    product_id: string;
    change_amount: number;
    reason: string;
    request_key: string;
  },
  csrfToken: string | null,
): Promise<{
  movement: InventoryMovement;
  stock_quantity: number;
  stock_status: string;
  idempotent_replay: boolean;
}> {
  return request(
    '/admin/inventory/adjustments',
    { method: 'POST', body: JSON.stringify(payload) },
    csrfToken,
  );
}
