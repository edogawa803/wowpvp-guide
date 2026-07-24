#!/usr/bin/env node
/**
 * import-skills-table.mjs
 * 从腾讯文档导出的《至暗之夜12.1S2赛季 PVP一表通.xlsx》「关键技能一览表」(sheet2)
 * 解析生成 data/skills-table.json。
 *
 * 背景：该 xlsx 由 QQ 文档导出，styles.xml 有 bug，openpyxl 直接读取会报错，
 * 因此这里手工解析 zip 内的 xl/sharedStrings.xml 与 xl/worksheets/sheet2.xml。
 * 纯 Node 实现（内置 fs/zlib），可重复运行：
 *   node scripts/import-skills-table.mjs
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const XLSX_PATH = path.join(ROOT, "至暗之夜12.1S2赛季 PVP一表通.xlsx");
const CLASSES_PATH = path.join(ROOT, "content", "meta", "classes.json");
const OUT_PATH = path.join(ROOT, "data", "skills-table.json");

/* ================= 极简 xlsx(zip) 读取 ================= */

function readZipEntries(filePath) {
  const buf = fs.readFileSync(filePath);
  // 定位 EOCD (End of Central Directory)
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("不是有效的 zip/xlsx 文件");
  const count = buf.readUInt16LE(eocd + 10);
  let offset = buf.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(offset) !== 0x02014b50) break;
    const method = buf.readUInt16LE(offset + 10);
    const compSize = buf.readUInt32LE(offset + 20);
    const nameLen = buf.readUInt16LE(offset + 28);
    const extraLen = buf.readUInt16LE(offset + 30);
    const commentLen = buf.readUInt16LE(offset + 32);
    const localOffset = buf.readUInt32LE(offset + 42);
    const name = buf.toString("utf8", offset + 46, offset + 46 + nameLen);
    entries.set(name, { method, compSize, localOffset });
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return {
    read(name) {
      const e = entries.get(name);
      if (!e) throw new Error(`zip 内找不到 ${name}`);
      const lo = e.localOffset;
      if (buf.readUInt32LE(lo) !== 0x04034b50) throw new Error("local header 损坏");
      const nLen = buf.readUInt16LE(lo + 26);
      const xLen = buf.readUInt16LE(lo + 28);
      const dataStart = lo + 30 + nLen + xLen;
      const raw = buf.subarray(dataStart, dataStart + e.compSize);
      if (e.method === 0) return raw;
      if (e.method === 8) return zlib.inflateRawSync(raw);
      throw new Error(`不支持的压缩方式 ${e.method}`);
    },
  };
}

/* ================= XML 解析（regex 级，足够应对表格） ================= */

function decodeXml(s) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function parseSharedStrings(xml) {
  const strings = [];
  const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let m;
  while ((m = siRe.exec(xml))) {
    const inner = m[1];
    let text = "";
    const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let t;
    while ((t = tRe.exec(inner))) text += decodeXml(t[1]);
    strings.push(text);
  }
  return strings;
}

function colToIndex(letters) {
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n; // 1-based
}

function parseSheet(xml, sharedStrings) {
  // rows: Map<rowNumber, Map<colIndex, string>>
  const rows = new Map();
  const cRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
  let m;
  while ((m = cRe.exec(xml))) {
    const attrs = m[1];
    const inner = m[2] ?? "";
    const rMatch = /\br="([A-Z]+)(\d+)"/.exec(attrs);
    if (!rMatch) continue;
    const col = colToIndex(rMatch[1]);
    const row = Number(rMatch[2]);
    const tMatch = /\bt="([^"]+)"/.exec(attrs);
    const type = tMatch ? tMatch[1] : "n";
    let value = "";
    if (type === "s") {
      const v = /<v>(\d+)<\/v>/.exec(inner);
      if (v) value = sharedStrings[Number(v[1])] ?? "";
    } else if (type === "inlineStr") {
      const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
      let t;
      while ((t = tRe.exec(inner))) value += decodeXml(t[1]);
    } else {
      const v = /<v>([\s\S]*?)<\/v>/.exec(inner);
      if (v) value = decodeXml(v[1]);
    }
    if (!rows.has(row)) rows.set(row, new Map());
    rows.get(row).set(col, value);
  }
  return rows;
}

/* ================= 简称 → slug 映射 ================= */
/* 值为数组时表示该行是通用行，同时写入多个专精（如「奶僧」→ 龙僧+鹤僧） */
const SPEC_MAP = {
  邪DK: "death-knight-unholy",
  冰DK: "death-knight-frost",
  武器战: "warrior-arms",
  狂暴战: "warrior-fury",
  防战: "warrior-protection",
  惩戒骑: "paladin-retribution",
  奶骑: "paladin-holy",
  防骑: "paladin-protection",
  兽王猎: "hunter-beast-mastery",
  射击猎: "hunter-marksmanship",
  生存猎: "hunter-survival",
  元素萨: "shaman-elemental",
  增强萨: "shaman-enhancement",
  奶萨: "shaman-restoration",
  湮灭龙: "evoker-devastation",
  增辉龙: "evoker-augmentation",
  奶龙: "evoker-preservation",
  鸟德: "druid-balance",
  猫德: "druid-feral",
  熊德: "druid-guardian",
  奶德: "druid-restoration",
  敏锐贼: "rogue-subtlety",
  刺杀贼: "rogue-assassination",
  狂徒贼: "rogue-outlaw",
  噬灭瞎: "demon-hunter-devourer",
  噬灭DH: "demon-hunter-devourer",
  浩劫瞎: "demon-hunter-havoc",
  浩劫DH: "demon-hunter-havoc",
  踏风僧: "monk-windwalker",
  龙僧: "monk-mistweaver",
  鹤僧: "monk-fistweaver",
  奶僧: ["monk-mistweaver", "monk-fistweaver"],
  冰法: "mage-frost",
  火法: "mage-fire",
  奥法: "mage-arcane",
  痛苦术: "warlock-affliction",
  毁灭术: "warlock-destruction",
  恶魔术: "warlock-demonology",
  暗牧: "priest-shadow",
  神牧: "priest-holy",
  白戒律: "priest-discipline-oracle",
  黑戒律: "priest-discipline-voidweaver",
  戒律牧: ["priest-discipline-oracle", "priest-discipline-voidweaver"],
};

