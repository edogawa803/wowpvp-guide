/**
 * 抓取 B站 UP 主最新视频 → data/aggregation/bilibili-videos.json
 * 输出契约：[{ bvid, title, url, cover, upName, mid, date, duration }]
 *
 * 流程：
 * 1. 取匿名 cookie（首页 Set-Cookie + x/frontend/finger/spi 的 buvid3/buvid4）。
 * 2. data/admin-config.json 中 mid 为 null 的 UP 主，先用用户搜索接口解析 mid，
 *    并把解析到的 mid 回写 admin-config.json（其余字段不动）。
 * 3. 从 x/web-interface/nav 取 wbi_img 的 img_key/sub_key，按公开 wbi 算法生成
 *    w_rid，调用 x/space/wbi/arc/search 拉每个 UP 主最新 20 条视频。
 * 风控（code -352 / -412 等）时优雅降级：不写视频文件、保留原文件，
 * 但已解析的 mid 仍会回写，并打印原因。
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT_FILE = path.join(ROOT, "data", "aggregation", "bilibili-videos.json");
const CONFIG_FILE = path.join(ROOT, "data", "admin-config.json");

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

/* wbi 混淆表（bilibili 公开算法） */
const MIXIN_TAB = [
  46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43, 5, 49,
  33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13, 37, 48, 7, 16, 24, 55, 40,
  61, 26, 17, 0, 1, 60, 51, 30, 4, 22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11,
  36, 20, 34, 44, 52,
];

function mixinKey(imgKey, subKey) {
  const raw = imgKey + subKey;
  return MIXIN_TAB.map((i) => raw[i]).join("").slice(0, 32);
}

