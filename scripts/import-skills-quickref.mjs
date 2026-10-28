/**
 * 从 .tmp/tab1.tsv（关键技能一览表）与 .tmp/tab2.tsv（驱散拆火一览表）
 * 生成 data/skills-quickref.json（技能速查栏目数据源）。
 *
 * tab1 结构：块级级联布局。每个专精一个块（空行分隔），首行 col0=专精简称。
 * 每行第一个非空单元格若在 col0 → 归入当前分类（续行）；
 * 若该行还有后续非空单元格 / 首值在 col1 及以后 → 各开启下一个分类（按表头顺序）。
 * tab2 结构：标准单行多列，col1..16 与表头 16 个分类列位对齐，空列跳过。
 *
 * 用法：node scripts/import-skills-quickref.mjs
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const TAB1 = path.join(ROOT, ".tmp", "tab1.tsv");
const TAB2 = path.join(ROOT, ".tmp", "tab2.tsv");
const OUT = path.join(ROOT, "data", "skills-quickref.json");
const CLASSES = JSON.parse(
  fs.readFileSync(path.join(ROOT, "content", "meta", "classes.json"), "utf8")
);

/* ================= 分类定义 ================= */
// tab1：hint 行为下一行引入分类的说明（与旧 skills-table.json 一致）
const CATS1 = [
  { name: "位移", hint: null },
  { name: "打断", hint: null },
  {
    name: "控制",
    hint: "（红色击晕、橙色瘫痪、紫色迷惑、蓝色沉默、绿色定身、褐色缴械、黑色击飞其他）",
  },
  {
    name: "免控解控",
    hint: "（红色击晕、橙色瘫痪、紫色迷惑、蓝色沉默、绿色定身、褐色缴械、粉色击飞、黑色其他）",
  },
  { name: "爆发", hint: "（红色大爆发，紫色中爆发，绿色小爆发）" },
  { name: "减伤", hint: "（红色大减伤，紫色中减伤，绿色小减伤）" },
  {
    name: "致死驱散类",
    hint: "（红色流血，橙色疾病，绿色中毒，紫色诅咒，蓝色魔法，黑色进攻，褐色致死）",
  },
  { name: "代表选手", hint: null },
];

// tab2：17 列，顺序与表头级联出现顺序一致
const CATS2 = [
  { name: "应对坍缩之星", hint: "（噬灭DH坍缩之星应对）" },
  { name: "魔法", hint: "（防御驱散）" },
  { name: "进攻驱散", hint: "（牧萨龙）" },
  { name: "疾病", hint: "（骑龙僧牧）" },
  { name: "中毒", hint: "（骑龙僧德）" },
  { name: "诅咒", hint: "（萨龙德法）" },
  { name: "流血", hint: "（龙、生存猎）" },
  { name: "控制拆火", hint: "（除打断、控制断以外）" },
  { name: "是否缴械", hint: null },
  { name: "打断", hint: null },
  { name: "出勇士之矛", hint: null },
  { name: "治疗驱散痛苦无常", hint: null },
  { name: "治疗应对日光缠绕", hint: null },
  { name: "应对冰霜射线", hint: null },
  { name: "应对冰冻陷阱", hint: "（硬控猎人断连招除外）" },
  { name: "应对拉盲龙喷冰柱", hint: null },
  { name: "拆根基", hint: null },
];

