"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** 管理后台登录表单：提交密码到 /api/admin/login，成功后刷新服务端组件 */
export default function LoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        setPassword("");
        router.refresh();
        return;
      }
      const data = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      setError(data?.error ?? "登录失败，请重试");
    } catch {
      setError("网络错误，请重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label
          htmlFor="admin-password"
          className="mb-1.5 block text-sm font-medium text-base-300"
        >
          管理员密码
        </label>
        <input
          id="admin-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="请输入管理员密码"
          autoFocus
          autoComplete="current-password"
          className="w-full rounded-md border border-base-700 bg-base-900 px-3 py-2.5 text-sm text-base-100 placeholder:text-base-600 focus:border-accent-500 focus:outline-none"
        />
      </div>
      {error && (
        <p className="rounded-md border border-red-900/50 bg-red-950/40 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={loading || !password}
        className="w-full rounded-md bg-accent-600 px-4 py-2.5 text-sm font-semibold text-base-950 transition-colors hover:bg-accent-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? "登录中…" : "登录"}
      </button>
      <p className="text-center text-xs text-base-400">
        初始密码见 data/admin-config.json（默认 wowpvp-admin）
      </p>
    </form>
  );
}
