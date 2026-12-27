"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CartValidationResponse } from "@/lib/types";

export type CartItem = {
  itemId: number;
  name: string;
  price: number;
  isVeg: boolean;
  imageUrl: string | null;
  quantity: number;
  availability: "available" | "out_of_stock";
};

type CartState = {
  restaurantId: number | null;
  restaurantName: string;
  restaurantSlug: string;
  deliveryFee: number;
  restaurantAvailable: boolean;
  items: CartItem[];
};

export type AddToCartInput = {
  item: {
    itemId: number;
    itemName: string;
    price: number;
    isVeg: boolean;
    imageUrl: string | null;
    availability?: "available" | "out_of_stock";
  };
  restaurant: { restaurantId: number; name: string; slug: string; deliveryFee: number };
  quantity?: number;
};

/** The pieces of cart state needed to validate it against the server. */
export type CartSyncInput = {
  restaurantId: number;
  items: Array<{ itemId: number; quantity: number }>;
};

type CartContextValue = CartState & {
  hydrated: boolean;
  count: number;
  subtotal: number;
  addItem: (input: AddToCartInput) => void;
  setQuantity: (itemId: number, quantity: number) => void;
  removeItem: (itemId: number) => void;
  clearCart: () => void;
  syncWithServer: (input: CartSyncInput) => Promise<{ ok: boolean; error?: string }>;
};

const STORAGE_KEY = "biteboard_cart_v1";
const MAX_QTY = 20;

const EMPTY: CartState = {
  restaurantId: null,
  restaurantName: "",
  restaurantSlug: "",
  deliveryFee: 0,
  restaurantAvailable: true,
  items: [],
};

const CartContext = createContext<CartContextValue | null>(null);

function clampQty(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(MAX_QTY, Math.floor(n)));
}