/* ================= 简称 → slug 映射 ================= */
const SKIP = new Set(["防战", "防骑", "熊德", "增辉龙", "通用"]);
const SPEC_MAP = {
  邪DK: "death-knight-unholy",
  冰DK: "death-knight-frost",
  武器战: "warrior-arms",
  狂暴战: "warrior-fury",
  惩戒骑: "paladin-retribution",
  奶骑: "paladin-holy",
  兽王猎: "hunter-beast-mastery",
  射击猎: "hunter-marksmanship",
  生存猎: "hunter-survival",
  元素萨: "shaman-elemental",
  增强萨: "shaman-enhancement",
  奶萨: "shaman-restoration",
  湮灭龙: "evoker-devastation",
  奶龙: "evoker-preservation",
  鸟德: "druid-balance",
  猫德: "druid-feral",
  野德: "druid-feral",
  奶德: "druid-restoration",
  敏锐贼: "rogue-subtlety",
  刺杀贼: "rogue-assassination",
  狂徒贼: "rogue-outlaw",
  噬灭DH: "demon-hunter-devourer",
  噬灭瞎: "demon-hunter-devourer",
  浩劫DH: "demon-hunter-havoc",
  浩劫瞎: "demon-hunter-havoc",
  踏风僧: "monk-windwalker",
  龙僧: "monk-mistweaver",
  鹤僧: "monk-mistweaver",
  奶僧: "monk-mistweaver",
  冰法: "mage-frost",
  火法: "mage-fire",
  奥法: "mage-arcane",
  痛苦术: "warlock-affliction",
  毁灭术: "warlock-destruction",
  恶魔术: "warlock-demonology",
  暗牧: "priest-shadow",
  神牧: "priest-holy",
  白戒律: "priest-discipline",
  黑戒律: "priest-discipline",
  戒律牧: "priest-discipline",
};

/* ================= 人工校正（抽查后填写） ================= */
// OVERRIDES[专精简称] = { 分类名: [技能文本...] } —— 整体替换该分类解析结果（仅 tab1）
const OVERRIDES = {
  武器战: {
    免控解控: [
      "狂暴之吼（60）-凿击\\恐惧（包括队友），只能解恐惧",
      "狂战士咆哮-狂暴之吼使队友下一次控制时间减半,pvp天赋",
      "剑刃风暴（<90)-免控、解定身",
      "法术反射（22）-魔免一次",
    ],
    爆发: [
      "巨人打击（~35）",
      "天神下凡（~60，20秒）",
      "崩摧（30），巨神兵",
      "剑刃风暴（~35)，屠戮者",
    ],
    减伤: [
      "剑在人在（30%/108）",
      "援护（2层，20%/27），PVP天赋出捍卫",
      "集结呐喊（15%/60~180)",
      "胜利在望（25）",
    ],
    致死驱散类: [
      "致死打击（25%）",
      "打磨利刃（50%），pvp天赋，巨人打击后大致死打击",
    ],
    代表选手: ["magnus/blizo/laros"],
  },
  狂暴战: {
    免控解控: [
      "狂暴之吼（60）-凿击\\恐惧（包括队友），只能解恐惧",
      "狂战士咆哮-狂暴之吼使队友下一次控制时间减半,pvp天赋",
      "剑刃风暴（<90)-免控、解定身",
      "法术反射（22）-魔免一次",
      "介入（27）-减伤、破控",
    ],
    爆发: ["鲁莽+天神下凡（~40，18秒）"],
    减伤: [
      "狂暴回复（30%/108）",
      "援护（2层，20%/27），PVP天赋出捍卫",
      "集结呐喊（15%/60~180)",
      "胜利在望（25）",
    ],
    致死驱散类: ["屠宰场（~15%），pvp天赋"],
    代表选手: ["magnus/laros"],
  },
  暗牧: {
    打断: ["沉默（4/30）"],
    控制: ["心灵尖啸（6/30）", "精神控制（6/-）"],
  },
  奶德: {
    爆发: ["野性之心（120）"],
  },
};

/* ================= 读取 TSV ================= */
function readRows(file) {
  return fs
    .readFileSync(file, "utf8")
    .split(/\r\n|\r|\n/)
    .map((l) => l.split("\t"));
}

