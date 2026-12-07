"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useSyncExternalStore } from "react";
import type { OrderReceipt } from "@/lib/types";
import { SHOP_ADDRESS, SHOP_DIRECTIONS_URL } from "@/lib/shop";

function isOptionalText(value: unknown): value is string | null | undefined {
  return value === undefined || value === null || typeof value === "string";
}

function isReceipt(value: unknown): value is OrderReceipt {
  if (!value || typeof value !== "object") return false;
  const receipt = value as Record<string, unknown>;
  return (
    typeof receipt.id === "string" &&
    typeof receipt.customerName === "string" &&
    (receipt.paymentMethod === "cash_at_pickup" ||
      receipt.paymentMethod === "upi_at_pickup") &&
    Array.isArray(receipt.items) &&
    receipt.items.every(
      (item) =>
        item &&
        typeof item === "object" &&
        typeof (item as Record<string, unknown>).id === "string" &&
        typeof (item as Record<string, unknown>).name === "string" &&
        isOptionalText((item as Record<string, unknown>).brand) &&
        isOptionalText((item as Record<string, unknown>).variant) &&
        typeof (item as Record<string, unknown>).price === "number" &&
        typeof (item as Record<string, unknown>).size_variant === "string" &&
        typeof (item as Record<string, unknown>).quantity === "number" &&
        Number.isInteger((item as Record<string, unknown>).quantity),
    )
  );
}

let cachedReceiptKey = "";
let cachedReceiptRaw: string | null = null;
let cachedReceipt: OrderReceipt | null = null;

function getSavedReceipt(orderId: string): OrderReceipt | null {
  try {
    const key = `sri-samardh-receipt:${orderId}`;
    const raw = window.localStorage.getItem(key);
    if (cachedReceiptKey !== key || cachedReceiptRaw !== raw) {
      cachedReceiptKey = key;
      cachedReceiptRaw = raw;
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      cachedReceipt = isReceipt(parsed) && parsed.id === orderId
        ? {
            ...parsed,
            items: parsed.items.map((item) => ({
              ...item,
              brand: item.brand ?? null,
              variant: item.variant ?? null,
            })),
          }
        : null;
    }
    return cachedReceipt;
  } catch (error) {
    console.error("Could not load the saved order summary.", error);
    return null;
  }
}

export default function OrderConfirmationPage() {
  const params = useParams<{ id: string }>();
  const orderId = params.id;
  const subscribeToReceipt = useCallback((listener: () => void) => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === `sri-samardh-receipt:${orderId}`) listener();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [orderId]);
  const getReceiptSnapshot = useCallback(
    () => getSavedReceipt(orderId),
    [orderId],
  );
  const receipt = useSyncExternalStore(
    subscribeToReceipt,
    getReceiptSnapshot,
    () => null,
  );

  return (
    <main className="content-section">
      <div className="confirmation-card">
        <div className="confirmation-icon" aria-hidden="true">✓</div>
        <p className="eyebrow" style={{ justifyContent: "center" }}>PICKUP ORDER SUBMITTED</p>
        <h1 className="sr-only">Order confirmation</h1>
        <h2>We’ll prepare it for collection</h2>
        <p className="muted-copy">
          Wait for the shop to mark this order ready before visiting. Collect it and pay
          at the store. No online payment has been taken.
        </p>
        <span className="order-id">Order ID: {orderId}</span>
        {receipt && (
          <p className="notice">
            {receipt.paymentMethod === "upi_at_pickup" ? "UPI" : "Cash"} selected for payment at the store.
          </p>
        )}
        <p className="notice">
          Visit us: {SHOP_ADDRESS}. Use “Track my order” in the assistant with this ID,
          your checkout email, and phone number.
        </p>
        {receipt && (
          <div className="confirmation-items">
            <strong>Order summary</strong>
            {receipt.items.map((item) => (
              <div key={item.id}>
                {item.quantity} × {item.name}
                {[
                  item.brand,
                  item.variant,
                  item.size_variant,
                ].filter(Boolean).length > 0 &&
                  ` (${[item.brand, item.variant, item.size_variant].filter(Boolean).join(" · ")})`}
              </div>
            ))}
          </div>
        )}
        <div className="confirmation-actions">
          <a
            className="button hero-button"
            href={SHOP_DIRECTIONS_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            Get directions
          </a>
          <Link className="secondary-button" href="/">Back to menu</Link>
        </div>
      </div>
    </main>
  );
}