/** Defensive parse of persisted cart data (localStorage is user-editable). */
function sanitize(raw: unknown): CartState | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.restaurantId !== "number" || !Array.isArray(obj.items)) return null;
  const items: CartItem[] = [];
  for (const entry of obj.items) {
    if (!entry || typeof entry !== "object") continue;
    const it = entry as Record<string, unknown>;
    if (
      typeof it.itemId !== "number" ||
      typeof it.name !== "string" ||
      typeof it.price !== "number" ||
      typeof it.quantity !== "number"
    ) {
      continue;
    }
    items.push({
      itemId: it.itemId,
      name: it.name,
      price: it.price,
      isVeg: it.isVeg !== false,
      imageUrl: typeof it.imageUrl === "string" ? it.imageUrl : null,
      quantity: clampQty(it.quantity),
      availability: it.availability === "out_of_stock" ? "out_of_stock" : "available",
    });
  }
  if (items.length === 0) return null;
  return {
    restaurantId: obj.restaurantId,
    restaurantName: typeof obj.restaurantName === "string" ? obj.restaurantName : "",
    restaurantSlug: typeof obj.restaurantSlug === "string" ? obj.restaurantSlug : "",
    deliveryFee: typeof obj.deliveryFee === "number" ? obj.deliveryFee : 0,
    restaurantAvailable: obj.restaurantAvailable !== false,
    items,
  };
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CartState>(EMPTY);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate the cart from localStorage after mount (the server can't read it).
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = sanitize(JSON.parse(raw));
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (parsed) setState(parsed);
      }
    } catch {
      // ignore corrupt storage
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // storage may be unavailable (private mode / quota); cart still works in-memory
    }
  }, [state, hydrated]);

  const addItem = useCallback(({ item, restaurant, quantity = 1 }: AddToCartInput) => {
    setState((prev) => {
      const incoming: CartItem = {
        itemId: item.itemId,
        name: item.itemName,
        price: item.price,
        isVeg: item.isVeg,
        imageUrl: item.imageUrl,
        quantity: clampQty(quantity),
        availability: item.availability === "out_of_stock" ? "out_of_stock" : "available",
      };

      // One restaurant per cart: adding from a different restaurant starts fresh.
      if (prev.restaurantId !== null && prev.restaurantId !== restaurant.restaurantId) {
        return {
          restaurantId: restaurant.restaurantId,
          restaurantName: restaurant.name,
          restaurantSlug: restaurant.slug,
          deliveryFee: restaurant.deliveryFee,
          restaurantAvailable: true,
          items: [incoming],
        };
      }

      const existing = prev.items.find((i) => i.itemId === item.itemId);
      const items = existing
        ? prev.items.map((i) =>
            i.itemId === item.itemId
              ? {
                  ...i,
                  quantity: clampQty(i.quantity + incoming.quantity),
                  price: incoming.price,
                  availability: incoming.availability,
                }
              : i
          )
        : [...prev.items, incoming];

      return {
        ...prev,
        restaurantId: restaurant.restaurantId,
        restaurantName: restaurant.name,
        restaurantSlug: restaurant.slug,
        deliveryFee: restaurant.deliveryFee,
        restaurantAvailable: true,
        items,
      };
    });
  }, []);

  const setQuantity = useCallback((itemId: number, quantity: number) => {
    setState((prev) => {
      if (quantity <= 0) {
        const items = prev.items.filter((i) => i.itemId !== itemId);
        return items.length === 0 ? { ...EMPTY } : { ...prev, items };
      }
      return {
        ...prev,
        items: prev.items.map((i) => (i.itemId === itemId ? { ...i, quantity: clampQty(quantity) } : i)),
      };
    });
  }, []);

  const removeItem = useCallback((itemId: number) => {
    setState((prev) => {
      const items = prev.items.filter((i) => i.itemId !== itemId);
      return items.length === 0 ? { ...EMPTY } : { ...prev, items };
    });
  }, []);

  const clearCart = useCallback(() => {
    setState({ ...EMPTY });
  }, []);

  /** Reconcile the local cart with live menu prices, stock and restaurant status. */
  const syncWithServer = useCallback(
    async (input: CartSyncInput): Promise<{ ok: boolean; error?: string }> => {
    if (input.items.length === 0) return { ok: true };
    try {
      const res = await fetch("/api/cart/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: input.restaurantId,
          items: input.items,
        }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as
        | (CartValidationResponse & { error?: string })
        | null;
      if (!res.ok || !data) {
        return { ok: false, error: data?.error ?? "We couldn't refresh your cart right now." };
      }
      const menu = new Map(data.items.map((i) => [i.itemId, i]));
      setState((prev) => {
        if (prev.restaurantId !== input.restaurantId) return prev;
        const items = prev.items.map((i) => {
          const live = menu.get(i.itemId);
          if (!live) return { ...i, availability: "out_of_stock" as const };
          return {
            ...i,
            name: live.itemName,
            price: live.price,
            isVeg: live.isVeg,
            imageUrl: live.imageUrl ?? i.imageUrl,
            availability: live.availability,
          };
        });
        return {
          ...prev,
          restaurantName: data.restaurant.name,
          restaurantSlug: data.restaurant.slug,
          deliveryFee: data.restaurant.deliveryFee,
          restaurantAvailable: data.restaurant.isAvailable,
          items,
        };
      });
      return { ok: true };
    } catch {
      return { ok: false, error: "We couldn't refresh your cart. Check your connection and try again." };
    }
  },
  []
  );

  const { count, subtotal } = useMemo(() => {
    if (!hydrated) return { count: 0, subtotal: 0 };
    let c = 0;
    let s = 0;
    for (const i of state.items) {
      c += i.quantity;
      s += i.price * i.quantity;
    }
    return { count: c, subtotal: Math.round(s * 100) / 100 };
  }, [state.items, hydrated]);

  const value: CartContextValue = {
    ...state,
    hydrated,
    count,
    subtotal,
    addItem,
    setQuantity,
    removeItem,
    clearCart,
    syncWithServer,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
