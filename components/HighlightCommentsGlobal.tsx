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
  if (!pathname || pathname.startsWith("/admin")) return null;
  const page = pathname === "/" ? "home" : pathname.replace(/^\/+/, "");
  return <HighlightComments page={page} />;
}
