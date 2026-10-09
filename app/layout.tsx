import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "照集 · 证件照工作台",
  description: "上传照片，本地完成证件照裁切、背景替换、自然美化，将一寸与二寸照片排版到四寸相纸，导出高清打印文件。",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">{children}</body>
    </html>
  );
}
