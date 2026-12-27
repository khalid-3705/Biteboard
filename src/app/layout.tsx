import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/components/CartProvider";
import { Footer } from "@/components/Footer";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";
import { Header } from "@/components/Header";
import { ToastProvider } from "@/components/ToastProvider";
import { getSessionUser } from "@/lib/auth";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  weight: ["400", "600", "700", "900"],
});

export const metadata: Metadata = {
  title: {
    default: "BiteBoard — Discover food. Trust reviews. Order better.",
    template: "%s · BiteBoard",
  },
  description:
    "BiteBoard brings restaurant discovery, transparent reviews from verified orders and food ordering together in one place. Don't just order food. Know what you're ordering.",
  applicationName: "BiteBoard",
  keywords: ["restaurants", "food delivery", "restaurant reviews", "Bengaluru", "BiteBoard"],
  openGraph: {
    title: "BiteBoard — Don't just order food. Know what you're ordering.",
    description:
      "Discover restaurants through detailed, verified customer reviews. Order better with BiteBoard.",
    siteName: "BiteBoard",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#fff8f1",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  const headerUser = user
    ? { userId: user.userId, name: user.name, email: user.email, role: user.role }
    : null;
  const gaId = process.env.NEXT_PUBLIC_GA_ID;

  return (
    <html lang="en" className={`${jakarta.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <ToastProvider>
          <CartProvider>
            <Header user={headerUser} />
            <main className="flex-1">{children}</main>
            <Footer />
          </CartProvider>
        </ToastProvider>
        {gaId ? <GoogleAnalytics id={gaId} /> : null}
      </body>
    </html>
  );
}
