import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin", "cyrillic"],
});

const DESCRIPTION =
  "Чистая прибыль по каждому товару, юнит-экономика, карточки, инфографика и ответы на отзывы в одном сервисе для селлеров WB и Ozon.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://kombainer.vercel.app"),
  title: "Комбайнер — всё для продавца на Wildberries и Ozon",
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    locale: "ru_RU",
    siteName: "Комбайнер",
    title: "Комбайнер — всё для продавца на Wildberries и Ozon",
    description: DESCRIPTION,
  },
  twitter: { card: "summary_large_image" },
  // Бета: не индексируем, пока нет своего домена
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body className={`${manrope.variable} antialiased`}>{children}</body>
    </html>
  );
}
