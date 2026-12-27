import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CartEntry {
  productId: string;
  quantity: number;
  // Display hints only — never trusted as authoritative prices or stock.
  name?: string;
  slug?: string;
  imageUrl?: string | null;
  lastKnownPricePaise?: number;
}

interface CartState {
  items: CartEntry[];
  isOpen: boolean;
  setOpen: (open: boolean) => void;
  addItem: (entry: CartEntry) => void;
  setQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  syncFromValidation: (
    updates: Array<{
      product_id: string;
      name: string | null;
      slug: string | null;
      image_url: string | null;
      unit_price_paise: number | null;
      available_quantity: number;
      status: string;
    }>,
  ) => void;
  clear: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      isOpen: false,
      setOpen: (open) => set({ isOpen: open }),
      addItem: (entry) =>
        set((state) => {
          const existing = state.items.find((i) => i.productId === entry.productId);
          if (existing) {
            return {
              isOpen: true,
              items: state.items.map((i) =>
                i.productId === entry.productId
                  ? {
                      ...i,
                      ...entry,
                      quantity: Math.min(99, i.quantity + entry.quantity),
                    }
                  : i,
              ),
            };
          }
          return {
            isOpen: true,
            items: [...state.items, { ...entry, quantity: Math.max(1, Math.min(99, entry.quantity)) }],
          };
        }),
      setQuantity: (productId, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return { items: state.items.filter((i) => i.productId !== productId) };
          }
          return {
            items: state.items.map((i) =>
              i.productId === productId ? { ...i, quantity: Math.min(99, quantity) } : i,
            ),
          };
        }),
      removeItem: (productId) =>
        set((state) => ({
          items: state.items.filter((i) => i.productId !== productId),
        })),
      syncFromValidation: (updates) =>
        set((state) => {
          const byId = new Map(updates.map((u) => [u.product_id, u]));
          const next = state.items
            .map((item) => {
              const u = byId.get(item.productId);
              if (!u) return item;
              if (u.status === 'unavailable' || u.status === 'out_of_stock') return null;
              return {
                ...item,
                name: u.name ?? item.name,
                slug: u.slug ?? item.slug,
                imageUrl: u.image_url ?? item.imageUrl,
                lastKnownPricePaise: u.unit_price_paise ?? item.lastKnownPricePaise,
                quantity:
                  u.status === 'stock_changed'
                    ? Math.max(1, u.available_quantity)
                    : item.quantity,
              };
            })
            .filter(Boolean) as CartEntry[];
          return { items: next };
        }),
      clear: () => set({ items: [] }),
    }),
    {
      name: 'memyara-cart-v1',
      partialize: (state) => ({ items: state.items }),
    },
  ),
);
