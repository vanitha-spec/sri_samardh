"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { useCart } from "@/components/CartProvider";
import type { Product } from "@/lib/types";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
};

type CartAction = { product: Product; quantity: number };
type ChatReply = {
  reply: string;
  error?: string;
  cartActions: CartAction[];
  showCategories: boolean;
};

const HISTORY_KEY = "sri-samardh-chat-history-v1";
const PRIVACY_NOTICE =
  "For your privacy, please don’t send phone numbers, email addresses, payment details, or passwords in chat. Use the secure checkout form instead.";
const emptyMessages: ChatMessage[] = [];
let messages = emptyMessages;
let historyLoaded = false;
const listeners = new Set<() => void>();

function limitAssistantReply(value: string) {
  const maxLineLength = /[\u0900-\u0D7F]/u.test(value) ? 22 : 36;
  const lines: string[] = [];

  for (const paragraph of value.split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.trim().split(/\s+/).filter(Boolean)) {
      if (word.length > maxLineLength) {
        if (line) lines.push(line);
        line = "";
        for (let index = 0; index < word.length; index += maxLineLength) {
          lines.push(word.slice(index, index + maxLineLength));
        }
      } else if (line && line.length + word.length + 1 > maxLineLength) {
        lines.push(line);
        line = word;
      } else {
        line = line ? `${line} ${word}` : word;
      }
    }
    if (line) lines.push(line);
  }

  if (lines.length <= 5) return lines.join("\n");
  return [...lines.slice(0, 4), `${lines[4].slice(0, maxLineLength - 1).trimEnd()}…`].join("\n");
}

function isMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== "object") return false;
  const message = value as Record<string, unknown>;
  return (
    typeof message.id === "string" &&
    (message.role === "user" || message.role === "assistant") &&
    typeof message.text === "string" &&
    message.text.length <= 1200
  );
}

function loadHistory() {
  if (typeof window === "undefined" || historyLoaded) return;
  historyLoaded = true;
  try {
    const raw = window.sessionStorage.getItem(HISTORY_KEY);
    if (!raw) return;
    const parsed: unknown = JSON.parse(raw);
    messages = Array.isArray(parsed)
      ? parsed
          .filter(isMessage)
          .slice(-40)
          .map((message) =>
            message.role === "assistant"
              ? { ...message, text: limitAssistantReply(message.text) }
              : message,
          )
      : emptyMessages;
  } catch (error) {
    console.error("Could not restore the chat history.", error);
    messages = emptyMessages;
  }
}

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  loadHistory();
  notifyListeners();
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return messages;
}

function getServerSnapshot() {
  return emptyMessages;
}

