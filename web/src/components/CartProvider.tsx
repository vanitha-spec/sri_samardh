"use client";

import {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { CartLine, Product } from "@/lib/types";

type CartContextValue = {
  lines: CartLine[];
  itemCount: number;
  total: number;
  hydrated: boolean;
  addItem: (product: Product, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
};

const STORAGE_KEY = "sri-samardh-cart-v1";
const CartContext = createContext<CartContextValue | null>(null);
type CartSnapshot = { lines: CartLine[]; hydrated: boolean };
const serverSnapshot: CartSnapshot = { lines: [], hydrated: false };
let cartSnapshot = serverSnapshot;
const listeners = new Set<() => void>();

function isCartLine(value: unknown): value is CartLine {
  if (!value || typeof value !== "object") return false;
  const line = value as Record<string, unknown>;

  return (
    typeof line.id === "string" &&
    typeof line.name === "string" &&
    (typeof line.brand === "string" || line.brand === null) &&
    (typeof line.variant === "string" || line.variant === null) &&
    typeof line.price === "number" &&
    Number.isFinite(line.price) &&
    line.price >= 0 &&
    typeof line.size_variant === "string" &&
    typeof line.unit === "string" &&
    typeof line.quantity === "number" &&
    Number.isInteger(line.quantity) &&
    line.quantity >= 1 &&
    line.quantity <= 99
  );
}

function notify() {
  listeners.forEach((listener) => listener());
}

function readStoredLines(): CartLine[] {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((value) => {
      if (!value || typeof value !== "object") return [];
      const line = value as Record<string, unknown>;
      const migrated = {
        ...line,
        brand: line.brand ?? null,
        variant: line.variant ?? null,
      };
      return isCartLine(migrated) ? [migrated] : [];
    });
  } catch (error) {
    console.error("Could not restore the saved cart.", error);
    return [];
  }
}

function initializeCart() {
  if (typeof window === "undefined" || cartSnapshot.hydrated) return;
  cartSnapshot = { lines: readStoredLines(), hydrated: true };
  notify();
}

function updateCart(lines: CartLine[]) {
  cartSnapshot = { lines, hydrated: true };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  } catch (error) {
    console.error("Could not save the cart on this device.", error);
  }
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  initializeCart();
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    cartSnapshot = { lines: readStoredLines(), hydrated: true };
    notify();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot() {
  return cartSnapshot;
}

function getServerSnapshot() {
  return serverSnapshot;
}

function addItem(product: Product, quantity = 1) {
  if (!product.in_stock || product.price === null) return;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return;
  const existing = cartSnapshot.lines.find((line) => line.id === product.id);
  const lines = existing
    ? cartSnapshot.lines.map((line) =>
        line.id === product.id
          ? { ...line, quantity: Math.min(99, line.quantity + quantity) }
          : line,
      )
    : [
        ...cartSnapshot.lines,
        {
          id: product.id,
          name: product.name,
          brand: product.brand,
          variant: product.variant,
          price: product.price,
          size_variant: product.size_variant,
          unit: product.unit,
          quantity,
        },
      ];
  updateCart(lines);
}

function setQuantity(productId: string, quantity: number) {
  const lines =
    quantity <= 0
      ? cartSnapshot.lines.filter((line) => line.id !== productId)
      : cartSnapshot.lines.map((line) =>
          line.id === productId
            ? { ...line, quantity: Math.min(99, Math.floor(quantity)) }
            : line,
        );
  updateCart(lines);
}

function removeItem(productId: string) {
  setQuantity(productId, 0);
}

function clearCart() {
  updateCart([]);
}

export function CartProvider({ children }: { children: ReactNode }) {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const { lines, hydrated } = snapshot;
  const value = useMemo(
    () => ({
      lines,
      itemCount: lines.reduce((count, line) => count + line.quantity, 0),
      total: lines.reduce((sum, line) => sum + line.price * line.quantity, 0),
      hydrated,
      addItem,
      setQuantity,
      removeItem,
      clearCart,
    }),
    [hydrated, lines],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider.");
  return context;
}
