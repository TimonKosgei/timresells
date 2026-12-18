import type { Metadata } from "next";
import { Press_Start_2P, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { CookieConsent, Footer, Header } from "@/components/site-chrome";

const pixel = Press_Start_2P({ weight: "400", subsets: ["latin"], variable: "--font-pixel" });
const body = Space_Grotesk({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "Tim Resells | Live events, real tickets",
  description: "Buy event tickets with secure official transfers and friendly local support.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${pixel.variable} ${body.variable}`}>
      <body><Header /><main className="min-h-[65vh]">{children}</main><Footer /><CookieConsent /></body>
    </html>
  );
}
