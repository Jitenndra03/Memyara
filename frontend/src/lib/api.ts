const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api/v1';

export interface StorefrontConfig {
  store_name: string;
  whatsapp_number: string;
  public_base_url: string;
}

export async function fetchStorefrontConfig(): Promise<StorefrontConfig> {
  const response = await fetch(`${API_BASE_URL}/storefront/config`);
  if (!response.ok) {
    throw new Error('Store information is temporarily unavailable.');
  }
  return response.json() as Promise<StorefrontConfig>;
}
