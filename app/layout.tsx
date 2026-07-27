import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") || "localhost:3000";
  const protocol = host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https";
  const imageUrl = `${protocol}://${host}/og.png`;

  return {
    title: "国民女友消消乐",
    description: "拖动八种可爱头像，连成三个或更多，完成今日心动挑战！",
    icons: {
      icon: "/favicon.svg",
      shortcut: "/favicon.svg",
    },
    openGraph: {
      title: "国民女友消消乐",
      description: "拖动头像 · 三个相连 · 心动通关",
      images: [{ url: imageUrl, width: 1536, height: 1024, alt: "国民女友消消乐游戏封面" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "国民女友消消乐",
      description: "拖动头像 · 三个相连 · 心动通关",
      images: [imageUrl],
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
