import type { Metadata } from "next";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import SpellTooltips from "@/components/SpellTooltips";
import HighlightCommentsGlobal from "@/components/HighlightCommentsGlobal";
import ImageLightbox from "@/components/ImageLightbox";

export const metadata: Metadata = {
  title: {
    default: "魔兽世界PVP竞技场指南",
    template: "%s | 魔兽世界PVP竞技场指南",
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
        <main
          data-article
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6"
        >
          {children}
        </main>
        <SiteFooter />
        {/* 自建技能 tooltip：悬停【技能名】展示官方客户端数据卡片 */}
        <SpellTooltips />
        {/* 全局划线评论：所有子页面可划词评论（/admin 除外） */}
        <HighlightCommentsGlobal />
        {/* 攻略正文图片点击放大 */}
        <ImageLightbox />
        {/* GoatCounter 自托管访问统计（无 Cookie、不收集个人信息） */}
        <script
          data-goatcounter="https://wowpvp.top/stats/count"
          async
          src="https://wowpvp.top/stats/count.js"
        />
      </body>
    </html>
  );
}
