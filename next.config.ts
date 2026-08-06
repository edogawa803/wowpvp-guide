import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      // 2026-08-06 专精合并：旧龙/鹤僧、白/黑戒律页面 301 到合并页
      { source: "/specs/monk-fistweaver", destination: "/specs/monk-mistweaver", permanent: true },
      { source: "/specs/priest-discipline-oracle", destination: "/specs/priest-discipline", permanent: true },
      { source: "/specs/priest-discipline-voidweaver", destination: "/specs/priest-discipline", permanent: true },
      // 已下架的坦克专精与增辉唤魔师 → 职业攻略总览
      { source: "/specs/warrior-protection", destination: "/classes", permanent: true },
      { source: "/specs/paladin-protection", destination: "/classes", permanent: true },
      { source: "/specs/druid-guardian", destination: "/classes", permanent: true },
      { source: "/specs/evoker-augmentation", destination: "/classes", permanent: true },
    ];
  },
};

export default nextConfig;
