import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: {
    default: "魔兽PVP指南",
    template: "%s | 魔兽PVP指南",
  },
  description:
    "中文魔兽世界 PVP 攻略网站：12.1 至暗之夜 S2 赛季全专精指南、蓝帖改动、NGA 精华帖与 B 站视频聚合。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="flex min-h-screen flex-col bg-base-950 text-base-200">
        <SiteHeader />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
          {children}
        </main>
        <SiteFooter />
        {/* 大金井数据库官方 tooltip：悬停 db.damijing.com 链接显示技能/物品信息 */}
        <Script
          src="https://static.damijing.com/wow/open/tooltips.min.js"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
