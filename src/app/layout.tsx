import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "共创孢子 · CoSpore",
  description: "致敬《孢子》的多人共创进化 Demo：从细胞进化到生物与部落，用 AI 创造物种投放进共享生态世界。",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-[100dvh] antialiased overflow-hidden overscroll-none">
        {children}
      </body>
    </html>
  );
}
