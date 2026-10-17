import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin", "cyrillic"],
});

export const metadata: Metadata = {
  title: "Комбайнер — всё для продавца на Wildberries и Ozon",
  description:
    "Чистая прибыль по каждому товару, юнит-экономика, карточки и ответы на отзывы в одном сервисе для селлеров WB и Ozon.",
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
