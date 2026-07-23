"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** 退出登录按钮：调用 /api/admin/logout 后回到 /admin（回到登录态界面） */
export default function LogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const onLogout = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } finally {
      router.push("/admin");
      router.refresh();
    }
  };

  return (
    <button
      type="button"
      onClick={onLogout}
      disabled={loading}
      className="rounded-md border border-base-600 px-3 py-1.5 text-sm text-base-300 transition-colors hover:border-accent-600/60 hover:text-accent-300 disabled:opacity-50"
    >
      {loading ? "退出中…" : "退出登录"}
    </button>
  );
}
