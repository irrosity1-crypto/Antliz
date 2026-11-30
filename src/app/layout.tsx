import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Grain } from "@/components/ui/Grain";
import { ServiceWorker } from "@/components/shell/ServiceWorker";
import { APP_NAME, APP_TAGLINE } from "@/lib/brand";
import "./globals.css";

// Nova's two families: Jakarta for the interface, Fraunces for names and titles.
// Self-hosted variable fonts (latin), so the build never depends on Google and
// no visitor's browser ever contacts Google either.
const jakarta = localFont({ src: "./fonts/jakarta.woff2", weight: "400 700", variable: "--font-jakarta", display: "swap" });
const fraunces = localFont({ src: "./fonts/fraunces.woff2", weight: "400 600", variable: "--font-fraunces", display: "swap" });

export const metadata: Metadata = {
  title: APP_NAME,
  description: APP_TAGLINE,
  // Private: no search engine should ever list this site.
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, statusBarStyle: "default", title: APP_NAME },
  icons: {
    icon: [
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#fff7fa",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${jakarta.variable} ${fraunces.variable}`}>
      <head>
        <meta charSet="utf-8" />
      </head>
      <body>
        {children}
        <Grain />
        <ServiceWorker />
      </body>
    </html>
  );
}