function appendMessage(role: ChatMessage["role"], text: string) {
  loadHistory();
  const next = [
    ...messages,
    {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      role,
      text: role === "assistant" ? limitAssistantReply(text) : text,
    },
  ].slice(-40);
  messages = next;
  try {
    window.sessionStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch (error) {
    console.error("Could not save the chat history for this session.", error);
  }
  notifyListeners();
}

function containsSensitiveInput(value: string) {
  return (
    /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/.test(value) ||
    /(?:\+?91[\s().-]?)?[6-9]\d{9}\b/.test(value) ||
    /\b(?:gsk_[\w-]+|sk-[\w-]+|sb_secret_[\w-]+)\b/i.test(value) ||
    /\beyJ[A-Za-z0-9._-]{20,}\b/.test(value) ||
    /\b(?:(?:my|home|personal|delivery|residential)\s+address|street|road|lane|flat|apartment|house no|door no|landmark|(?:my|home)\s+(?:pin|postal) code|password|credit card|debit card)\b|\baddress\s*[:=]|నా చిరునామా|ఇంటి చిరునామా|వీధి|రోడు|ఇంటి నంబర్|ల్యాండ్‌మార్క్|పాస్‌వర్డ్|मेरा पता|घर का पता|गली|सड़क|मकान|फ्लैट|लैंडमार्क|पासवर्ड/i.test(value) ||
    /(?:\d[ -]*?){13,19}/.test(value)
  );
}

function isProduct(value: unknown): value is Product {
  if (!value || typeof value !== "object") return false;
  const product = value as Record<string, unknown>;
  return (
    typeof product.id === "string" &&
    typeof product.name === "string" &&
    typeof product.category_id === "string" &&
    (typeof product.brand === "string" || product.brand === null) &&
    (typeof product.variant === "string" || product.variant === null) &&
    (typeof product.price === "number" || product.price === null) &&
    typeof product.size_variant === "string" &&
    typeof product.unit === "string" &&
    typeof product.in_stock === "boolean" &&
    typeof product.is_signature === "boolean" &&
    (typeof product.description === "string" || product.description === null) &&
    Array.isArray(product.synonyms)
  );
}

function parseChatReply(value: unknown): ChatReply | null {
  if (!value || typeof value !== "object") return null;
  const result = value as Record<string, unknown>;
  if (typeof result.reply !== "string") return null;
  const actions: CartAction[] = [];
  if (Array.isArray(result.cartActions)) {
    for (const action of result.cartActions) {
      if (!action || typeof action !== "object") continue;
      const candidate = action as Record<string, unknown>;
      if (
        isProduct(candidate.product) &&
        typeof candidate.quantity === "number" &&
        Number.isInteger(candidate.quantity) &&
        candidate.quantity >= 1 &&
        candidate.quantity <= 99
      ) {
        actions.push({ product: candidate.product, quantity: candidate.quantity });
      }
    }
  }
  return {
    reply: result.reply,
    error: typeof result.error === "string" ? result.error : undefined,
    cartActions: actions,
    showCategories: result.showCategories === true,
  };
}

function isTrackResult(value: unknown): value is {
  status: string;
  total: number;
  items: { name: string; variant: string; quantity: number }[];
} {
  if (!value || typeof value !== "object") return false;
  const result = value as Record<string, unknown>;
  return (
    typeof result.status === "string" &&
    typeof result.total === "number" &&
    Array.isArray(result.items) &&
    result.items.every(
      (item) =>
        item &&
        typeof item === "object" &&
        typeof (item as Record<string, unknown>).name === "string" &&
        typeof (item as Record<string, unknown>).variant === "string" &&
        typeof (item as Record<string, unknown>).quantity === "number",
    )
  );
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);

export function ChatWidget() {
  const cart = useCart();
  const [isOpen, setIsOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [showTracking, setShowTracking] = useState(false);
  const [trackingError, setTrackingError] = useState("");
  const [showCategoryReplies, setShowCategoryReplies] = useState(false);
  const [input, setInput] = useState("");
  const messageEnd = useRef<HTMLDivElement>(null);
  const chatMessages = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    messageEnd.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chatMessages, isSending]);

  async function sendMessage(messageValue: string) {
    const message = messageValue.trim();
    if (!message || isSending) return;
    setInput("");
    setShowTracking(false);
    setTrackingError("");
    setShowCategoryReplies(false);
    if (containsSensitiveInput(message)) {
      appendMessage("assistant", PRIVACY_NOTICE);
      return;
    }
    appendMessage("user", message);
    setIsSending(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
        signal: AbortSignal.timeout(25_000),
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        const apiError =
          body && typeof body === "object" && "error" in body &&
          typeof (body as { error?: unknown }).error === "string"
            ? (body as { error: string }).error
            : "The assistant could not answer just now.";
        throw new Error(apiError);
      }
      const result = parseChatReply(body);
      if (!result) throw new Error("The assistant returned an invalid response.");
      result.cartActions.forEach((action) => cart.addItem(action.product, action.quantity));
      appendMessage("assistant", result.reply);
      setShowCategoryReplies(result.showCategories);
    } catch (error) {
      const text =
        error instanceof Error ? error.message : "The assistant could not answer just now.";
      appendMessage("assistant", text);
    } finally {
      setIsSending(false);
    }
  }

  async function trackOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTrackingError("");
    const formData = new FormData(event.currentTarget);
    const orderId = String(formData.get("orderId") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").replace(/\D/g, "");
    if (
      !/^[0-9a-f-]{36}$/i.test(orderId) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      phone.length < 10 ||
      phone.length > 13
    ) {
      setTrackingError("Enter the order ID, email, and phone number used at checkout.");
      return;
    }

    setIsSending(true);
    try {
      const response = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, email, phone }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          result && typeof result === "object" && "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "Order tracking is temporarily unavailable.";
        throw new Error(message);
      }
      const data =
        result && typeof result === "object" && "order" in result
          ? result.order
          : null;
      if (!data || !isTrackResult(data)) {
        appendMessage("assistant", "No order matched that ID, email, and phone number. Please check and try again.");
      } else {
        const itemSummary = data.items
          .map((item) => `${item.quantity} × ${item.name}${item.variant ? ` (${item.variant})` : ""}`)
          .join(", ");
        appendMessage(
          "assistant",
          `Order status: ${data.status.replaceAll("_", " ")}. Total: ${formatCurrency(data.total)}. Items: ${itemSummary}.`,
        );
      }
      setShowTracking(false);
    } catch (error) {
      setTrackingError(
        error instanceof Error ? error.message : "Order tracking is temporarily unavailable.",
      );
    } finally {
      setIsSending(false);
    }
  }

  function beginTracking() {
    setIsOpen(true);
    setShowCategoryReplies(false);
    setShowTracking(true);
    setTrackingError("");
    appendMessage("assistant", "Enter your order ID, email, and phone number used at checkout. These details are checked securely and are not sent to the AI chat.");
  }

  return (
    <div className="chat-widget">
      {isOpen && (
        <section className="chat-panel" aria-label="Sri Samardh chat assistant">
          <header className="chat-header">
            <div className="chat-avatar" aria-hidden="true">S</div>
            <div>
              <strong>Sri Samardh Assistant</strong>
              <span>Ask about our menu or your order</span>
            </div>
            <button
              className="chat-close"
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close chat"
            >
              ×
            </button>
          </header>

          <div className="chat-transcript" aria-live="polite">
            {chatMessages.length === 0 && (
              <div className="chat-bubble assistant-bubble">
                Hello! Welcome to Sri Samardh.
                <br />
                I&apos;m here to assist you.
              </div>
            )}
            {chatMessages.map((message) => (
              <div
                className={`chat-bubble ${message.role === "user" ? "user-bubble" : "assistant-bubble"}`}
                key={message.id}
              >
                {message.text}
              </div>
            ))}
            {isSending && <div className="chat-bubble assistant-bubble chat-typing">Checking the menu…</div>}
            {showCategoryReplies && (
              <div className="chat-quick-replies">
                <button type="button" onClick={() => void sendMessage("Show biscuits")}>Show biscuits</button>
                <button type="button" onClick={() => void sendMessage("Today's bakery")}>Today’s bakery</button>
              </div>
            )}
            <div ref={messageEnd} />
          </div>

          {showTracking && (
            <form className="chat-track-form" onSubmit={trackOrder}>
              <label>
                Order ID
                <input name="orderId" autoComplete="off" required maxLength={36} />
              </label>
              <label>
                Checkout email
                <input name="email" type="email" autoComplete="email" required maxLength={254} />
              </label>
              <label>
                Checkout phone
                <input name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={18} />
              </label>
              {trackingError && <p className="form-error" role="alert">{trackingError}</p>}
              <button className="button" type="submit" disabled={isSending}>Check order</button>
            </form>
          )}

          <div className="chat-quick-replies chat-persistent-replies">
            <button type="button" onClick={() => void sendMessage("Show biscuits")}>Show biscuits</button>
            <button type="button" onClick={() => void sendMessage("Today's bakery")}>Today’s bakery</button>
            <button type="button" onClick={beginTracking}>Track my order</button>
          </div>

          <form
            className="chat-input-form"
            onSubmit={(event) => {
              event.preventDefault();
              void sendMessage(input);
            }}
          >
            <label className="sr-only" htmlFor="shop-chat-input">Message the shop assistant</label>
            <input
              id="shop-chat-input"
              value={input}
              maxLength={600}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about an item…"
              disabled={isSending}
            />
            <button type="submit" disabled={isSending || !input.trim()} aria-label="Send message">
              ↑
            </button>
          </form>
          <p className="chat-privacy-note">Don’t share personal or payment details in chat.</p>
        </section>
      )}
      <button
        className={`chat-launcher ${isOpen ? "chat-launcher-open" : ""}`}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-label={isOpen ? "Close shop assistant" : "Open shop assistant"}
      >
        {isOpen ? "×" : <><span aria-hidden="true">✦</span> Chat with us</>}
      </button>
    </div>
  );
}
