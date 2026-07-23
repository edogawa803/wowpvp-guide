import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  ADMIN_COOKIE,
  expectedCookieValue,
  getAdminPassword,
} from "@/lib/admin";

export const dynamic = "force-dynamic";

/** POST /api/admin/login  body: { password } */
export async function POST(req: Request) {
  let password: unknown;
  try {
    const body = await req.json();
    password = body?.password;
  } catch {
    password = undefined;
  }

  if (typeof password !== "string" || password !== getAdminPassword()) {
    return NextResponse.json({ error: "密码错误" }, { status: 401 });
  }

  const store = await cookies();
  store.set(ADMIN_COOKIE, expectedCookieValue(), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 天
  });
  return NextResponse.json({ ok: true });
}