/* ================= tab1 解析 ================= */
function parseTab1(rows) {
  const result = new Map(); // name -> CATS1 形状数组（skills 为 string[]）
  let i = 8; // 前 8 行为表头（0..7），第 8 行为空行
  const warnings = [];
  while (i < rows.length) {
    // 找块首行：col0 非空且是已知专精简称
    const cells = rows[i];
    const name = (cells[0] ?? "").trim();
    if (!name) {
      i++;
      continue;
    }
    if (!(name in SPEC_MAP) && !SKIP.has(name)) {
      // 可能是续行被误判；块首行之前不应出现未知 col0
      warnings.push(`tab1 第${i + 1}行未知简称: ${name}`);
      i++;
      continue;
    }
    // 收集块（到空行为止）
    const block = [];
    let j = i;
    while (j < rows.length && rows[j].some((c) => c.trim() !== "")) {
      block.push(rows[j]);
      j++;
    }
    i = j;

    const cats = CATS1.map(() => []);
    let p = -1;
    for (let r = 0; r < block.length; r++) {
      const line = block[r];
      const vals = [];
      for (let c = r === 0 ? 1 : 0; c < line.length; c++) {
        const t = (line[c] ?? "").trim();
        // "-" 是占位空单元格：参与分类推进但不产生技能
        if (t) vals.push({ col: c, text: t, placeholder: t === "-" });
      }
      for (let k = 0; k < vals.length; k++) {
        const { col, text, placeholder } = vals[k];
        if (k === 0 && col === 0 && p >= 0) {
          if (!placeholder) cats[p].push(text); // col0 续行
        } else {
          p++;
          if (p >= CATS1.length) {
            warnings.push(`tab1 ${name}: 分类数超限，「${text}」归入最后一类`);
            p = CATS1.length - 1;
          }
          if (!placeholder) cats[p].push(text);
        }
      }
    }
    // 应用人工校正
    const ov = OVERRIDES[name];
    if (ov) {
      for (const [catName, skills] of Object.entries(ov)) {
        const idx = CATS1.findIndex((c) => c.name === catName);
        if (idx >= 0) cats[idx] = skills;
      }
    }
    result.set(name, cats);
  }
  return { result, warnings };
}

/* ================= tab2 解析 ================= */
function parseTab2(rows) {
  const result = new Map(); // name -> CATS2 形状数组
  const warnings = [];
  // 逻辑行累积：专精首行 + 若干续行（续行 col0 接到上一行最后一个非空列，其后列顺移）
  let curName = null;
  let cur = null; // string[16]
  let lastCol = 0;
  const flush = () => {
    if (curName && cur) {
      result.set(
        curName,
        cur.map((t) => (t ? [t] : []))
      );
    }
    curName = null;
    cur = null;
    lastCol = 0;
  };
  for (let i = 11; i < rows.length; i++) {
    const line = rows[i];
    const name = (line[0] ?? "").trim();
    const isNewSpec = name && (name in SPEC_MAP || SKIP.has(name));
    if (isNewSpec) {
      flush();
      if (SKIP.has(name)) continue;
      curName = name;
      cur = CATS2.map(() => "");
      for (let k = 0; k < CATS2.length; k++) {
        const t = (line[k + 1] ?? "").trim();
        if (t && t !== "-") {
          cur[k] = t;
          lastCol = k;
        }
      }
      continue;
    }
    // 续行：拼接到当前逻辑行
    if (!cur) {
      if (name) warnings.push(`tab2 第${i + 1}行未知简称: ${name}`);
      continue;
    }
    let maxCol = lastCol;
    for (let c = 0; c < line.length; c++) {
      const t = (line[c] ?? "").trim();
      if (!t || t === "-") continue;
      const target = lastCol + c;
      if (target >= CATS2.length) {
        warnings.push(`tab2 ${curName}: 续行第${i + 1}行超出列范围，忽略「${t}」`);
        continue;
      }
      cur[target] = (cur[target] ?? "") + t;
      if (target > maxCol) maxCol = target;
    }
    lastCol = maxCol;
  }
  flush();
  return { result, warnings };
}


/* ================= 技能名 → spell ID 关联（前 7 类） ================= */
const SPELL_IDS = JSON.parse(
  fs.readFileSync(path.join(ROOT, "data", "spell-ids.json"), "utf8")
);

