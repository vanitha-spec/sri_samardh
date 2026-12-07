"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type AuthMode = "signin" | "signup";

export function CustomerAuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const signingUp = mode === "signup";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    const formData = new FormData(event.currentTarget);
    const body = Object.fromEntries(formData.entries());

    setSubmitting(true);
    try {
      const response = await fetch(`/api/customer/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          result && typeof result === "object" && "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "Your request could not be completed. Please try again.";
        throw new Error(message);
      }
      router.replace("/");
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Your request could not be completed.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="content-section auth-section">
      <div className="auth-card">
        <p className="eyebrow">{signingUp ? "JOIN SRI SAMARDH" : "WELCOME BACK"}</p>
        <h1>{signingUp ? "Create your account" : "Sign in to continue"}</h1>
        <p className="muted-copy">
          {signingUp
            ? "Save your contact details and browse the available menu after signing up."
            : "Sign in to see the current menu and build your cart."}
        </p>
        <form className="checkout-card auth-form" onSubmit={submit}>
          {signingUp && (
            <>
              <label className="field-label">
                Full name
                <input
                  name="fullName"
                  autoComplete="name"
                  required
                  minLength={1}
                  maxLength={120}
                />
              </label>
              <label className="field-label">
                Phone number
                <input
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  required
                  maxLength={18}
                />
              </label>
              <label className="field-label">
                Address
                <textarea
                  name="address"
                  autoComplete="street-address"
                  required
                  minLength={5}
                  maxLength={500}
                />
              </label>
            </>
          )}
          <label className="field-label">
            Email address
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
            />
          </label>
          <label className="field-label">
            Password
            <input
              name="password"
              type="password"
              autoComplete={signingUp ? "new-password" : "current-password"}
              required
              minLength={signingUp ? 8 : 1}
              maxLength={256}
            />
          </label>
          {signingUp && (
            <label className="field-label">
              Confirm password
              <input
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={256}
              />
            </label>
          )}
          {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
          <button className="button wide-button" type="submit" disabled={submitting}>
            {submitting
              ? signingUp ? "Creating account…" : "Signing in…"
              : signingUp ? "Create account" : "Sign in"}
          </button>
        </form>
        <p className="auth-switch">
          {signingUp ? "Already have an account?" : "New to Sri Samardh?"}{" "}
          <Link href={signingUp ? "/signin" : "/signup"}>
            {signingUp ? "Sign in" : "Create an account"}
          </Link>
        </p>
        <p className="notice">
          Accounts are stored in this shop&apos;s local database. Passwords are securely
          hashed; email verification is not configured.
        </p>
      </div>
    </main>
  );
}
