"use client";

import { usePathname } from "next/navigation";
import HighlightComments from "./HighlightComments";

/**
 * 全局划线评论挂载点：所有子页面共用。
 * page 键 = 去掉开头斜杠的 pathname（与既有的 specs/<slug>、guides/<slug> 键一致），
 * 首页用 "home"。管理后台（/admin、/specs/admin）不启用。
 */
export default function HighlightCommentsGlobal() {
  const pathname = usePathname();
  // 交互页面会替换榜单、连招和战术图，不能用文章高亮改写其 DOM。
  if (!pathname || pathname.startsWith("/admin") || pathname === "/lab" ||
      pathname === "/specs/mage-fire/illustrated") return null;
  const page = pathname === "/" ? "home" : pathname.replace(/^\/+/, "");
  return <HighlightComments page={page} />;
}
