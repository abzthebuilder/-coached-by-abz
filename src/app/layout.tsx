import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { headingFont } from "./fonts";
import "./globals.css";
import { splashStartupImages } from "@/lib/splash";
import { publicBaseUrl } from "@/lib/url";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

// Absolute address for link previews. Never throws, so a bad APP_URL can't take the site down.
function siteBase(): URL {
  const configured = publicBaseUrl() ?? "";
  try {
    return new URL(configured || "http://localhost:3000");
  } catch {
    return new URL("http://localhost:3000");
  }
}

export const metadata: Metadata = {
  title: { default: "Coached by ABZ | Online coaching", template: "%s | Coached by ABZ" },
  description:
    "Build muscle, lose fat, get stronger and feel more confident with online coaching from ABZ.",
  metadataBase: siteBase(),
  appleWebApp: { capable: true, title: "ABZ", statusBarStyle: "black", startupImage: splashStartupImages },
  openGraph: { type: "website", siteName: "Coached by ABZ" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#0b0a08",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${headingFont.variable}`}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
