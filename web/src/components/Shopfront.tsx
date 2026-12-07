"use client";

import { useMemo, useState } from "react";
import { ProductCard } from "@/components/ProductCard";
import type { Category, Product } from "@/lib/types";

const copy = {
  en: {
    eyebrow: "A little warmth, made fresh",
    title: "Good tea. Good bites. Good days.",
    intro:
      "Drop in for a comforting cup, pick up a favourite snack, or order the things you love.",
    signature: "Meet our signature",
    signatureTitle: "Jaggery Tea",
    signatureDescription: "No refined sugar added. Sweetened with jaggery.",
    browse: "Browse the menu",
    menuTitle: "Find your favourites",
    menuIntro: "A shop-counter selection of tea, bakery treats and everyday snacks.",
    all: "All items",
    search: "Search the menu",
    empty: "No matching items. Try another search or category.",
    setup:
      "The menu is being prepared. Please check back soon or visit the shop.",
    listed: "menu items",
  },
  te: {
    eyebrow: "తాజాగా తయారైన ఆత్మీయత",
    title: "మంచి టీ. మంచి చిరుతిండి. మంచి రోజు.",
    intro: "మీకు ఇష్టమైన టీ, బేకరీ వంటకాలు, స్నాక్స్‌ను ఎంచుకుని ఆర్డర్ చేయండి.",
    signature: "మా ప్రత్యేక పానీయం",
    signatureTitle: "బెల్లం టీ",
    signatureDescription: "శుద్ధి చేసిన చక్కెర లేదు. బెల్లంతో తీపి.",
    browse: "మెనూను చూడండి",
    menuTitle: "మీకు ఇష్టమైనవి ఎంచుకోండి",
    menuIntro: "టీ, బేకరీ వంటకాలు మరియు స్నాక్స్.",
    all: "అన్ని వస్తువులు",
    search: "మెనూలో వెతకండి",
    empty: "వస్తువులు దొరకలేదు. మరో పదం లేదా వర్గం ప్రయత్నించండి.",
    setup: "మెను సిద్ధమవుతోంది. దయచేసి తర్వాత చూడండి లేదా దుకాణాన్ని సందర్శించండి.",
    listed: "మెను వస్తువులు",
  },
  hi: {
    eyebrow: "ताज़ा और अपनापन",
    title: "अच्छी चाय। अच्छे नाश्ते। अच्छा दिन।",
    intro: "अपनी पसंद की चाय, बेकरी के पकवान और स्नैक्स चुनें और ऑर्डर करें।",
    signature: "हमारी खास पेशकश",
    signatureTitle: "गुड़ वाली चाय",
    signatureDescription: "रिफाइंड चीनी नहीं; गुड़ से मिठास।",
    browse: "मेन्यू देखें",
    menuTitle: "अपने पसंदीदा चुनें",
    menuIntro: "चाय, बेकरी और रोज़मर्रा के स्नैक्स।",
    all: "सभी चीज़ें",
    search: "मेन्यू में खोजें",
    empty: "कोई चीज़ नहीं मिली। दूसरा शब्द या श्रेणी आज़माएँ।",
    setup: "मेन्यू तैयार हो रहा है। कृपया बाद में देखें या दुकान पर आएँ।",
    listed: "मेन्यू आइटम",
  },
} as const;

type Language = keyof typeof copy;

export function Shopfront({
  categories,
  products,
}: {
  categories: Category[];
  products: Product[];
}) {
  const [language, setLanguage] = useState<Language>("en");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const text = copy[language];

  const categoryNames = useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories],
  );
  const availableProducts = useMemo(
    () => products.filter((product) => product.in_stock && product.price !== null),
    [products],
  );
  const filteredProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return availableProducts.filter((product) => {
      const inCategory = categoryId === null || product.category_id === categoryId;
      const searchable = [
        product.name,
        product.brand ?? "",
        product.variant ?? "",
        product.size_variant,
        product.description ?? "",
        ...(product.synonyms ?? []),
        categoryNames.get(product.category_id) ?? "",
      ]
        .join(" ")
        .toLocaleLowerCase();
      return inCategory && (!query || searchable.includes(query));
    });
  }, [availableProducts, categoryId, categoryNames, search]);

  return (
    <main>
      <section className="hero-section">
        <div className="hero-inner">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-dot" />{text.eyebrow}</p>
            <h1>{text.title}</h1>
            <p className="hero-description">{text.intro}</p>
            <a className="button hero-button" href="#menu">{text.browse}<span aria-hidden="true">→</span></a>
          </div>
          <div className="hero-cup" aria-label="Illustration of a warm cup of tea" role="img">
            <div className="tea-steam steam-one" />
            <div className="tea-steam steam-two" />
            <div className="tea-steam steam-three" />
            <div className="tea-cup"><span>चाय</span></div>
            <div className="tea-saucer" />
            <div className="hero-sticker"><span>OUR SIGNATURE</span><strong>Made with<br />jaggery</strong></div>
          </div>
          <div className="language-picker" aria-label="Choose language">
            <span>Language</span>
            {(["en", "te", "hi"] as const).map((value) => (
              <button
                key={value}
                type="button"
                className={language === value ? "language-active" : ""}
                onClick={() => setLanguage(value)}
                aria-pressed={language === value}
              >
                {value.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="signature-strip" aria-label={text.signature}>
        <div className="signature-icon" aria-hidden="true">☕</div>
        <div>
          <p className="signature-kicker">{text.signature}</p>
          <h2>{text.signatureTitle}</h2>
          <p>{text.signatureDescription}</p>
        </div>
        <span className="signature-leaf" aria-hidden="true">✳</span>
      </section>

      <section className="menu-section" id="menu">
        <div className="section-heading">
          <div>
            <p className="eyebrow">THE SRI SAMARDH COUNTER</p>
            <h2>{text.menuTitle}</h2>
            <p className="section-intro">{text.menuIntro}</p>
          </div>
          <label className="search-box">
            <span className="sr-only">{text.search}</span>
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder={text.search}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        </div>

        <div className="category-list" aria-label="Filter menu by category">
          <button
            type="button"
            className={`category-chip ${categoryId === null ? "category-selected" : ""}`}
            onClick={() => setCategoryId(null)}
            aria-pressed={categoryId === null}
          >
            {text.all}
          </button>
          {categories.map((category) => (
            <button
              type="button"
              key={category.id}
              className={`category-chip ${categoryId === category.id ? "category-selected" : ""}`}
              onClick={() => setCategoryId(category.id)}
              aria-pressed={categoryId === category.id}
            >
              {category.name}
            </button>
          ))}
        </div>

        <p className="results-count" aria-live="polite">
          {filteredProducts.length} {text.listed}
        </p>
        {filteredProducts.length > 0 ? (
          <div className="product-grid">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                categoryName={categoryNames.get(product.category_id) ?? "Menu"}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <span aria-hidden="true">🫖</span>
            <p>{availableProducts.length === 0 ? text.setup : text.empty}</p>
          </div>
        )}
      </section>
    </main>
  );
}
