import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "./components/LanguageProvider";
import { Navbar } from "./components/Navbar";
import { AiSalesWidget } from "./components/AiSalesWidget";

export const metadata: Metadata = {
  title: "DocForge AI — Smart Career, Excel/CSV, Quiz & VietQR Productivity Hub",
  description:
    "Free online ATS Resume Scorer, Excel/CSV Cleaner (UTF-8 Vietnamese safe), Notes-to-Anki Quiz Maker, and Freelance VietQR Invoice Generator.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <LanguageProvider>
          <Navbar />
          <main>{children}</main>
          <footer className="no-print mt-16 border-t border-slate-200 bg-white py-8 text-center text-xs text-slate-500">
            <div className="mx-auto max-w-6xl px-4">
              <p className="font-semibold text-slate-700">
                DocForge AI — Autonomous 3-in-1 Cloud Revenue Hub (VN + Global)
              </p>
              <p className="mt-1">
                Ethical Inbound SEO • Official APIs • Automated VietQR/Casso &amp; Gumroad/PayPal Fulfillment • Live P&amp;L Telemetry
              </p>
            </div>
          </footer>
          <AiSalesWidget />
        </LanguageProvider>
      </body>
    </html>
  );
}
