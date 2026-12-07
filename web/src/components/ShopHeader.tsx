"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "@/components/CartProvider";
import type { CustomerProfile } from "@/lib/types";
import { InstallAppButton } from "@/components/InstallAppButton";

export function ShopHeader({ customer }: { customer: CustomerProfile | null }) {
  const router = useRouter();
  const { clearCart, itemCount, hydrated } = useCart();
  const [signingOut, setSigningOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function signOut() {
    setSigningOut(true);
    setErrorMessage("");
    try {
      const response = await fetch("/api/customer/session", { method: "DELETE" });
      if (!response.ok) throw new Error("Could not sign out. Please try again.");
      clearCart();
      router.replace("/signin");
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not sign out. Please try again.",
      );
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" href="/" aria-label="Sri Samardh home">
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>
            <strong>Sri Samardh</strong>
            <small>TEA · BAKERY · MORE</small>
          </span>
        </Link>
        <nav className="header-nav" aria-label="Main navigation">
          {customer ? (
            <>
              <Link href="/#menu">Menu</Link>
              <InstallAppButton />
              <details className="account-menu">
                <summary className="account-menu-trigger">
                  {customer.full_name.split(" ")[0]}
                </summary>
                <div className="account-menu-options">
                  <Link href="/account">My account</Link>
                  <button
                    className="header-action"
                    type="button"
                    onClick={() => void signOut()}
                    disabled={signingOut}
                  >
                    {signingOut ? "Signing out…" : "Sign out"}
                  </button>
                </div>
              </details>
              <Link className="cart-link" href="/cart">
                Cart <span className="cart-count">{hydrated ? itemCount : 0}</span>
              </Link>
            </>
          ) : (
            <>
              <Link href="/signin">Sign in</Link>
              <Link href="/signup">Create account</Link>
            </>
          )}
        </nav>
      </div>
      {errorMessage && <p className="header-error" role="alert">{errorMessage}</p>}
    </header>
  );
}
