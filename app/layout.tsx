import type { Metadata } from "next";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: {
    default: "魔兽PVP指南",
    template: "%s | 魔兽PVP指南",
  },
  description:
    "中文魔兽世界 PVP 攻略网站：12.1 至暗之夜 S1 赛季全专精指南、蓝帖改动、NGA 精华帖与 B 站视频聚合。",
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
      </body>
    </html>
  );
}
