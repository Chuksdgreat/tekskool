import type { Metadata } from "next";
import { Sora, Figtree } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

const sora = Sora({ subsets: ["latin"], variable: "--f-sora", display: "swap" });
const figtree = Figtree({ subsets: ["latin"], variable: "--f-figtree", display: "swap" });

export const metadata: Metadata = {
  title: { default: "TekSkool: Learn. Teach. Earn.", template: "%s | TekSkool" },
  description: "TekSkool is a digital learning marketplace connecting learners with knowledgeable instructors and practical skills in data analytics, AI and more.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sora.variable} ${figtree.variable}`}>
      <body>
        <a href="#main" className="noprint" style={{ position: "absolute", left: -9999 }}>Skip to content</a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
