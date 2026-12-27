export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';
export type SortOption = 'newest' | 'price_asc' | 'price_desc';

export interface StorefrontConfig {
  store_name: string;
  whatsapp_number: string;
  public_base_url: string;
}

export interface CategorySummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_key: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  product_count: number;
}

export interface ProductImage {
  id: string;
  object_key: string;
  url: string;
  alt_text: string;
  sort_order: number;
  is_primary: boolean;
  content_type: string;
  byte_size: number;
  width: number | null;
  height: number | null;
}

export interface PublicProductListItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  price_paise: number;
  original_price_paise: number | null;
  stock_quantity: number;
  low_stock_threshold: number;
  stock_status: StockStatus;
  category: CategorySummary | null;
  primary_image: ProductImage | null;
  created_at: string;
}

export interface PublicProductDetail {
  id: string;
  name: string;
  slug: string;
  description: string;
  price_paise: number;
  original_price_paise: number | null;
  sku: string | null;
  stock_quantity: number;
  low_stock_threshold: number;
  stock_status: StockStatus;
  seo_title: string | null;
  seo_description: string | null;
  category: CategorySummary | null;
  images: ProductImage[];
  related_products: PublicProductListItem[];
  created_at: string;
  updated_at: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
}

export type CartItemStatus =
  | 'available'
  | 'price_changed'
  | 'stock_changed'
  | 'unavailable'
  | 'out_of_stock';

export interface CartValidateItem {
  product_id: string;
  slug: string | null;
  name: string | null;
  requested_quantity: number;
  available_quantity: number;
  unit_price_paise: number | null;
  expected_price_paise: number | null;
  line_total_paise: number;
  status: CartItemStatus;
  message: string | null;
  image_url: string | null;
}

export interface CartValidateResponse {
  valid: boolean;
  has_changes: boolean;
  items: CartValidateItem[];
  total_paise: number;
  total_quantity: number;
}

export interface AdminProfile {
  id: string;
  email: string;
  is_active: boolean;
  csrf_token: string;
}

export interface AdminProduct {
  id: string;
  name: string;
  slug: string;
  description: string;
  price_paise: number;
  original_price_paise: number | null;
  sku: string | null;
  category_id: string | null;
  category_name: string | null;
  is_active: boolean;
  stock_quantity: number;
  low_stock_threshold: number;
  stock_status: StockStatus;
  seo_title: string | null;
  seo_description: string | null;
  images: ProductImage[];
  primary_image_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface InventoryOverview {
  total_products: number;
  active_products: number;
  inactive_products: number;
  total_categories: number;
  in_stock_count: number;
  low_stock_count: number;
  out_of_stock_count: number;
  total_units: number;
}

export interface InventoryMovement {
  id: string;
  product_id: string;
  product_name: string;
  product_sku: string | null;
  admin_user_id: string;
  admin_email: string;
  previous_quantity: number;
  change_amount: number;
  new_quantity: number;
  reason: string;
  request_key: string;
  created_at: string;
}

export interface UploadAsset {
  id: string;
  object_key: string;
  url: string;
  content_type: string;
  byte_size: number;
  width: number | null;
  height: number | null;
}
