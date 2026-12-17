import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { WalletProvider } from "@/components/WalletProvider";
import { WalletButton } from "@/components/WalletButton";
import { BackendStatus } from "@/components/BackendStatus";
import { siteUrl } from "@/lib/brand";
import { locale, t } from "@/lib/i18n";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: siteUrl(process.env.NEXT_PUBLIC_SITE_URL),
  title: t("app.title"),
  description: t("app.description"),
  openGraph: { type: "website", siteName: t("app.name") },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={locale} className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-neutral-950 text-neutral-100">
        <WalletProvider>
          <BackendStatus />
          <header className="border-b border-neutral-800">
            <nav className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
              <div className="flex items-center gap-6">
                <Link href="/" className="font-semibold tracking-tight">
                  {t("app.name")}
                </Link>
                <div className="flex flex-wrap gap-4 text-sm text-neutral-400">
                  <Link href="/" className="hover:text-neutral-100">{t("nav.dashboard")}</Link>
                  <Link href="/institutions" className="hover:text-neutral-100">{t("nav.institutions")}</Link>
                  <Link href="/sponsor" className="hover:text-neutral-100">{t("nav.sponsor")}</Link>
                  <Link href="/portfolio" className="hover:text-neutral-100">{t("nav.portfolio")}</Link>
                  <Link href="/institution" className="hover:text-neutral-100">{t("nav.institution")}</Link>
                  <Link href="/admin" className="hover:text-neutral-100">{t("nav.admin")}</Link>
                  <Link href="/help" className="hover:text-neutral-100">{t("nav.help")}</Link>
                </div>
              </div>
              <WalletButton />
            </nav>
          </header>
          <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
          <footer className="border-t border-neutral-800 py-6 text-center text-xs text-neutral-500">
            {t("app.footer")}
          </footer>
        </WalletProvider>
      </body>
    </html>
  );
}