/* 数据列：B..I 对应 8 个技能类别（J 列 S1 四件套为过期数据，不导入） */
const CATEGORY_COLS = [2, 3, 4, 5, 6, 7, 8, 9];

function splitHeader(raw) {
  const lines = String(raw ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
  if (lines.length === 0) return { name: "", hint: "" };
  if (lines.length > 1) return { name: lines[0], hint: lines.slice(1).join("\n") };
  // 单行表头：尝试在「（」处拆出说明
  const idx = lines[0].indexOf("（");
  if (idx > 0) return { name: lines[0].slice(0, idx).trim(), hint: lines[0].slice(idx).trim() };
  return { name: lines[0], hint: "" };
}

function splitSkills(raw) {
  return String(raw ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((text) => ({ text }));
}

/* ================= 主流程 ================= */

function main() {
  if (!fs.existsSync(XLSX_PATH)) {
    console.error(`找不到源文件：${XLSX_PATH}`);
    process.exit(1);
  }
  const zip = readZipEntries(XLSX_PATH);
  const sharedStrings = parseSharedStrings(zip.read("xl/sharedStrings.xml").toString("utf8"));
  const rows = parseSheet(zip.read("xl/worksheets/sheet2.xml").toString("utf8"), sharedStrings);

  const classes = JSON.parse(fs.readFileSync(CLASSES_PATH, "utf8"));
  const specIndex = new Map(); // slug -> { classId, specName, order }
  let order = 0;
  for (const cls of classes) {
    for (const spec of cls.specs) {
      specIndex.set(spec.slug, { classId: cls.id, specName: spec.name, order: order++ });
    }
  }

  // 表头（第 2 行）
  const headerRow = rows.get(2);
  if (!headerRow) throw new Error("sheet2 第 2 行表头缺失");
  const categories = CATEGORY_COLS.map((col) => splitHeader(headerRow.get(col) ?? ""));

  // 数据行（第 3 行起）
  const bySlug = new Map(); // slug -> entry
  const unmatchedRows = [];
  let totalSkillLines = 0;
  const sortedRowNums = [...rows.keys()].filter((r) => r >= 3).sort((a, b) => a - b);
  for (const r of sortedRowNums) {
    const row = rows.get(r);
    const rawName = String(row.get(1) ?? "").trim().replace(/\*+$/, "").trim();
    if (!rawName) continue;
    const mapped = SPEC_MAP[rawName];
    if (!mapped) {
      unmatchedRows.push(`第 ${r} 行「${rawName}」`);
      continue;
    }
    const cats = categories.map((cat, i) => ({
      name: cat.name,
      hint: cat.hint,
      skills: splitSkills(row.get(CATEGORY_COLS[i]) ?? ""),
    }));
    const slugs = Array.isArray(mapped) ? mapped : [mapped];
    for (const slug of slugs) {
      const meta = specIndex.get(slug);
      if (!meta) {
        unmatchedRows.push(`第 ${r} 行「${rawName}」→ slug ${slug} 不在 classes.json`);
        continue;
      }
      bySlug.set(slug, {
        specSlug: slug,
        classId: meta.classId,
        specName: meta.specName,
        categories: cats,
      });
    }
    totalSkillLines += cats.reduce((n, c) => n + c.skills.length, 0);
  }

  // 按 classes.json 顺序输出
  const result = [...bySlug.values()].sort(
    (a, b) => specIndex.get(a.specSlug).order - specIndex.get(b.specSlug).order
  );

  const missingSpecs = [...specIndex.keys()].filter((slug) => !bySlug.has(slug));

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(result, null, 2) + "\n", "utf8");

  console.log(`✅ 已生成 ${path.relative(ROOT, OUT_PATH)}`);
  console.log(`   导入专精条目：${result.length}（源表数据行 ${sortedRowNums.length} 行）`);
  console.log(`   技能行总数：${totalSkillLines}`);
  console.log(`   技能类别：${categories.map((c) => c.name).join(" / ")}`);
  if (missingSpecs.length) {
    console.log(`   ⚠ 源表未覆盖的专精（${missingSpecs.length}）：${missingSpecs.join("、")}`);
  }
  if (unmatchedRows.length) {
    console.log(`   ⚠ 无法映射的行：${unmatchedRows.join("；")}`);
  }
}

main();
