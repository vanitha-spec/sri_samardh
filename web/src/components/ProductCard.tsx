"use client";

import { useCart } from "@/components/CartProvider";
import type { Product } from "@/lib/types";

const categoryEmojis: Record<string, string> = {
  "Hot Drinks": "☕",
  Biscuits: "🍪",
  "Chips & Snacks": "🥨",
  Bakery: "🥐",
  Sweets: "🍬",
  Chocolates: "🍫",
  "Loose Chocolates": "🍭",
  "Cool Drinks": "🥤",
  "Cool Drinks & Water": "🥤",
  Water: "💧",
  "Ice Cream": "🍦",
  "Dairy & Frozen": "🍦",
  "Mouth Fresheners & Gums": "🍃",
  Household: "🏠",
};

export function ProductCard({
  product,
  categoryName,
}: {
  product: Product;
  categoryName: string;
}) {
  const { addItem } = useCart();
  const canOrder = product.in_stock && product.price !== null;

  return (
    <article className="product-card">
      <div className="product-art" aria-hidden="true">
        {categoryEmojis[categoryName] ?? "🛍️"}
      </div>
      <div className="product-info">
        <div className="product-meta">
          {product.is_signature && <span className="signature-tag">Signature</span>}
          <span className={`stock-tag ${canOrder ? "in-stock" : "out-stock"}`}>
            {canOrder ? "Available" : product.in_stock ? "Price updating" : "Unavailable"}
          </span>
        </div>
        <h3>{product.name}</h3>
        <dl className="product-details">
          <div><dt>Category</dt><dd>{categoryName}</dd></div>
          <div><dt>Brand</dt><dd>{product.brand || "Not specified"}</dd></div>
          <div><dt>Variant</dt><dd>{product.variant || "Not specified"}</dd></div>
          <div><dt>Pack size</dt><dd>{product.size_variant || "Not specified"}</dd></div>
          <div><dt>Unit</dt><dd>{product.unit || "Not specified"}</dd></div>
        </dl>
        <p className="product-description">
          {product.description || "Product details from the shop catalog."}
        </p>
        <div className="product-footer">
          <strong className="product-price">
            {product.price === null
              ? "Price to be confirmed"
              : new Intl.NumberFormat("en-IN", {
                  style: "currency",
                  currency: "INR",
                  maximumFractionDigits: 2,
                }).format(product.price)}
          </strong>
          <button
            className="button button-small"
            type="button"
            onClick={() => addItem(product)}
            disabled={!canOrder}
            aria-label={`Add ${product.name} to cart`}
          >
            Add
          </button>
        </div>
      </div>
    </article>
  );
}
