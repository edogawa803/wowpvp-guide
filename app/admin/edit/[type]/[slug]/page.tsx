import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isAdminAuthed } from "@/lib/admin";
import MarkdownEditor from "@/components/admin/MarkdownEditor";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "编辑内容",
};

const VALID_TYPES = ["specs", "guides"] as const;
type ContentType = (typeof VALID_TYPES)[number];

export default async function AdminEditPage({
  params,
}: {
  params: Promise<{ type: string; slug: string }>;
}) {
  const { type, slug } = await params;

  // type 只接受 specs | guides
  if (!(VALID_TYPES as readonly string[]).includes(type)) {
    notFound();
  }
  // slug 与 content API 保持同一套校验，非法直接 404
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
    notFound();
  }

  // 未登录回后台首页（登录表单）
  if (!(await isAdminAuthed())) {
    redirect("/admin");
  }

  return <MarkdownEditor type={type as ContentType} slug={slug} />;
}
