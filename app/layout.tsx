import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import { CardGlow } from "@/components/card-glow";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "Pandora",
  description: "A graph of your design inspirations.",
  // Google Search Console ownership tag, needed for Google brand verification (D-287).
  verification: { google: "Xk3_sgzGxYRBuEdrEo_3dgP1ofTVzGj7Y2FpVEr4N9M" },
};

export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <NuqsAdapter>
          <TooltipProvider>{children}<CardGlow /></TooltipProvider>
        </NuqsAdapter>
        <Toaster position="bottom-center" visibleToasts={5} gap={8} offset={{ bottom: "var(--workspace-toast-offset, 94px)" }} mobileOffset={{ bottom: "var(--workspace-toast-offset, 86px)", left: 16, right: 16 }} />
      </body>
    </html>
  );
}
