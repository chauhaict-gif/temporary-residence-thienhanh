import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Khai báo lưu trú | KBTT",
  description: "Quản lý khai báo lưu trú qua hệ thống API KBTT.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