/** 从行首提取技能名（支持 窒息&绞袭 组合），匹配 spell-ids.json，返回 spells 区间 */
function linkLine(text) {
  const m = text.match(/^[一-龥·]+([&、][一-龥·]+)*/);
  if (!m) return { text };
  const token = m[0];
  if (SPELL_IDS[token] !== undefined) {
    return { text, spells: [{ start: 0, end: token.length, id: SPELL_IDS[token] }] };
  }
  const spells = [];
  let off = 0;
  for (const part of token.split(/([&、])/)) {
    if (part === "&" || part === "、") {
      off += part.length;
      continue;
    }
    if (part && SPELL_IDS[part] !== undefined) {
      spells.push({ start: off, end: off + part.length, id: SPELL_IDS[part] });
    }
    off += part.length;
  }
  return spells.length ? { text, spells } : { text };
}

/* ================= 合并输出 ================= */
const slugInfo = new Map(); // slug -> {classId, specName, order}
let order = 0;
for (const cls of CLASSES) {
  for (const spec of cls.specs) {
    slugInfo.set(spec.slug, {
      classId: cls.id,
      specName: spec.name,
      order: order++,
    });
  }
}

const t1 = parseTab1(readRows(TAB1));
const t2 = parseTab2(readRows(TAB2));

/* ---- t1 合并：slug -> 8 个分类（前 7 类做技能链接） ---- */
const T1_LINK_CATS = 7; // 位移/打断/控制/免控解控/爆发/减伤/致死驱散类
const t1Merged = new Map(); // slug -> [{name,hint,skills:[{text,spells?}],_set}]
function addT1(slug, cats) {
  if (!t1Merged.has(slug)) {
    t1Merged.set(
      slug,
      CATS1.map((c) => ({ name: c.name, hint: c.hint, skills: [], _set: new Set() }))
    );
  }
  const arr = t1Merged.get(slug);
  cats.forEach((skills, idx) => {
    const entry = arr[idx];
    for (const s of skills) {
      if (entry._set.has(s)) continue;
      entry._set.add(s);
      entry.skills.push(idx < T1_LINK_CATS ? linkLine(s) : { text: s });
    }
  });
}

/* ---- t2 列位定义（17 列） ---- */
// 坍缩之星应对
const COLLAPSE = [[0, "应对坍缩之星"]];
// 驱散应对：魔法/进攻驱散/疾病/中毒/诅咒/流血
const DISPEL = [
  [1, "魔法"],
  [2, "进攻驱散"],
  [3, "疾病"],
  [4, "中毒"],
  [5, "诅咒"],
  [6, "流血"],
];
// 拆火应对：控制拆火/是否缴械/打断
const COUNTER = [
  [7, "控制拆火"],
  [8, "缴械"],
  [9, "打断"],
];
// 独立分类：列位 -> 展示名
const SOLO = [
  [10, "出勇士之矛"],
  [11, "驱散痛苦无常"],
  [12, "应对日光术"],
  [13, "应对冰霜射线"],
  [14, "应对冰冻陷阱"],
  [15, "应对冰DK"],
  [16, "如何拆根基"],
];

/* ---- t2 合并：slug -> {dispel:[], counter:[], solo:Map} ---- */
const t2Merged = new Map();
function addT2(slug, cols) {
  if (!t2Merged.has(slug)) {
    t2Merged.set(slug, {
      collapse: [],
      dispel: [],
      counter: [],
      solo: new Map(),
      _set: new Set(),
    });
  }
  const e = t2Merged.get(slug);
  for (const [idx, label] of COLLAPSE) {
    const t = (cols[idx] ?? [])[0];
    if (t && !e._set.has("x" + label + t)) {
      e._set.add("x" + label + t);
      e.collapse.push({ text: t });
    }
  }
  for (const [idx, label] of DISPEL) {
    const t = (cols[idx] ?? [])[0];
    if (t && !e._set.has("d" + label + t)) {
      e._set.add("d" + label + t);
      e.dispel.push({ label, text: t });
    }
  }
  for (const [idx, label] of COUNTER) {
    const t = (cols[idx] ?? [])[0];
    if (t && !e._set.has("c" + label + t)) {
      e._set.add("c" + label + t);
      e.counter.push({ label, text: t });
    }
  }
  for (const [idx, name] of SOLO) {
    const t = (cols[idx] ?? [])[0];
    if (!t) continue;
    if (!e.solo.has(name)) e.solo.set(name, []);
    if (!e._set.has("s" + name + t)) {
      e._set.add("s" + name + t);
      e.solo.get(name).push({ text: t });
    }
  }
}

