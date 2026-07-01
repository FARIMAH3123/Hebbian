import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/vazirmatn/300.css";
import "@fontsource/vazirmatn/400.css";
import "@fontsource/vazirmatn/500.css";
import "@fontsource/vazirmatn/600.css";
import "@fontsource/vazirmatn/700.css";
import "@fontsource/vazirmatn/800.css";
import "@fontsource/vazirmatn/900.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hebbian",
  description:
    "هبیان، هوش قابل اقدام برای زیست‌بوم آموزش؛ یادگیری تطبیقی، تدریس هوشمند و گزارش مدیریتی بر پایه اصول علوم اعصاب یادگیری.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
