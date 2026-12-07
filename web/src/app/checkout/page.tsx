"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useCart } from "@/components/CartProvider";
import { useCustomer } from "@/components/CustomerProvider";
import type { OrderReceipt } from "@/lib/types";

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export default function CheckoutPage() {
  const router = useRouter();
  const customer = useCustomer();
  const { lines, total, hydrated, clearCart } = useCart();
  const [paymentMethod, setPaymentMethod] =
    useState<OrderReceipt["paymentMethod"]>("cash_at_pickup");
  const [errorMessage, setErrorMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");

    if (lines.length === 0) {
      setErrorMessage("Your cart is empty. Add items before placing an order.");
      return;
    }
    if (!customer) {
      setErrorMessage("Please sign in again before placing your order.");
      return;
    }

    const formData = new FormData(event.currentTarget);
    const notes = String(formData.get("notes") ?? "").trim();

    setSubmitting(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: lines.map((line) => ({ id: line.id, quantity: line.quantity })),
          notes: notes || null,
          paymentMethod,
        }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          result && typeof result === "object" && "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "We could not submit your pickup order. Please try again.";
        throw new Error(message);
      }
      if (
        !result ||
        typeof result !== "object" ||
        !("id" in result) ||
        typeof result.id !== "string" ||
        !result.id ||
        !("items" in result) ||
        !Array.isArray(result.items)
      ) {
        throw new Error("The shop did not return an order reference. Please contact the shop before retrying.");
      }

      const receipt: OrderReceipt = {
        id: result.id,
        customerName: customer.full_name,
        paymentMethod,
        items: result.items as OrderReceipt["items"],
      };
      try {
        window.localStorage.setItem(`sri-samardh-receipt:${result.id}`, JSON.stringify(receipt));
      } catch (storageError) {
        console.error("Could not save the order receipt on this device.", storageError);
      }
      clearCart();
      router.push(`/order-confirmation/${encodeURIComponent(result.id)}`);
    } catch (error) {
      console.error("Order submission failed.", error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "We could not submit your order. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!hydrated) {
    return <main className="content-section"><p>Loading checkout…</p></main>;
  }

  if (lines.length === 0) {
    return (
      <main className="content-section">
        <p className="eyebrow">CHECKOUT</p>
        <h1>Your cart is empty</h1>
        <p className="muted-copy">Add a few favourites before checking out.</p>
        <Link className="button hero-button" href="/#menu">Browse the menu</Link>
      </main>
    );
  }

  return (
    <main className="content-section">
      <p className="eyebrow">PICKUP PRE-ORDER</p>
      <h1>Place a pickup order</h1>
      <p className="muted-copy">
        Submit your basket before visiting. The shop will prepare it for collection;
        pay at the store when you pick it up.
      </p>
      <div className="checkout-grid">
        <form className="checkout-card" onSubmit={submitOrder}>
          <div className="customer-contact">
            <h2>Pickup contact</h2>
            <p>{customer?.full_name}</p>
            <p>{customer?.email}</p>
            <p>{customer?.phone}</p>
            <Link href="/account">Manage account details</Link>
          </div>
          <label className="field-label">
            Pickup note <span className="muted-copy">(optional)</span>
            <textarea name="notes" maxLength={1000} />
          </label>
          <fieldset className="field-label" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend>Pay when you collect</legend>
            <div className="payment-options">
              <label className="payment-option">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="cash_at_pickup"
                  checked={paymentMethod === "cash_at_pickup"}
                  onChange={() => setPaymentMethod("cash_at_pickup")}
                />
                Cash
              </label>
              <label className="payment-option">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="upi_at_pickup"
                  checked={paymentMethod === "upi_at_pickup"}
                  onChange={() => setPaymentMethod("upi_at_pickup")}
                />
                UPI
              </label>
            </div>
          </fieldset>
          {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
          <button className="button wide-button" type="submit" disabled={submitting}>
            {submitting ? "Sending your pickup order…" : "Place pickup order"}
          </button>
          <p className="notice">
            No online payment is taken. The shop will confirm your items and mark the order
            ready for pickup.
          </p>
          <p className="notice">
            Your name, email, and phone are visible only to the shop and help staff identify
            and prepare your order.
          </p>
        </form>

        <aside className="summary-card">
          <h2>Your items</h2>
          <div className="summary-row">
            <span>Total items</span><span>{lines.reduce((count, line) => count + line.quantity, 0)}</span>
          </div>
          {lines.map((line) => (
            <div className="summary-row" key={line.id}>
              <span>
                {line.quantity} × {line.name}
                {[line.brand, line.variant, line.size_variant].filter(Boolean).length > 0 &&
                  ` (${[line.brand, line.variant, line.size_variant].filter(Boolean).join(" · ")})`}
              </span>
              <span>{money.format(line.price * line.quantity)}</span>
            </div>
          ))}
          <div className="summary-row summary-total">
            <span>Estimated total</span><span>{money.format(total)}</span>
          </div>
          <p className="notice">
            This is an estimate based on listed prices. The shop confirms availability and
            the final total before preparing your pickup order.
          </p>
        </aside>
      </div>
    </main>
  );
}