const unmatched = [];
for (const [name, cats] of t1.result) {
  const slug = SPEC_MAP[name];
  if (!slugInfo.has(slug)) {
    unmatched.push(`tab1 ${name} -> ${slug}`);
    continue;
  }
  addT1(slug, cats);
}
for (const [name, cats] of t2.result) {
  const slug = SPEC_MAP[name];
  if (!slugInfo.has(slug)) {
    unmatched.push(`tab2 ${name} -> ${slug}`);
    continue;
  }
  addT2(slug, cats);
}

/* ---- 组装输出 ---- */
const allSlugs = new Set([...t1Merged.keys(), ...t2Merged.keys()]);
const specs = [...allSlugs]
  .map((slug) => {
    const info = slugInfo.get(slug);
    const categories = [];
    const t1cats = t1Merged.get(slug) ?? [];
    for (const c of t1cats) {
      if (c.skills.length === 0) continue;
      categories.push({
        name: c.name,
        hint: c.hint,
        source: "t1",
        skills: c.skills,
      });
    }
    const t2e = t2Merged.get(slug);
    if (t2e) {
      if (t2e.collapse.length) {
        categories.push({
          name: "应对坍缩之星",
          hint: "（噬灭DH坍缩之星应对）",
          source: "t2",
          skills: t2e.collapse,
        });
      }
      if (t2e.dispel.length) {
        categories.push({
          name: "驱散应对",
          hint: "（魔法 / 进攻驱散 / 疾病 / 中毒 / 诅咒 / 流血）",
          source: "t2",
          skills: t2e.dispel,
        });
      }
      if (t2e.counter.length) {
        categories.push({
          name: "拆火应对",
          hint: "（控制拆火 / 缴械 / 打断）",
          source: "t2",
          skills: t2e.counter,
        });
      }
      for (const [, name] of SOLO) {
        const skills = t2e.solo.get(name);
        if (skills && skills.length) {
          categories.push({ name, hint: null, source: "t2", skills });
        }
      }
    }
    return {
      specSlug: slug,
      classId: info.classId,
      specName: info.specName,
      categories,
      _order: info.order,
    };
  })
  .sort((a, b) => a._order - b._order)
  .map(({ _order, ...rest }) => rest);

const out = {
  source: {
    name: "腾讯文档《至暗之夜12.1S2赛季 PVP一表通》",
    url: "https://docs.qq.com/sheet/DUnhBd3F5bmdmSUpw",
    updated: "2026-10-28",
  },
  specs,
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n", "utf8");

/* ================= 审计输出 ================= */
console.log(`✅ 已生成 ${OUT}`);
console.log(`   专精数: ${specs.length}`);
console.log(
  `   分类总数: ${specs.reduce((n, s) => n + s.categories.length, 0)}`
);
if (t1.warnings.length) console.log("⚠️ tab1 警告:", t1.warnings);
if (t2.warnings.length) console.log("⚠️ tab2 警告:", t2.warnings);
if (unmatched.length) console.log("⚠️ 未匹配:", unmatched);

// 链接命中率统计
let linked = 0,
  total = 0;
for (const s of specs) {
  for (const c of s.categories) {
    if (c.source !== "t1" || c.name === "代表选手") continue;
    for (const k of c.skills) {
      total++;
      if (k.spells) linked++;
    }
  }
}
console.log(`   技能链接命中: ${linked}/${total}`);

// 每个专精的紧凑解析结果，供人工抽查
console.log("\n===== 抽查用解析结果 =====");
for (const s of specs) {
  console.log(`\n### ${s.specName} (${s.specSlug})`);
  for (const c of s.categories) {
    console.log(
      `  [${c.source}] ${c.name}: ${c.skills
        .map((k) => (k.label ? `${k.label}:${k.text}` : k.text))
        .join(" / ")}`
    );
  }
}
