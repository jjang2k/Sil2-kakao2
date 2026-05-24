import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "채팅 요약 MVP",
  description: "CSV 채팅 로그 → 요약 & 액션 아이템",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
