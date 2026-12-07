"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import type { Category, Product } from "@/lib/types";

type AccessState = "loading" | "signed_out" | "checking" | "forbidden" | "error" | "admin";
type OrderStatus =
  | "new"
  | "accepted"
  | "ready_for_pickup"
  | "picked_up"
  | "cancelled";

type AdminOrder = {
  id: string;
  customer_name: string;
  email: string | null;
  phone: string;
  notes: string | null;
  status: OrderStatus;
  payment_method:
    | "cash_at_pickup"
    | "upi_at_pickup"
    | "cash_on_delivery"
    | "upi_on_delivery";
  total: number;
  created_at: string;
  order_items: {
    id: string;
    product_name: string;
    brand: string;
    variant: string;
    size_variant: string;
    quantity: number;
    unit_price: number;
  }[];
};

type ProductDraft = {
  name: string;
  price: string;
  size_variant: string;
  in_stock: boolean;
};

type DashboardData = {
  categories: Category[];
  products: Product[];
  orders: AdminOrder[];
  ordersToday: number;
  pickupSalesToday: number;
};

const orderStatuses: { value: OrderStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "accepted", label: "Accepted" },
  { value: "ready_for_pickup", label: "Ready for pickup" },
  { value: "picked_up", label: "Picked up" },
  { value: "cancelled", label: "Cancelled" },
];

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

async function adminRequest(method: string, body?: unknown) {
  const response = await fetch("/api/admin/data", {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result: unknown = await response.json();
  if (!response.ok) {
    const message =
      result && typeof result === "object" && "error" in result &&
      typeof result.error === "string"
        ? result.error
        : "The admin request failed.";
    throw new Error(message);
  }
  return result;
}

function playOrderAlert(context: AudioContext) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = 740;
  gain.gain.setValueAtTime(0.001, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.38);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.4);
}

