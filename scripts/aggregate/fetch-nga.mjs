/**
 * 抓取 NGA 刀锋山（fid=272）精华帖 → data/aggregation/nga-threads.json
 * 输出契约：[{ id, title, url, author, date, digest, specIds[] }]
 * 只保留 data/admin-config.json 中 ngaCutoffDate 之后的帖子。
 * NGA 反爬严格（访客不能访问 / __output=8 需要登录），
 * 任何失败都优雅降级：保留原文件不动、打印原因、绝不崩溃。
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { matchSpecIds } from "./spec-keywords.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT_FILE = path.join(ROOT, "data", "aggregation", "nga-threads.json");
const CONFIG_FILE = path.join(ROOT, "data", "admin-config.json");

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

/** 多个候选入口：bbs.nga.cn 与镜像域名，__output=8 JSON 接口与 lite=js */
const CANDIDATE_URLS = [
  "https://bbs.nga.cn/thread.php?fid=272&recommend=1&order_by=postdatedesc&admin=1&__output=8",
  "https://ngabbs.com/thread.php?fid=272&recommend=1&order_by=postdatedesc&admin=1&__output=8",
  "https://nga.178.com/thread.php?fid=272&recommend=1&order_by=postdatedesc&admin=1&__output=8",
  "https://bbs.nga.cn/thread.php?fid=272&recommend=1&order_by=postdatedesc&admin=1&lite=js",
  "https://ngabbs.com/thread.php?fid=272&recommend=1&order_by=postdatedesc&admin=1&lite=js",
  // 兜底：不带精华过滤的版块列表
  "https://bbs.nga.cn/thread.php?fid=272&__output=8",
  "https://ngabbs.com/thread.php?fid=272&__output=8",
];

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
  } catch {
    return {};
  }
}

/** NGA 接口返回 GBK 编码文本，需手动解码 */
async function fetchTextGbk(url) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": UA,
      Referer: "https://bbs.nga.cn/",
      Accept: "*/*",
      Cookie: `guestJs=${Math.floor(Date.now() / 1000)}`,
    },
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  try {
    return new TextDecoder("gbk").decode(buf);
  } catch {
    return buf.toString("utf8");
  }
}

/** 从接口文本中解析 JSON（__output=8 直接是 JSON；lite=js 包了一层赋值） */
function extractJson(text) {
  const trimmed = text.trim();
  if (trimmed.startsWith("{")) return JSON.parse(trimmed);
  const marker = "window.script_muti_get_var_store=";
  const idx = trimmed.indexOf(marker);
  if (idx >= 0) return JSON.parse(trimmed.slice(idx + marker.length));
  throw new Error("无法识别的返回格式");
}

/** NGA __output=8 结构：data.__T = { tid: { tid, subject, author, postdate, ... } } */
function parseThreads(payload) {
  const table = payload?.data?.__T;
  if (!table || typeof table !== "object") {
    throw new Error("返回 JSON 中没有 data.__T 主题列表");
  }
  return Object.values(table).filter(
    (t) => t && typeof t === "object" && (t.tid || t.subject)
  );
}

function toDateString(postdate) {
  // postdate 可能是 unix 秒或毫秒或字符串
  const n = Number(postdate);
  if (!Number.isFinite(n) || n <= 0) return "";
  const ms = n > 1e12 ? n : n * 1000;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

async function main() {
  const config = readConfig();
  const cutoff = typeof config.ngaCutoffDate === "string" ? config.ngaCutoffDate : "";
  console.log(`[nga] 判定起始日期 ngaCutoffDate = ${cutoff || "（未配置，不过滤）"}`);

  const errors = [];
  for (const url of CANDIDATE_URLS) {
    try {
      console.log(`[nga] 尝试 ${url} ...`);
      const text = await fetchTextGbk(url);
      if (text.includes("访客不能直接访问") || text.includes("ERROR:15")) {
        throw new Error("访客不能直接访问（刀锋山版块要求登录态）");
      }
      const payload = extractJson(text);
      if (payload?.error) {
        throw new Error(`接口返回错误：${JSON.stringify(payload.error).slice(0, 120)}`);
      }
      const threads = parseThreads(payload);

      const items = [];
      for (const t of threads) {
        const tid = String(t.tid ?? "").trim();
        const title = String(t.subject ?? "").trim();
        const date = toDateString(t.postdate);
        if (!tid || !title || !date) continue;
        if (cutoff && date < cutoff) continue;
        const author = String(t.author ?? "").trim();
        const digest = String(t.digest ?? t.tpcurl ?? "").replace(/<[^>]+>/g, "").trim();
        items.push({
          id: `nga-${tid}`,
          title,
          url: `https://bbs.nga.cn/read.php?tid=${tid}`,
          author,
          date,
          digest: digest.slice(0, 200),
          specIds: matchSpecIds(`${title} ${digest}`),
        });
      }
      items.sort((a, b) => (a.date < b.date ? 1 : -1));

      fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
      fs.writeFileSync(OUT_FILE, JSON.stringify(items, null, 2) + "\n", "utf8");
      console.log(
        `[nga] 成功：写入 ${items.length} 条精华帖（cutoff ${cutoff || "无"} 之后）→ ${path.relative(ROOT, OUT_FILE)}`
      );
      return;
    } catch (err) {
      errors.push(`${url} → ${err.message}`);
      console.warn(`[nga] 该入口失败：${err.message}`);
    }
  }

  console.warn("[nga] 全部入口均失败，保留原 nga-threads.json 不动。原因：");
  for (const e of errors) console.warn(`  - ${e}`);
  process.exitCode = 1;
}

main().catch((err) => {
  console.warn(`[nga] 未预期错误：${err.message}；保留原 nga-threads.json 不动。`);
  process.exitCode = 1;
});
