import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { isAdminAuthed } from "@/lib/admin";

export const dynamic = "force-dynamic";

/* ============ 存储（仿 lib/admin.ts 容错读写模式） ============ */

const COMMENTS_DIR = path.join(process.cwd(), "data", "comments");

interface Comment {
  id: string;
  quote: string;
  text: string;
  nickname: string;
  ts: number;
  likes: number;
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return (parsed ?? fallback) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFile(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
}

const PAGE_RE = /^(specs|guides)\/[a-z0-9][a-z0-9-]*$|^[a-z][a-z0-9-]*$/;

function isValidPage(p: string): boolean {
  return PAGE_RE.test(p);
}

function commentsFile(page: string): string {
  return path.join(COMMENTS_DIR, `${page.replace(/\//g, "--")}.json`);
}

function readComments(page: string): Comment[] {
  const data = readJsonFile<unknown>(commentsFile(page), []);
  if (!Array.isArray(data)) return [];
  // 旧数据没有 likes 字段，读取时补 0
  return (data as Comment[]).map((c) => ({
    ...c,
    likes: typeof c.likes === "number" && c.likes > 0 ? Math.floor(c.likes) : 0,
  }));
}

function writeComments(page: string, comments: Comment[]): void {
  writeJsonFile(commentsFile(page), comments);
}

function normalizeWhitespace(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

/* ============ 违禁词 ============ */

const BANNED_WORDS = [
  "代练",
  "加微信",
  "赌博",
  "外挂",
  "私服",
  "博彩",
  "加QQ",
  "VX群",
];

/* ============ IP 限流（模块级内存 Map，PM2 单进程有效） ============ */

interface IpRecord {
  recent: number[]; // 10 分钟窗口内的提交时间戳
  day: string; // YYYY-MM-DD
  dayCount: number;
}

const ipRecords = new Map<string, IpRecord>();
const TEN_MIN = 10 * 60 * 1000;
const DAY_LIMIT = 30;
const BURST_LIMIT = 5;

/* 点赞限流更宽松：10 分钟 60 次 */
const likeRecords = new Map<string, number[]>();
const LIKE_BURST_LIMIT = 60;

function likeRateLimitError(ip: string): string | null {
  const now = Date.now();
  let rec = likeRecords.get(ip) ?? [];
  rec = rec.filter((t) => now - t < TEN_MIN);
  if (rec.length >= LIKE_BURST_LIMIT) {
    likeRecords.set(ip, rec);
    return "点赞太频繁了，请稍后再试";
  }
  rec.push(now);
  likeRecords.set(ip, rec);
  return null;
}

function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0].trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

function rateLimitError(ip: string): string | null {
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  let rec = ipRecords.get(ip);
  if (!rec) {
    rec = { recent: [], day: today, dayCount: 0 };
    ipRecords.set(ip, rec);
  }
  if (rec.day !== today) {
    rec.day = today;
    rec.dayCount = 0;
  }
  rec.recent = rec.recent.filter((t) => now - t < TEN_MIN);
  if (rec.recent.length >= BURST_LIMIT) {
    return "提交太频繁了，请 10 分钟后再试";
  }
  if (rec.dayCount >= DAY_LIMIT) {
    return "今天提交次数已达上限，明天再来吧";
  }
  rec.recent.push(now);
  rec.dayCount += 1;
  return null;
}

/* ============ GET /api/comments?page=specs/xxx ============ */

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const page = searchParams.get("page") ?? "";
  if (!isValidPage(page)) {
    return NextResponse.json({ error: "page 参数非法" }, { status: 400 });
  }
  const comments = readComments(page).sort((a, b) => a.ts - b.ts);
  return NextResponse.json(
    { ok: true, comments },
    { headers: { "Cache-Control": "no-store" } }
  );
}

/* ============ POST /api/comments  body: { page, quote, text, nickname? } ============ */

export async function POST(req: Request) {
  let body: {
    page?: unknown;
    quote?: unknown;
    text?: unknown;
    nickname?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "请求体非法" }, { status: 400 });
  }
  const { page, text } = body;
  if (typeof page !== "string" || !isValidPage(page)) {
    return NextResponse.json({ error: "page 参数非法" }, { status: 400 });
  }

  const quote =
    typeof body.quote === "string" ? normalizeWhitespace(body.quote) : "";
  if (quote.length < 4 || quote.length > 200) {
    return NextResponse.json(
      { error: "划线内容长度需在 4–200 字符之间" },
      { status: 400 }
    );
  }
  if (typeof text !== "string" || text.trim().length < 1 || text.length > 500) {
    return NextResponse.json(
      { error: "评论长度需在 1–500 字符之间" },
      { status: 400 }
    );
  }
  const nicknameRaw =
    typeof body.nickname === "string" ? body.nickname.trim() : "";
  if (nicknameRaw.length > 20) {
    return NextResponse.json(
      { error: "昵称最长 20 字符" },
      { status: 400 }
    );
  }
  const nickname = nicknameRaw || "匿名玩家";

  const haystack = `${quote}\n${text}\n${nickname}`;
  if (BANNED_WORDS.some((w) => haystack.includes(w))) {
    return NextResponse.json({ error: "包含不允许的内容" }, { status: 400 });
  }

  const rl = rateLimitError(clientIp(req));
  if (rl) {
    return NextResponse.json({ error: rl }, { status: 429 });
  }

  const comment: Comment = {
    id: crypto.randomUUID(),
    quote,
    text: text.trim(),
    nickname,
    ts: Date.now(),
    likes: 0,
  };
  const comments = readComments(page);
  comments.push(comment);
  writeComments(page, comments);
  return NextResponse.json({ ok: true, comment });
}

/* ============ DELETE /api/comments?page=...&id=...（管理员） ============ */

export async function DELETE(req: Request) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const page = searchParams.get("page") ?? "";
  const id = searchParams.get("id") ?? "";
  if (!isValidPage(page) || !id) {
    return NextResponse.json({ error: "参数非法" }, { status: 400 });
  }
  const comments = readComments(page);
  const next = comments.filter((c) => c.id !== id);
  if (next.length === comments.length) {
    return NextResponse.json({ error: "评论不存在" }, { status: 404 });
  }
  writeComments(page, next);
  return NextResponse.json({ ok: true });
}

/* ============ PATCH /api/comments  body: { page, id, delta: 1 | -1 }（点赞/取消） ============ */

export async function PATCH(req: Request) {
  let body: { page?: unknown; id?: unknown; delta?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "请求体非法" }, { status: 400 });
  }
  const { page, id, delta } = body;
  if (typeof page !== "string" || !isValidPage(page)) {
    return NextResponse.json({ error: "page 参数非法" }, { status: 400 });
  }
  if (typeof id !== "string" || !id) {
    return NextResponse.json({ error: "id 参数非法" }, { status: 400 });
  }
  if (delta !== 1 && delta !== -1) {
    return NextResponse.json({ error: "delta 只能是 1 或 -1" }, { status: 400 });
  }

  const rl = likeRateLimitError(clientIp(req));
  if (rl) {
    return NextResponse.json({ error: rl }, { status: 429 });
  }

  const comments = readComments(page);
  const target = comments.find((c) => c.id === id);
  if (!target) {
    return NextResponse.json({ error: "评论不存在" }, { status: 404 });
  }
  target.likes = Math.max(0, target.likes + delta);
  writeComments(page, comments);
  return NextResponse.json({ ok: true, likes: target.likes });
}
