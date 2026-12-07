"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { CustomerProfile } from "@/lib/types";

export function AccountEditor({ customer }: { customer: CustomerProfile }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    const formData = new FormData(event.currentTarget);
    setSaving(true);
    try {
      const response = await fetch("/api/customer/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: String(formData.get("fullName") ?? "").trim(),
          phone: String(formData.get("phone") ?? "").trim(),
          address: String(formData.get("address") ?? "").trim(),
        }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          result && typeof result === "object" && "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "We could not update your account.";
        throw new Error(message);
      }
      setMessage("Account details updated.");
      router.refresh();
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "We could not update your account.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="checkout-card account-editor" onSubmit={save}>
      <label className="field-label">
        Name
        <input name="fullName" defaultValue={customer.full_name} required maxLength={120} />
      </label>
      <label className="field-label">
        Email
        <input value={customer.email} readOnly />
      </label>
      <label className="field-label">
        Phone number
        <input
          name="phone"
          type="tel"
          inputMode="tel"
          defaultValue={customer.phone}
          required
          maxLength={18}
        />
      </label>
      <label className="field-label">
        Address
        <textarea
          name="address"
          defaultValue={customer.address}
          required
          minLength={5}
          maxLength={500}
        />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p className="form-success" role="status">{message}</p>}
      <button className="button wide-button" type="submit" disabled={saving}>
        {saving ? "Saving…" : "Save account details"}
      </button>
    </form>
  );
}
