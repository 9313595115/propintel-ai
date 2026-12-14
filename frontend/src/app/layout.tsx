import type { Metadata, Viewport } from "next";
import { Inter, Fraunces } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const display = Fraunces({ subsets: ["latin"], variable: "--font-display", display: "swap", weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: { default: "PropIntel AI: Property intelligence for India", template: "%s · PropIntel AI" },
  description: "Independent AI property valuation, price scenarios, investment analysis and locality intelligence. Starting with Ahmedabad.",
};

export const viewport: Viewport = { themeColor: "#0B1F33" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${sans.variable} ${display.variable}`}>
      <body className="font-sans"><AuthProvider>{children}</AuthProvider></body>
    </html>
  );
}
