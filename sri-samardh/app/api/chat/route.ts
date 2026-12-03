import Groq from "groq-sdk";
import { catalog } from "@/data/catalog";
import { NextResponse } from "next/server";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const FALLBACK =
  "We have only the items listed. Would you like to know more about these?";

const catalogText = catalog
  .map(i => `- ${i.name} [${i.category}]${i.price ? ` ₹${i.price}` : ""}${i.notes ? ` (${i.notes})` : ""}`)
  .join("\n");

const SYSTEM = `You are the assistant for Sri Samardh, a family tea shop and bakery.
You may ONLY talk about the items in this catalog and about placing orders, delivery and shop info:

${catalogText}

RULES:
1. If the user asks whether an item is available, check the catalog. Answer yes/no and mention the category.
2. If the user asks about anything NOT in the catalog (other products, general knowledge, coding, news, etc.), reply EXACTLY: "${FALLBACK}"
3. Tobacco/cigarettes: reply "Tobacco items are available in-store only (age-restricted)."
4. Never invent prices, offers, or items. If price is missing, say "Please check the price at the shop or at checkout."
5. Keep answers short, friendly, 1-3 sentences. To order, tell the user to add items to the cart.
6. Reply in the user's language (English, Telugu, Hindi).`;

export async function POST(req: Request) {
  const { messages } = await req.json();

  // Keep only the last 10 messages, cap length (prevents abuse and saves free quota)
  const safe = (messages as { role: string; content: string }[])
    .slice(-10)
    .map(m => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content).slice(0, 500),
    }));

  try {
    const res = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      temperature: 0.2,
      max_tokens: 200,
      messages: [{ role: "system", content: SYSTEM }, ...safe as any],
    });
    return NextResponse.json({ reply: res.choices[0].message.content });
  } catch {
    return NextResponse.json({ reply: "Sorry, I'm busy right now. Please try again." });
  }
}
