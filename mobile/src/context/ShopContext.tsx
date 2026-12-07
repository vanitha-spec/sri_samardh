import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { copy, type Language } from "../lib/i18n";
import { getSupabase } from "../lib/supabase";
import type {
  CartLine,
  Category,
  ChatMessage,
  Product,
} from "../lib/types";

type PaymentMethod = "cash_at_pickup" | "upi_at_pickup";
type Receipt = {
  id: string;
  name: string;
  paymentMethod: PaymentMethod;
  total: number;
  items: CartLine[];
};
type CheckoutDetails = {
  customerName: string;
  email: string;
  phone: string;
  notes: string;
  paymentMethod: PaymentMethod;
};
type ChatResponse = {
  reply?: string;
  error?: string;
  cartActions?: { product: Product; quantity: number }[];
};

type ShopContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  text: (typeof copy)[Language];
  categories: Category[];
  products: Product[];
  catalogLoading: boolean;
  catalogError: string;
  refreshCatalog: () => Promise<void>;
  cart: CartLine[];
  cartReady: boolean;
  itemCount: number;
  total: number;
  addProduct: (product: Product, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  receipt: Receipt | null;
  clearReceipt: () => void;
  placeOrder: (details: CheckoutDetails) => Promise<Receipt>;
  chatMessages: ChatMessage[];
  chatReady: boolean;
  chatBusy: boolean;
  chatError: string;
  sendChat: (message: string) => Promise<void>;
};

const CART_KEY = "sri-samardh-mobile-cart-v1";
const CHAT_KEY = "sri-samardh-mobile-chat-v1";
const RECEIPT_KEY = "sri-samardh-mobile-receipt-v1";
const ShopContext = createContext<ShopContextValue | null>(null);

