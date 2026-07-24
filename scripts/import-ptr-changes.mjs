// PVP近期改动（12.1PTR前瞻）导入脚本
// 数据源：根目录「至暗之夜12.1S2赛季 PVP一表通.xlsx」第 1 个 sheet（12.1PTR前瞻）
// 说明：该文件为腾讯文档导出，openpyxl 读不了（样式 bug），此处手工解析
//       xl/sharedStrings.xml + xl/worksheets/sheet1.xml（t="s" 单元格值是 sharedStrings 索引）。
// 输出：data/ptr-changes.json
// 用法：node scripts/import-ptr-changes.mjs   （幂等，可复跑）
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const XLSX_PATH = path.join(ROOT, "至暗之夜12.1S2赛季 PVP一表通.xlsx");
const CLASSES_PATH = path.join(ROOT, "content", "meta", "classes.json");
const OUT_PATH = path.join(ROOT, "data", "ptr-changes.json");

/** updated 字段年份（至暗之夜 12.1 S2 赛季 PTR 周期） */
const SEASON_YEAR = 2026;

/* ============ 专精简称 → slug 映射 ============ */
const SLUG_MAP = {
  通用PVP: "general",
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
  浩劫瞎: "demon-hunter-havoc",
  踏风僧: "monk-windwalker",
  龙僧: "monk-mistweaver",
  鹤僧: "monk-fistweaver",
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
};

/** 源表中出现过的等价别名（同一专精的另一种叫法，可安全归并） */
const SLUG_ALIASES = {
  野德: "druid-feral", // = 猫德
  浩劫DH: "demon-hunter-havoc", // = 浩劫瞎
  噬灭DH: "demon-hunter-devourer", // = 噬灭瞎
};

function resolveSlug(shortName) {
  return SLUG_MAP[shortName] ?? SLUG_ALIASES[shortName] ?? null;
}

/* ============ 最小 ZIP 读取（无第三方依赖） ============ */
function readZipEntries(filePath) {
  const buf = fs.readFileSync(filePath);
  // 从尾部扫描 EOCD（End of Central Directory）签名
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("不是有效的 ZIP/xlsx 文件（找不到 EOCD）");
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
      if (!e) throw new Error(`ZIP 内找不到文件：${name}`);
      const lh = e.localOffset;
      if (buf.readUInt32LE(lh) !== 0x04034b50)
        throw new Error(`本地文件头损坏：${name}`);
      const nLen = buf.readUInt16LE(lh + 26);
      const xLen = buf.readUInt16LE(lh + 28);
      const start = lh + 30 + nLen + xLen;
      const raw = buf.subarray(start, start + e.compSize);
      if (e.method === 0) return raw.toString("utf8");
      if (e.method === 8) return zlib.inflateRawSync(raw).toString("utf8");
      throw new Error(`不支持的压缩方式 ${e.method}：${name}`);
    },
  };
}

