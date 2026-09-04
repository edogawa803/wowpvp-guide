/**
 * 抓取 exwind.net 蓝帖/热修列表 → data/aggregation/patch-notes.json
 * 输出契约：[{ id, date, title, url, source: "exwind", summary, specIds[] }]
 * 失败时保留原文件不动，并在控制台说明原因。
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { matchSpecIds } from "./spec-keywords.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT_FILE = path.join(ROOT, "data", "aggregation", "patch-notes.json");
const LIST_URL = "https://exwind.net/blue";
const MAX_ITEMS = 30;

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

function decodeEntities(text) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&hellip;/g, "…")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

function stripTags(html) {
  return decodeEntities(html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

/** 解析蓝帖列表页 HTML → 条目数组 */
function parseList(html) {
  const items = [];
  // 新版卡片：<a href="/post/blue/{id}" ...> 整块卡片，
  // 日期 span.text-xs（含 YYYY-MM-DD），标题 div.font-bold text-lg，摘要 div.text-sm line-clamp-2
  const cardRe =
    /<a href="\/post\/blue\/(\d+)"[\s\S]*?<span class="text-xs"[^>]*>([\s\S]*?)<\/span>[\s\S]*?<div class="font-bold text-lg[^"]*"[^>]*>([\s\S]*?)<\/div>[\s\S]*?<div class="text-sm line-clamp-2"[^>]*>([\s\S]*?)<\/div>/g;
  let m;
  while ((m = cardRe.exec(html)) !== null) {
    const [, num, rawDate, rawTitle, rawSummary] = m;
    const title = stripTags(rawTitle);
    const summary = stripTags(rawSummary).slice(0, 200);
    const dateMatch = rawDate.trim().match(/(\d{4}-\d{2}-\d{2})/);
    const date = dateMatch ? dateMatch[1] : "";
    if (!title || !date) continue;
    items.push({
      id: `exwind-${num}`,
      date,
      title,
      url: `https://exwind.net/post/blue/${num}`,
      source: "exwind",
      summary,
      specIds: matchSpecIds(`${title} ${summary}`),
    });
    if (items.length >= MAX_ITEMS) break;
  }
  return items;
}

async function main() {
  console.log(`[exwind] 抓取 ${LIST_URL} ...`);
  let html;
  try {
    const res = await fetch(LIST_URL, {
      headers: { "User-Agent": UA, "Accept-Language": "zh-CN,zh;q=0.9" },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    html = await res.text();
  } catch (err) {
    console.warn(`[exwind] 请求失败：${err.message}；保留原 patch-notes.json 不动。`);
    process.exitCode = 1;
    return;
  }

  const items = parseList(html);
  if (items.length === 0) {
    console.warn("[exwind] 页面结构解析结果为空（站点可能改版）；保留原 patch-notes.json 不动。");
    process.exitCode = 1;
    return;
  }

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(items, null, 2) + "\n", "utf8");
  console.log(`[exwind] 成功：写入 ${items.length} 条蓝帖/热修 → ${path.relative(ROOT, OUT_FILE)}`);
}

main().catch((err) => {
  console.warn(`[exwind] 未预期错误：${err.message}；保留原 patch-notes.json 不动。`);
  process.exitCode = 1;
});
