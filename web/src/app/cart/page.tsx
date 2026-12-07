"use client";

import Link from "next/link";
import { useCart } from "@/components/CartProvider";

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export default function CartPage() {
  const { lines, itemCount, total, hydrated, setQuantity, removeItem } = useCart();

  if (!hydrated) {
    return <main className="content-section"><p>Loading your cart…</p></main>;
  }

  return (
    <main className="content-section">
      <p className="eyebrow">YOUR SRI SAMARDH ORDER</p>
      <h1>Your cart</h1>
      {lines.length === 0 ? (
        <div className="empty-state">
          <span aria-hidden="true">🛍️</span>
          <p>Your cart is waiting for something tasty.</p>
          <Link className="button hero-button" href="/#menu">Browse the menu</Link>
        </div>
      ) : (
        <div className="cart-layout">
          <section className="cart-lines" aria-label="Items in your cart">
            {lines.map((line) => (
              <article className="cart-line" key={line.id}>
                <div>
                  <h2>{line.name}</h2>
                  <p>
                    {[
                      line.brand,
                      line.variant,
                      line.size_variant,
                      ...(line.size_variant.toLocaleLowerCase().includes(line.unit.toLocaleLowerCase())
                        ? []
                        : [line.unit]),
                    ].filter(Boolean).join(" · ")}
                  </p>
                  <p>{money.format(line.price)} each</p>
                </div>
                <div className="quantity-controls" aria-label={`Quantity for ${line.name}`}>
                  <button
                    type="button"
                    onClick={() => setQuantity(line.id, line.quantity - 1)}
                    aria-label={`Remove one ${line.name}`}
                  >
                    −
                  </button>
                  <span>{line.quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity(line.id, line.quantity + 1)}
                    aria-label={`Add one ${line.name}`}
                  >
                    +
                  </button>
                </div>
                <button
                  className="text-button remove-button"
                  type="button"
                  onClick={() => removeItem(line.id)}
                >
                  Remove
                </button>
              </article>
            ))}
          </section>
          <aside className="summary-card">
            <h2>Order summary</h2>
            <div className="summary-row">
              <span>Items ({itemCount})</span><span>{money.format(total)}</span>
            </div>
            <div className="summary-row summary-total">
              <span>Estimated total</span><span>{money.format(total)}</span>
            </div>
            <p className="notice">
              Your cart stays on this device until you submit it. Place a pickup order so
              the shop can see your items, prepare them, and have them ready before you visit.
            </p>
            <Link className="button wide-button" href="/checkout">Continue to pickup order</Link>
          </aside>
        </div>
      )}
    </main>
  );
}