/* ============ 最小 XML 解析 ============ */
function unescapeXml(s) {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** 解析 sharedStrings.xml → 字符串数组（剔除拼音/注音 rPh 段，拼接所有 <t>） */
function parseSharedStrings(xml) {
  const strings = [];
  const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let m;
  while ((m = siRe.exec(xml)) !== null) {
    const block = m[1].replace(/<rPh\b[\s\S]*?<\/rPh>/g, "");
    let text = "";
    const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let tm;
    while ((tm = tRe.exec(block)) !== null) text += unescapeXml(tm[1]);
    strings.push(text);
  }
  return strings;
}

function colLetterToNum(letters) {
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}

/** 解析 sheet1.xml → Map<"行:列", string>（仅非空单元格） */
function parseSheet(xml, sharedStrings) {
  const grid = new Map();
  const rowRe = /<row\b[^>]*\br="(\d+)"[^>]*>([\s\S]*?)<\/row>/g;
  let rm;
  while ((rm = rowRe.exec(xml)) !== null) {
    const rowNum = parseInt(rm[1], 10);
    const body = rm[2];
    const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cm;
    while ((cm = cellRe.exec(body)) !== null) {
      const attrs = cm[1];
      const inner = cm[2] ?? "";
      const rMatch = /\br="([A-Z]+)\d+"/.exec(attrs);
      if (!rMatch) continue;
      const col = colLetterToNum(rMatch[1]);
      const tMatch = /\bt="(\w+)"/.exec(attrs);
      const cellType = tMatch ? tMatch[1] : "n";
      let value = null;
      const vMatch = /<v>([\s\S]*?)<\/v>/.exec(inner);
      if (vMatch) {
        value =
          cellType === "s"
            ? sharedStrings[parseInt(vMatch[1], 10)] ?? ""
            : unescapeXml(vMatch[1]);
      } else if (cellType === "inlineStr") {
        let text = "";
        const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
        let tm;
        while ((tm = tRe.exec(inner)) !== null) text += unescapeXml(tm[1]);
        value = text;
      }
      if (value != null && value.trim() !== "") {
        grid.set(`${rowNum}:${col}`, value);
      }
    }
  }
  return grid;
}

/* ============ 主流程 ============ */
function main() {
  if (!fs.existsSync(XLSX_PATH)) {
    console.error(`找不到源文件：${XLSX_PATH}`);
    process.exit(1);
  }

  const zip = readZipEntries(XLSX_PATH);
  const sharedStrings = parseSharedStrings(zip.read("xl/sharedStrings.xml"));
  const grid = parseSheet(zip.read("xl/worksheets/sheet1.xml"), sharedStrings);

  // 第 1 行：日期列头（第 1 列为空，后续非空单元格即日期）
  const dateCols = [];
  for (const [key, value] of grid) {
    const [r, c] = key.split(":").map(Number);
    if (r === 1 && c >= 2) dateCols.push({ col: c, date: value.trim() });
  }
  dateCols.sort((a, b) => a.col - b.col);
  if (dateCols.length === 0) {
    console.error("第 1 行未找到任何日期列头");
    process.exit(1);
  }
  const dates = dateCols.map((d) => d.date);
  // 每个日期的列区间：[日期列, 下一日期列)——区间内的评论列一并归入该日改动
  const ranges = dateCols.map((d, i) => ({
    date: d.date,
    from: d.col,
    to: i + 1 < dateCols.length ? dateCols[i + 1].col - 1 : 999,
  }));

  // 职业元数据：slug → { classId, 官方专精名 }，以及排序权重
  const classes = JSON.parse(fs.readFileSync(CLASSES_PATH, "utf8"));
  const slugInfo = new Map();
  classes.forEach((cls, ci) => {
    (cls.specs || []).forEach((spec, si) => {
      slugInfo.set(spec.slug, {
        classId: cls.id,
        specName: spec.name,
        order: ci * 100 + si,
      });
    });
  });

  // 第 2 行起：专精行
  let maxRow = 1;
  for (const key of grid.keys()) {
    const r = Number(key.split(":")[0]);
    if (r > maxRow) maxRow = r;
  }

  const rows = [];
  const unmatched = [];
  let changeCount = 0;

  for (let r = 2; r <= maxRow; r++) {
    const shortName = (grid.get(`${r}:1`) ?? "").trim();
    if (!shortName) continue;
    const slug = resolveSlug(shortName);
    if (!slug) {
      const hasContent = ranges.some(({ from, to }) => {
        for (let c = from; c <= to; c++) if (grid.get(`${r}:${c}`)) return true;
        return false;
      });
      unmatched.push({ row: r, shortName, hasContent });
      continue;
    }

    const changes = [];
    for (const { date, from, to } of ranges) {
      const parts = [];
      for (let c = from; c <= to; c++) {
        const v = grid.get(`${r}:${c}`);
        if (v && v.trim()) parts.push(v.trim());
      }
      if (parts.length > 0) {
        changes.push({ date, content: parts.join("\n") });
      }
    }
    if (changes.length === 0) continue; // 空内容专精不收录
    changeCount += changes.length;

    if (slug === "general") {
      rows.push({
        specSlug: "general",
        classId: "general",
        specName: "通用PVP",
        order: -1,
        changes,
      });
    } else {
      const info = slugInfo.get(slug);
      rows.push({
        specSlug: slug,
        classId: info?.classId ?? slug.split("-")[0],
        specName: info?.specName ?? shortName,
        order: info?.order ?? 9999,
        changes,
      });
    }
  }

  rows.sort((a, b) => a.order - b.order);
  for (const row of rows) delete row.order;

  // updated：取最后一个日期列（如「7月24日PTR」→ 2026-07-24）
  const lastDate = dates[dates.length - 1];
  const dm = /(\d{1,2})月(\d{1,2})日/.exec(lastDate);
  const updated = dm
    ? `${SEASON_YEAR}-${String(dm[1]).padStart(2, "0")}-${String(dm[2]).padStart(2, "0")}`
    : "";

  const output = { dates, updated, rows };
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2) + "\n", "utf8");

  console.log(`✅ 已生成 ${path.relative(ROOT, OUT_PATH)}`);
  console.log(`   日期列：${dates.join("、")}（更新日期 ${updated}）`);
  console.log(`   导入专精：${rows.length} 个（含通用PVP），改动条目共 ${changeCount} 条`);
  if (unmatched.length > 0) {
    console.log(`   ⚠️ 未匹配行（${unmatched.length}）：`);
    for (const u of unmatched) {
      console.log(
        `      第 ${u.row} 行「${u.shortName}」${u.hasContent ? "（有改动内容，未导入）" : "（无内容）"}`
      );
    }
  } else {
    console.log("   全部行均已匹配。");
  }
}

main();
