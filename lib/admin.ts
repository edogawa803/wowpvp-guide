import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { cookies } from "next/headers";

/* ============ 常量 ============ */

export const ADMIN_COOKIE = "wowpvp_admin";
export const DEFAULT_ADMIN_PASSWORD = "wowpvp-admin";

const DATA_ROOT = path.join(process.cwd(), "data");
const ADMIN_CONFIG_PATH = path.join(DATA_ROOT, "admin-config.json");
const AGGREGATION_DIR = path.join(DATA_ROOT, "aggregation");

export const AGGREGATION_KEYS = [
  "patch-notes",
  "nga-threads",
  "bilibili-videos",
] as const;
export type AggregationKey = (typeof AGGREGATION_KEYS)[number];

/* ============ 类型 ============ */

export interface BilibiliUp {
  name: string;
  mid: string | number;
}

export interface AdminConfig {
  currentSeason: string;
  ngaCutoffDate: string;
  bilibiliUps: BilibiliUp[];
  adminPassword?: string;
  [key: string]: unknown;
}

/* ============ 容错 JSON 读写 ============ */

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

/* ============ data/admin-config.json ============ */

const CONFIG_DEFAULTS: AdminConfig = {
  currentSeason: "",
  ngaCutoffDate: "",
  bilibiliUps: [],
};

/** 读取管理配置；文件不存在或损坏时返回默认值（含默认密码逻辑由调用方处理） */
export function readAdminConfig(): AdminConfig {
  const raw = readJsonFile<Record<string, unknown>>(ADMIN_CONFIG_PATH, {});
  return {
    ...CONFIG_DEFAULTS,
    ...raw,
    bilibiliUps: Array.isArray(raw.bilibiliUps)
      ? (raw.bilibiliUps as BilibiliUp[])
      : [],
  };
}

/**
 * 更新管理配置的可编辑字段（currentSeason / ngaCutoffDate / bilibiliUps），
 * 其余字段（尤其是 adminPassword）原样保留。
 */
export function writeAdminConfigEditable(patch: {
  currentSeason?: string;
  ngaCutoffDate?: string;
  bilibiliUps?: BilibiliUp[];
}): AdminConfig {
  const existing = readJsonFile<Record<string, unknown>>(ADMIN_CONFIG_PATH, {});
  const merged: Record<string, unknown> = { ...CONFIG_DEFAULTS, ...existing };
  if (patch.currentSeason !== undefined)
    merged.currentSeason = String(patch.currentSeason);
  if (patch.ngaCutoffDate !== undefined)
    merged.ngaCutoffDate = String(patch.ngaCutoffDate);
  if (patch.bilibiliUps !== undefined)
    merged.bilibiliUps = Array.isArray(patch.bilibiliUps)
      ? patch.bilibiliUps
          .filter(
            (u) => u && typeof u === "object" && String(u.name ?? "").trim()
          )
          .map((u) => ({ name: String(u.name).trim(), mid: String(u.mid ?? "").trim() }))
      : [];
  writeJsonFile(ADMIN_CONFIG_PATH, merged);
  return readAdminConfig();
}

/* ============ 登录态校验 ============ */

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(`wowpvp:${password}`).digest("hex");
}

/** 当前生效的管理员密码（配置缺失时用默认密码） */
export function getAdminPassword(): string {
  const pw = readAdminConfig().adminPassword;
  return typeof pw === "string" && pw.length > 0 ? pw : DEFAULT_ADMIN_PASSWORD;
}

/** 登录成功后写入 cookie 的值（密码哈希，避免明文落 cookie） */
export function expectedCookieValue(): string {
  return hashPassword(getAdminPassword());
}

/** 校验当前请求是否已登录（Server Component / Route Handler 通用） */
export async function isAdminAuthed(): Promise<boolean> {
  try {
    const store = await cookies();
    const value = store.get(ADMIN_COOKIE)?.value;
    return typeof value === "string" && value === expectedCookieValue();
  } catch {
    return false;
  }
}

/* ============ data/aggregation/*.json ============ */

export function isAggregationKey(key: string): key is AggregationKey {
  return (AGGREGATION_KEYS as readonly string[]).includes(key);
}

/** 读取聚合数据；文件不存在或损坏时返回空数组 */
export function readAggregation(key: AggregationKey): Record<string, unknown>[] {
  const data = readJsonFile<unknown>(
    path.join(AGGREGATION_DIR, `${key}.json`),
    []
  );
  return Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
}

/** 覆盖写入聚合数据（自动创建目录） */
export function writeAggregation(
  key: AggregationKey,
  entries: Record<string, unknown>[]
): void {
  writeJsonFile(
    path.join(AGGREGATION_DIR, `${key}.json`),
    Array.isArray(entries) ? entries : []
  );
}
