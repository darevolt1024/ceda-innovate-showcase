import type { Metadata } from "next";
import { Schibsted_Grotesk, Public_Sans, JetBrains_Mono } from "next/font/google";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { ChatWidget } from "@/features/chat/chat-widget";
import "./globals.css";

const schibsted = Schibsted_Grotesk({ variable: "--font-schibsted", subsets: ["latin"], weight: ["500", "600", "700"] });
const publicSans = Public_Sans({ variable: "--font-public-sans", subsets: ["latin"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: { default: "CEDA Innovate", template: "%s | CEDA Innovate" },
  description: "Bring your idea to CEDA. Staff and citizens submit ideas, follow every step, and get a clear next step in CEDA's own products.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // shortcut: dark mode is switched off for now; remove data-theme="light" below to follow the device setting again.
  return (
    <html lang="en" data-theme="light" className={`${schibsted.variable} ${publicSans.variable} ${jetbrains.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 btn btn-primary">Skip to content</a>
        <SiteHeader />
        <main id="main" className="flex-1">{children}</main>
        <SiteFooter />
        <ChatWidget />
      </body>
    </html>
  );
}
