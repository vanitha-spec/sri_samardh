import type { Metadata, Viewport } from "next";
import { CartProvider } from "@/components/CartProvider";
import { ChatWidget } from "@/components/ChatWidget";
import { CustomerProvider } from "@/components/CustomerProvider";
import { PwaRegistration } from "@/components/PwaRegistration";
import { ShopHeader } from "@/components/ShopHeader";
import { getCurrentCustomer } from "@/lib/customer-session";
import { SHOP_ADDRESS, SHOP_DIRECTIONS_URL } from "@/lib/shop";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
const siteTitle = "Sri Samardh | Tea, Bakery & Snacks";
const siteDescription =
  "Order signature jaggery tea, bakery favourites, biscuits, snacks and cool drinks from Sri Samardh.";

export const metadata: Metadata = {
  ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
  title: siteTitle,
  description: siteDescription,
  applicationName: "Sri Samardh",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Sri Samardh",
  },
  ...(siteUrl
    ? {
        alternates: { canonical: siteUrl },
        openGraph: {
          type: "website" as const,
          url: siteUrl,
          siteName: "Sri Samardh",
          title: siteTitle,
          description: siteDescription,
          images: [
            {
              url: "/og-image.png",
              width: 1200,
              height: 630,
              alt: "Sri Samardh tea and bakery",
            },
          ],
        },
        twitter: {
          card: "summary_large_image" as const,
          title: siteTitle,
          description: siteDescription,
          images: ["/og-image.png"],
        },
      }
    : {
        openGraph: {
          type: "website" as const,
          siteName: "Sri Samardh",
          title: siteTitle,
          description: siteDescription,
        },
        twitter: {
          card: "summary" as const,
          title: siteTitle,
          description: siteDescription,
        },
      }),
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#4b2d1f",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const customer = await getCurrentCustomer();
  const businessSchema = {
    "@context": "https://schema.org",
    "@type": "CafeOrCoffeeShop",
    name: "Sri Samardh",
    description: siteDescription,
    ...(siteUrl
      ? {
          url: siteUrl,
          image: `${siteUrl}/og-image.png`,
        }
      : {}),
  };

  return (
    <html lang="en">
      <body>
        <CustomerProvider customer={customer}>
          <CartProvider>
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{
                __html: JSON.stringify(businessSchema).replace(/</g, "\\u003c"),
              }}
            />
            <ShopHeader customer={customer} />
            {children}
            {customer && <ChatWidget />}
            <PwaRegistration />
            <footer className="site-footer">
              <div className="footer-inner">
                <span>© {new Date().getFullYear()} Sri Samardh</span>
                <span>
                  Pickup orders · Visit us: {SHOP_ADDRESS} ·{" "}
                  <a href={SHOP_DIRECTIONS_URL} target="_blank" rel="noopener noreferrer">
                    Get directions
                  </a>
                </span>
                <span>
                  {customer
                    ? "Questions? Ask our chat assistant."
                    : "Create an account to see today's menu."}
                </span>
              </div>
            </footer>
          </CartProvider>
        </CustomerProvider>
      </body>
    </html>
  );
}
