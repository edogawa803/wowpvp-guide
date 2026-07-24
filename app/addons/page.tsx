import { redirect } from "next/navigation";

/** 便捷入口：/addons 直接跳转到插件指南正文页 */
export default function AddonsRedirectPage() {
  redirect("/guides/addons-guide");
}