export function AdminDashboard() {
  const [access, setAccess] = useState<AccessState>("loading");
  const [authMessage, setAuthMessage] = useState("");
  const [authError, setAuthError] = useState("");
  const [password, setPassword] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [ordersToday, setOrdersToday] = useState(0);
  const [pickupSalesToday, setPickupSalesToday] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, ProductDraft>>({});
  const [dataError, setDataError] = useState("");
  const [productMessage, setProductMessage] = useState("");
  const [loadingData, setLoadingData] = useState(false);
  const [savingProduct, setSavingProduct] = useState<string | null>(null);
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [newOrderAlert, setNewOrderAlert] = useState(false);
  const audioContext = useRef<AudioContext | null>(null);
  const soundEnabledRef = useRef(false);
  const previousOrderIds = useRef<Set<string>>(new Set());
  const dashboardLoaded = useRef(false);
  const refreshDashboard = useRef<() => Promise<void>>(async () => {});

  useEffect(() => () => {
    soundEnabledRef.current = false;
    void audioContext.current?.close();
  }, []);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const response = await fetch("/api/admin/session");
        const result: unknown = await response.json();
        if (!response.ok) {
          throw new Error("Could not check the local admin session.");
        }
        if (!active) return;
        const authenticated =
          result && typeof result === "object" && "authenticated" in result &&
          result.authenticated === true;
        setAccess(authenticated ? "admin" : "signed_out");
      } catch (error) {
        if (!active) return;
        setAuthError(errorText(error));
        setAccess("error");
      }
    }

    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (access !== "admin") return;
    let active = true;

    async function loadDashboard() {
      if (!dashboardLoaded.current) setLoadingData(true);
      setDataError("");
      try {
        const result = await adminRequest("GET") as DashboardData;
        if (!active) return;
        const orderIds = new Set(result.orders.map((order) => order.id));
        if (
          dashboardLoaded.current &&
          result.orders.some((order) => !previousOrderIds.current.has(order.id))
        ) {
          setNewOrderAlert(true);
          if (soundEnabledRef.current && audioContext.current) {
            try {
              playOrderAlert(audioContext.current);
            } catch (error) {
              console.error("Could not play the new-order alert.", error);
            }
          }
        }
        previousOrderIds.current = orderIds;
        dashboardLoaded.current = true;
        setCategories(result.categories);
        setProducts(result.products);
        setOrders(result.orders);
        setOrdersToday(result.ordersToday);
        setPickupSalesToday(result.pickupSalesToday);
        setDataError("");
      } catch (error) {
        if (active) setDataError(errorText(error));
      } finally {
        if (active) setLoadingData(false);
      }
    }

    refreshDashboard.current = loadDashboard;
    void loadDashboard();
    const timer = window.setInterval(() => void loadDashboard(), 15_000);

    return () => {
      active = false;
      window.clearInterval(timer);
      refreshDashboard.current = async () => {};
    };
  }, [access]);

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError("");
    setAuthMessage("");
    setAccess("checking");
    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          result && typeof result === "object" && "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "Admin sign-in failed.";
        throw new Error(message);
      }
      setPassword("");
      setAccess("admin");
    } catch (error) {
      setAuthError(errorText(error));
      setAccess("signed_out");
    }
  }

  async function handleSignOut() {
    try {
      const response = await fetch("/api/admin/session", { method: "DELETE" });
      if (!response.ok) throw new Error("Could not sign out.");
      setAccess("signed_out");
      previousOrderIds.current.clear();
      dashboardLoaded.current = false;
      setProducts([]);
      setOrders([]);
      setOrdersToday(0);
      setPickupSalesToday(0);
    } catch (error) {
      setAuthError(errorText(error));
    }
  }

  async function toggleSound() {
    if (soundEnabledRef.current) {
      soundEnabledRef.current = false;
      setSoundEnabled(false);
      setNewOrderAlert(false);
      return;
    }

    try {
      const context = new window.AudioContext();
      await context.resume();
      audioContext.current?.close();
      audioContext.current = context;
      soundEnabledRef.current = true;
      setSoundEnabled(true);
      setNewOrderAlert(false);
    } catch (error) {
      setDataError(`Could not enable sound alerts: ${errorText(error)}`);
    }
  }

  async function changeOrderStatus(orderId: string, status: OrderStatus) {
    setDataError("");
    try {
      await adminRequest("PATCH", { action: "status", orderId, status });
      await adminRequest("GET").then((result) => {
        const dashboard = result as DashboardData;
        setOrders(dashboard.orders);
        setOrdersToday(dashboard.ordersToday);
        setPickupSalesToday(dashboard.pickupSalesToday);
      });
    } catch (error) {
      setDataError(errorText(error));
    }
  }

  function getDraft(product: Product): ProductDraft {
    return drafts[product.id] ?? {
      name: product.name,
      price: product.price === null ? "" : String(product.price),
      size_variant: product.size_variant,
      in_stock: product.in_stock,
    };
  }

  function updateDraft(productId: string, patch: Partial<ProductDraft>) {
    const product = products.find((entry) => entry.id === productId);
    if (!product) return;
    setDrafts((current) => ({
      ...current,
      [productId]: { ...getDraft(product), ...current[productId], ...patch },
    }));
  }

  async function saveProduct(product: Product) {
    const draft = getDraft(product);
    const parsedPrice = draft.price.trim() === "" ? null : Number(draft.price);
    if (!draft.name.trim()) {
      setDataError("Product name cannot be empty.");
      return;
    }
    if (parsedPrice !== null && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
      setDataError("Enter a valid product price.");
      return;
    }
    if (draft.in_stock && parsedPrice === null) {
      setDataError("Set a price before marking a product in stock.");
      return;
    }

    setSavingProduct(product.id);
    setDataError("");
    setProductMessage("");
    try {
      await adminRequest("PATCH", {
        action: "product",
        productId: product.id,
        name: draft.name.trim(),
        price: parsedPrice,
        size_variant: draft.size_variant.trim(),
        in_stock: draft.in_stock,
      });
      setDrafts((current) => {
        const next = { ...current };
        delete next[product.id];
        return next;
      });
      const dashboard = await adminRequest("GET") as DashboardData;
      setProducts(dashboard.products);
      setProductMessage(`${draft.name.trim()} saved.`);
    } catch (error) {
      setDataError(errorText(error));
    } finally {
      setSavingProduct(null);
    }
  }

  async function deleteProduct(product: Product) {
    if (!window.confirm(`Delete ${product.name}? Existing order history will be retained.`)) return;
    setDataError("");
    setProductMessage("");
    try {
      await adminRequest("DELETE", { productId: product.id });
      const dashboard = await adminRequest("GET") as DashboardData;
      setProducts(dashboard.products);
      setProductMessage(`${product.name} deleted.`);
    } catch (error) {
      setDataError(errorText(error));
    }
  }

  async function createProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = String(formData.get("name") ?? "").trim();
    const priceText = String(formData.get("price") ?? "").trim();
    const categoryId = String(formData.get("category_id") ?? "");
    const price = priceText ? Number(priceText) : null;
    if (!name || !categoryId) {
      setDataError("Enter a product name and choose a category.");
      return;
    }
    if (price !== null && (!Number.isFinite(price) || price < 0)) {
      setDataError("Enter a valid product price.");
      return;
    }

    setCreatingProduct(true);
    setDataError("");
    setProductMessage("");
    try {
      await adminRequest("POST", {
        name,
        category_id: categoryId,
        price,
        size_variant: String(formData.get("size_variant") ?? "").trim(),
        unit: String(formData.get("unit") ?? "piece").trim() || "piece",
        description: String(formData.get("description") ?? "").trim() || null,
        in_stock: false,
        is_signature: false,
        synonyms: [],
      });
      form.reset();
      const dashboard = await adminRequest("GET") as DashboardData;
      setProducts(dashboard.products);
      setProductMessage(`${name} added. Set stock status before accepting orders.`);
    } catch (error) {
      setDataError(errorText(error));
    } finally {
      setCreatingProduct(false);
    }
  }

  const newOrders = orders.filter((order) => order.status === "new").length;
  const adminHeaderDate = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "full",
    timeZone: "Asia/Kolkata",
  }).format(new Date());

  if (access !== "admin") {
    return (
      <main className="content-section admin-login-wrap">
        <section className="admin-login-card">
          <p className="eyebrow">SRI SAMARDH · SHOP OWNER</p>
          <h1>Admin sign in</h1>
          {access === "loading" || access === "checking" ? (
            <p className="muted-copy">Checking your secure shop account…</p>
          ) : access === "forbidden" ? (
            <p className="form-error" role="alert">{authMessage}</p>
          ) : access === "error" ? (
            <div>
              <p className="form-error" role="alert">{authError}</p>
              <p className="notice">Check the local admin settings in web/.env.local.</p>
            </div>
          ) : (
            <form className="admin-login-form" onSubmit={handleSignIn}>
              <label className="field-label">
                Password
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </label>
              {authError && <p className="form-error" role="alert">{authError}</p>}
              <button className="button wide-button" type="submit">Sign in</button>
              {authMessage && <p className="form-error" role="alert">{authMessage}</p>}
            </form>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className="admin-page">
      <div className="admin-topline">
        <div>
          <p className="eyebrow">SRI SAMARDH · OWNER DASHBOARD</p>
          <h1>Shop at a glance</h1>
          <p className="muted-copy">{adminHeaderDate}</p>
        </div>
        <div className="admin-top-actions">
          <button
            className="secondary-button"
            type="button"
            onClick={() => {
              setNewOrderAlert(false);
              void refreshDashboard.current();
            }}
          >
            Refresh orders
          </button>
          <button
            className="secondary-button"
            type="button"
            onClick={toggleSound}
            aria-pressed={soundEnabled}
          >
            {soundEnabled ? "Sound alerts on" : "Enable sound alerts"}
          </button>
          <button className="text-button" type="button" onClick={handleSignOut}>Sign out</button>
        </div>
      </div>

      {newOrderAlert && (
        <div className="admin-alert" role="status">
          A new order just arrived.
          <button className="text-button" type="button" onClick={() => setNewOrderAlert(false)}>Dismiss</button>
        </div>
      )}
      {dataError && <p className="form-error admin-message" role="alert">{dataError}</p>}
      {productMessage && <p className="admin-success" role="status">{productMessage}</p>}

      <section className="admin-metrics" aria-label="Today's sales summary">
        <article className="admin-metric">
          <span>Pickup sales today</span>
          <strong>{currency.format(pickupSalesToday)}</strong>
          <small>Based on orders marked picked up · India time</small>
        </article>
        <article className="admin-metric">
          <span>Orders today</span>
          <strong>{ordersToday}</strong>
          <small>New orders waiting: {newOrders}</small>
        </article>
        <article className="admin-metric">
          <span>Products listed</span>
          <strong>{products.length}</strong>
          <small>Update stock and price before order-taking</small>
        </article>
      </section>

      <section className="admin-section">
        <div className="admin-section-heading">
          <div>
            <p className="eyebrow">LIVE ORDER QUEUE</p>
            <h2>Pickup queue</h2>
            <p className="muted-copy">Oldest active orders appear first.</p>
          </div>
          <span className="admin-live"><span /> Auto-refresh</span>
        </div>
        {loadingData && orders.length === 0 ? (
          <p className="muted-copy">Loading pickup orders…</p>
        ) : orders.length === 0 ? (
          <div className="admin-empty">No submitted pickup orders are waiting.</div>
        ) : (
          <div className="admin-order-list">
            {orders.map((order) => (
              <article className="admin-order" key={order.id}>
                <div className="admin-order-heading">
                  <div>
                    <strong>{order.customer_name}</strong>
                    {order.email ? (
                      <a href={`mailto:${order.email}`} className="admin-phone">{order.email}</a>
                    ) : (
                      <span className="admin-phone">No email on this older order</span>
                    )}
                    <a href={`tel:${order.phone}`} className="admin-phone">{order.phone}</a>
                  </div>
                  <strong>{currency.format(Number(order.total))}</strong>
                </div>
                <div className="admin-order-details">
                  <p>
                    {order.order_items.map((item) => {
                      const variant = [item.brand, item.variant, item.size_variant]
                        .filter(Boolean)
                        .join(" · ");
                      return `${item.quantity} × ${item.product_name}${variant ? ` (${variant})` : ""}`;
                    }).join("  ·  ")}
                  </p>
                  {order.notes && <p>Note: {order.notes}</p>}
                  <small>
                    {new Intl.DateTimeFormat("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Asia/Kolkata",
                    }).format(new Date(order.created_at))}
                    {" · "}
                    {order.payment_method === "upi_at_pickup"
                      ? "UPI at store"
                      : order.payment_method === "cash_at_pickup"
                        ? "Cash at store"
                        : order.payment_method === "upi_on_delivery"
                          ? "UPI on delivery (legacy)"
                          : "Cash on delivery (legacy)"}
                  </small>
                </div>
                <label className="admin-status-label">
                  Order status
                  <select
                    value={order.status}
                    onChange={(event) => {
                      const status = orderStatuses.find(
                        (entry) => entry.value === event.target.value,
                      );
                      if (status) void changeOrderStatus(order.id, status.value);
                    }}
                  >
                    {orderStatuses.map((status) => (
                      <option key={status.value} value={status.value}>{status.label}</option>
                    ))}
                  </select>
                </label>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="admin-section">
        <div className="admin-section-heading">
          <div>
            <p className="eyebrow">MENU & INVENTORY</p>
            <h2>Products</h2>
          </div>
        </div>

        <form className="admin-add-product" onSubmit={createProduct}>
          <h3>Add a product</h3>
          <div className="admin-add-grid">
            <label className="field-label">
              Name
              <input name="name" required maxLength={120} />
            </label>
            <label className="field-label">
              Category
              <select name="category_id" required defaultValue="">
                <option value="" disabled>Choose a category</option>
                {categories.map((category) => (
                  <option value={category.id} key={category.id}>{category.name}</option>
                ))}
              </select>
            </label>
            <label className="field-label">
              Price (₹)
              <input name="price" type="number" min="0" step="0.01" />
            </label>
            <label className="field-label">
              Variant / size
              <input name="size_variant" maxLength={80} placeholder="e.g. 200 ml" />
            </label>
            <label className="field-label">
              Unit
              <input name="unit" maxLength={40} defaultValue="piece" />
            </label>
            <label className="field-label admin-add-description">
              Description
              <input name="description" maxLength={500} />
            </label>
          </div>
          <button className="button" type="submit" disabled={creatingProduct || categories.length === 0}>
            {creatingProduct ? "Adding…" : "Add product"}
          </button>
          <p className="notice">New items start out of stock. Set a confirmed price and stock status before selling.</p>
        </form>

        {loadingData && products.length === 0 ? (
          <p className="muted-copy">Loading product catalog…</p>
        ) : (
          <div className="admin-product-list">
            {products.map((product) => {
              const draft = getDraft(product);
              const categoryName = categories.find((category) => category.id === product.category_id)?.name ?? "Category";
              return (
                <article className="admin-product-row" key={product.id}>
                  <div className="admin-product-title">
                    <strong>{product.name}</strong>
                    <small>
                      {[categoryName, product.brand, product.variant, product.unit]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </div>
                  <label className="field-label">
                    Name
                    <input
                      value={draft.name}
                      maxLength={120}
                      onChange={(event) => updateDraft(product.id, { name: event.target.value })}
                    />
                  </label>
                  <label className="field-label">
                    Variant
                    <input
                      value={draft.size_variant}
                      maxLength={80}
                      onChange={(event) => updateDraft(product.id, { size_variant: event.target.value })}
                    />
                  </label>
                  <label className="field-label">
                    Price (₹)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={draft.price}
                      onChange={(event) => updateDraft(product.id, { price: event.target.value })}
                    />
                  </label>
                  <label className="admin-stock-toggle">
                    <input
                      type="checkbox"
                      checked={draft.in_stock}
                      onChange={(event) => updateDraft(product.id, { in_stock: event.target.checked })}
                    />
                    In stock
                  </label>
                  <div className="admin-product-actions">
                    <button
                      className="button button-small"
                      type="button"
                      disabled={savingProduct === product.id}
                      onClick={() => void saveProduct(product)}
                    >
                      {savingProduct === product.id ? "Saving…" : "Save"}
                    </button>
                    <button className="text-button remove-button" type="button" onClick={() => void deleteProduct(product)}>
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
