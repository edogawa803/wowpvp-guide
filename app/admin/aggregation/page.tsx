import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdminAuthed } from "@/lib/admin";
import { getClasses } from "@/lib/content";
import AggregationManager, {
  type SpecOption,
} from "@/components/admin/AggregationManager";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "聚合数据管理",
};

export default async function AdminAggregationPage() {
  if (!(await isAdminAuthed())) {
    redirect("/admin");
  }

  // 39 个专精选项（供 specIds 多选）：value 用 slug（全局唯一，
  // 前台 matchesSpec 同时兼容 specId 与 slug 匹配）
  const specOptions: SpecOption[] = getClasses().flatMap((c) =>
    (c.specs ?? []).map((s) => ({
      value: s.slug ?? (s as { specId?: string }).specId ?? s.id,
      label: `${c.name} · ${s.name}`,
      className: c.name,
    }))
  );

  return <AggregationManager specOptions={specOptions} />;
}