function isCartLine(value: unknown): value is CartLine {
  if (!value || typeof value !== "object") return false;
  const line = value as Record<string, unknown>;
  return (
    typeof line.id === "string" &&
    typeof line.name === "string" &&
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

function createMessage(role: ChatMessage["role"], text: string): ChatMessage {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    role,
    text,
  };
}

function isReceipt(value: unknown): value is Receipt {
  if (!value || typeof value !== "object") return false;
  const receipt = value as Record<string, unknown>;
  return (
    typeof receipt.id === "string" &&
    typeof receipt.name === "string" &&
    (receipt.paymentMethod === "cash_at_pickup" ||
      receipt.paymentMethod === "upi_at_pickup") &&
    typeof receipt.total === "number" &&
    Number.isFinite(receipt.total) &&
    Array.isArray(receipt.items) &&
    receipt.items.every(isCartLine)
  );
}

export function ShopProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartReady, setCartReady] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatReady, setChatReady] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState("");

  const total = useMemo(
    () => cart.reduce((sum, line) => sum + line.price * line.quantity, 0),
    [cart],
  );
  const itemCount = useMemo(
    () => cart.reduce((count, line) => count + line.quantity, 0),
    [cart],
  );

  const loadCatalog = useCallback(async () => {
    try {
      const supabase = await Promise.resolve().then(getSupabase);
      const [categoryResult, productResult] = await Promise.all([
        supabase
          .from("categories")
          .select("id,name,slug,description,sort_order")
          .order("sort_order"),
        supabase.from("products").select("*").order("name"),
      ]);
      if (categoryResult.error) throw categoryResult.error;
      if (productResult.error) throw productResult.error;
      setCategories(categoryResult.data ?? []);
      setProducts(productResult.data ?? []);
      setCatalogError("");
    } catch (error) {
      console.error("Could not load the Sri Samardh menu.", error);
      setCatalogError(
        error instanceof Error ? error.message : "The menu could not be loaded.",
      );
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError("");
    await loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    void Promise.resolve().then(loadCatalog);
  }, [loadCatalog]);

  useEffect(() => {
    let active = true;
    async function restoreCart() {
      try {
        const saved = await AsyncStorage.getItem(CART_KEY);
        if (!saved) return;
        const parsed: unknown = JSON.parse(saved);
        if (active && Array.isArray(parsed)) {
          setCart(parsed.filter(isCartLine));
        }
      } catch (error) {
        console.error("Could not restore the saved cart.", error);
      } finally {
        if (active) setCartReady(true);
      }
    }
    void restoreCart();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!cartReady) return;
    AsyncStorage.setItem(CART_KEY, JSON.stringify(cart)).catch((error: unknown) => {
      console.error("Could not save the cart on this device.", error);
    });
  }, [cart, cartReady]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(RECEIPT_KEY)
      .then((saved) => {
        if (!saved) return;
        const parsed: unknown = JSON.parse(saved);
        if (active && isReceipt(parsed)) setReceipt(parsed);
      })
      .catch((error: unknown) => {
        console.error("Could not restore the last order receipt.", error);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function restoreChat() {
      try {
        const saved = await AsyncStorage.getItem(CHAT_KEY);
        if (!saved) return;
        const parsed: unknown = JSON.parse(saved);
        if (active && Array.isArray(parsed)) {
          setChatMessages(
            parsed.filter(
              (message): message is ChatMessage =>
                !!message &&
                typeof message === "object" &&
                typeof message.id === "string" &&
                (message.role === "user" || message.role === "assistant") &&
                typeof message.text === "string" &&
                message.text.length <= 1200,
            ).slice(-40),
          );
        }
      } catch (error) {
        console.error("Could not restore chat history.", error);
        if (active) setChatError("Chat history could not be restored.");
      } finally {
        if (active) setChatReady(true);
      }
    }
    void restoreChat();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!chatReady) return;
    AsyncStorage.setItem(CHAT_KEY, JSON.stringify(chatMessages)).catch(
      (error: unknown) => {
        console.error("Could not save chat history.", error);
        setChatError("Chat history could not be saved on this device.");
      },
    );
  }, [chatMessages, chatReady]);

  const addProduct = useCallback((product: Product, quantity = 1) => {
    const price = product.price;
    if (!product.in_stock || price === null || quantity < 1) return;
    setCart((current) => {
      const existing = current.find((line) => line.id === product.id);
      if (existing) {
        return current.map((line) =>
          line.id === product.id
            ? { ...line, quantity: Math.min(99, line.quantity + quantity) }
            : line,
        );
      }
      return [
        ...current,
        {
          id: product.id,
          name: product.name,
          price,
          size_variant: product.size_variant,
          unit: product.unit,
          quantity: Math.min(99, quantity),
        },
      ];
    });
    setReceipt(null);
    AsyncStorage.removeItem(RECEIPT_KEY).catch((error: unknown) => {
      console.error("Could not clear the saved order receipt.", error);
    });
  }, []);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    setCart((current) =>
      quantity < 1
        ? current.filter((line) => line.id !== productId)
        : current.map((line) =>
            line.id === productId
              ? { ...line, quantity: Math.min(99, Math.floor(quantity)) }
              : line,
          ),
    );
  }, []);

  const placeOrder = useCallback(
    async (details: CheckoutDetails) => {
      if (cart.length === 0) throw new Error("Your cart is empty.");
      const { data: orderId, error } = await getSupabase().rpc("place_order", {
        p_customer_name: details.customerName.trim(),
        p_email: details.email.trim(),
        p_phone: details.phone.trim(),
        p_items: cart.map((line) => ({
          product_id: line.id,
          quantity: line.quantity,
        })),
        p_notes: details.notes.trim() || null,
        p_payment_method: details.paymentMethod,
      });
      if (error) throw new Error(error.message);
      if (typeof orderId !== "string" || !orderId) {
        throw new Error("The shop did not return an order reference. Contact the shop before retrying.");
      }
      const result: Receipt = {
        id: orderId,
        name: details.customerName.trim(),
        paymentMethod: details.paymentMethod,
        total,
        items: cart,
      };
      setReceipt(result);
      AsyncStorage.setItem(RECEIPT_KEY, JSON.stringify(result)).catch(
        (storageError: unknown) => {
          console.error("Could not save the order receipt on this device.", storageError);
        },
      );
      setCart([]);
      return result;
    },
    [cart, total],
  );

  const sendChat = useCallback(
    async (message: string) => {
      const value = message.trim();
      if (!value || chatBusy) return;
      setChatError("");
      setChatMessages((current) =>
        [...current, createMessage("user", value)].slice(-40),
      );
      setChatBusy(true);
      try {
        const apiBase = process.env.EXPO_PUBLIC_WEB_API_URL?.replace(/\/+$/, "");
        if (!apiBase) {
          throw new Error(
            "Set EXPO_PUBLIC_WEB_API_URL to the deployed website URL to enable chat.",
          );
        }
        const response = await fetch(`${apiBase}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: value }),
        });
        const data = (await response.json()) as ChatResponse;
        if (!response.ok) {
          throw new Error(data.error ?? "The assistant is temporarily unavailable.");
        }
        for (const action of data.cartActions ?? []) {
          const product = products.find((entry) => entry.id === action.product.id);
          if (product?.in_stock && product.price !== null) {
            addProduct(product, action.quantity);
          }
        }
        setChatMessages((current) =>
          [
            ...current,
            createMessage("assistant", data.reply ?? "I could not prepare a reply."),
          ].slice(-40),
        );
      } catch (error) {
        console.error("Chat request failed.", error);
        setChatError(
          error instanceof Error
            ? error.message
            : "The assistant is temporarily unavailable.",
        );
      } finally {
        setChatBusy(false);
      }
    },
    [addProduct, chatBusy, products],
  );

  const clearReceipt = useCallback(() => {
    setReceipt(null);
    AsyncStorage.removeItem(RECEIPT_KEY).catch((error: unknown) => {
      console.error("Could not clear the saved order receipt.", error);
    });
  }, []);

  const value = useMemo<ShopContextValue>(
    () => ({
      language,
      setLanguage,
      text: copy[language],
      categories,
      products,
      catalogLoading,
      catalogError,
      refreshCatalog,
      cart,
      cartReady,
      itemCount,
      total,
      addProduct,
      setQuantity,
      receipt,
      clearReceipt,
      placeOrder,
      chatMessages,
      chatReady,
      chatBusy,
      chatError,
      sendChat,
    }),
    [
      language,
      categories,
      products,
      catalogLoading,
      catalogError,
      refreshCatalog,
      cart,
      cartReady,
      itemCount,
      total,
      addProduct,
      setQuantity,
      receipt,
      clearReceipt,
      placeOrder,
      chatMessages,
      chatReady,
      chatBusy,
      chatError,
      sendChat,
    ],
  );

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop() {
  const context = useContext(ShopContext);
  if (!context) throw new Error("useShop must be used within ShopProvider.");
  return context;
}