function wbiSign(params, mixin) {
  const enc = (v) => encodeURIComponent(String(v).replace(/[!'()*]/g, ""));
  const query = Object.keys(params)
    .sort()
    .map((k) => `${enc(k)}=${enc(params[k])}`)
    .join("&");
  const wRid = crypto.createHash("md5").update(query + mixin).digest("hex");
  return `${query}&w_rid=${wRid}`;
}

async function apiGet(url, cookie, referer) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": UA,
      Cookie: cookie,
      Referer: referer || "https://www.bilibili.com",
      Accept: "application/json, text/plain, */*",
    },
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** 收集匿名 cookie：bilibili 首页 Set-Cookie + finger/spi 的 buvid3/buvid4 */
async function buildCookie() {
  const home = await fetch("https://www.bilibili.com/", {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(20_000),
  });
  const setCookies =
    typeof home.headers.getSetCookie === "function" ? home.headers.getSetCookie() : [];
  const parts = setCookies.map((c) => c.split(";")[0]);
  try {
    const spi = await apiGet(
      "https://api.bilibili.com/x/frontend/finger/spi",
      parts.join("; ")
    );
    if (spi.code === 0 && spi.data) {
      if (spi.data.b_3) parts.push(`buvid3=${spi.data.b_3}`);
      if (spi.data.b_4) parts.push(`buvid4=${spi.data.b_4}`);
    }
  } catch (err) {
    console.warn(`[bilibili] finger/spi 获取失败（继续尝试）：${err.message}`);
  }
  return parts.join("; ");
}

/** 用户搜索接口解析 UP 主 mid */
async function resolveMid(name, cookie) {
  const url = `https://api.bilibili.com/x/web-interface/search/type?search_type=bili_user&keyword=${encodeURIComponent(name)}`;
  const data = await apiGet(url, cookie, "https://search.bilibili.com");
  if (data.code !== 0) throw new Error(`搜索接口 code=${data.code} ${data.message || ""}`);
  const results = data?.data?.result;
  if (!Array.isArray(results) || results.length === 0) {
    throw new Error("搜索无结果");
  }
  // 优先完全同名，其次第一条
  const exact = results.find((r) => String(r.uname).trim() === name);
  return (exact || results[0]).mid;
}

function toDateString(created) {
  const n = Number(created);
  if (!Number.isFinite(n) || n <= 0) return "";
  const ms = n > 1e12 ? n : n * 1000;
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

function normalizeCover(pic) {
  if (!pic) return "";
  return pic.startsWith("//") ? `https:${pic}` : pic.replace(/^http:\/\//, "https://");
}

async function main() {
  let config;
  try {
    config = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
  } catch (err) {
    console.warn(`[bilibili] 读取 admin-config.json 失败：${err.message}`);
    process.exitCode = 1;
    return;
  }
  const ups = Array.isArray(config.bilibiliUps) ? config.bilibiliUps : [];
  if (ups.length === 0) {
    console.warn("[bilibili] admin-config.json 中未配置 bilibiliUps，跳过。");
    return;
  }

  const cookie = await buildCookie();

  /* ---- 第一步：解析 mid 为 null 的 UP 主，并回写配置 ---- */
  let configChanged = false;
  for (const up of ups) {
    if (up.mid !== null && up.mid !== undefined && up.mid !== "") continue;
    try {
      console.log(`[bilibili] 解析 UP 主「${up.name}」的 mid ...`);
      const mid = await resolveMid(up.name, cookie);
      up.mid = mid;
      configChanged = true;
      console.log(`[bilibili] 「${up.name}」→ mid ${mid}`);
    } catch (err) {
      console.warn(`[bilibili] 解析「${up.name}」mid 失败：${err.message}`);
    }
  }
  if (configChanged) {
    try {
      fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2) + "\n", "utf8");
      console.log("[bilibili] 已把解析到的 mid 回写 data/admin-config.json");
    } catch (err) {
      console.warn(`[bilibili] 回写 admin-config.json 失败：${err.message}`);
    }
  }

  /* ---- 第二步：取 wbi key ---- */
  let mixin;
  try {
    const nav = await apiGet("https://api.bilibili.com/x/web-interface/nav", cookie);
    const wbiImg = nav?.data?.wbi_img;
    if (!wbiImg?.img_url || !wbiImg?.sub_url) throw new Error("nav 未返回 wbi_img");
    const imgKey = wbiImg.img_url.split("/").pop().split(".")[0];
    const subKey = wbiImg.sub_url.split("/").pop().split(".")[0];
    mixin = mixinKey(imgKey, subKey);
  } catch (err) {
    console.warn(`[bilibili] 获取 wbi key 失败：${err.message}；保留原 bilibili-videos.json 不动。`);
    process.exitCode = 1;
    return;
  }

  /* ---- 第三步：逐个 UP 主拉取最新 20 视频 ---- */
  const allVideos = [];
  let anyFailed = false;
  for (const up of ups) {
    const mid = up.mid;
    if (mid === null || mid === undefined || mid === "") {
      console.warn(`[bilibili] 「${up.name}」mid 未解析，跳过视频抓取。`);
      anyFailed = true;
      continue;
    }
    try {
      const params = {
        mid,
        ps: 20,
        pn: 1,
        order: "pubdate",
        platform: "web",
        web_location: 1550101,
        wts: Math.floor(Date.now() / 1000),
      };
      const query = wbiSign(params, mixin);
      const url = `https://api.bilibili.com/x/space/wbi/arc/search?${query}`;
      const data = await apiGet(url, cookie, `https://space.bilibili.com/${mid}`);
      if (data.code !== 0) {
        throw new Error(`code=${data.code} ${data.message || ""}（可能触发风控）`);
      }
      const vlist = data?.data?.list?.vlist || [];
      for (const v of vlist) {
        allVideos.push({
          bvid: v.bvid,
          title: String(v.title || "").trim(),
          url: `https://www.bilibili.com/video/${v.bvid}`,
          cover: normalizeCover(v.pic),
          upName: String(v.author || up.name).trim(),
          mid: Number(mid),
          date: toDateString(v.created),
          duration: String(v.length || ""),
        });
      }
      console.log(`[bilibili] 「${up.name}」抓到 ${vlist.length} 条视频`);
      // 轻微限速，降低风控概率
      await new Promise((r) => setTimeout(r, 1200));
    } catch (err) {
      anyFailed = true;
      console.warn(`[bilibili] 拉取「${up.name}」视频失败：${err.message}`);
    }
  }

  if (allVideos.length === 0) {
    console.warn(
      "[bilibili] 没有抓到任何视频（可能全部风控/失败）；保留原 bilibili-videos.json 不动。" +
        "已解析的 mid 仍已回写 admin-config.json。"
    );
    process.exitCode = 1;
    return;
  }

  allVideos.sort((a, b) => (a.date < b.date ? 1 : -1));
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(allVideos, null, 2) + "\n", "utf8");
  console.log(
    `[bilibili] 成功：写入 ${allVideos.length} 条视频 → ${path.relative(ROOT, OUT_FILE)}` +
      (anyFailed ? "（部分 UP 主失败，见上方日志）" : "")
  );
}

main().catch((err) => {
  console.warn(`[bilibili] 未预期错误：${err.message}；保留原 bilibili-videos.json 不动。`);
  process.exitCode = 1;
});
