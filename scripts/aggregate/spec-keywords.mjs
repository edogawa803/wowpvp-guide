/**
 * 39 个专精的关键词映射表 + 文本匹配函数。
 * 键使用 content/meta/classes.json 中的 slug（如 death-knight-unholy），
 * 保证跨职业唯一（specId 如 frost / holy / protection 在不同职业间重复）。
 * 聚合数据中的 specIds 字段存的就是这些 slug，
 * app/specs/[slug]/page.tsx 的 matchesSpec() 同时兼容 slug 与 specId。
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

/** slug → 关键词数组（中英文混排，全部按小写子串匹配） */
export const SPEC_KEYWORDS = {
  "death-knight-unholy": [
    "邪dk", "邪迪凯", "邪恶死骑", "邪恶死亡骑士", "邪系死骑",
    "unholy death knight", "unholy dk", "unholy",
  ],
  "death-knight-frost": [
    "冰dk", "冰迪凯", "冰霜死亡骑士", "冰霜死骑",
    "frost death knight", "frost dk",
  ],
  "warrior-fury": ["狂暴战", "狂暴战士", "fury warrior", "fury"],
  "warrior-arms": ["武器战", "武器战士", "arms warrior", "arms"],
  "warrior-protection": ["防战", "防护战士", "protection warrior", "prot warrior"],
  "paladin-retribution": [
    "惩戒骑", "惩戒圣骑士", "惩戒",
    "retribution paladin", "retribution", "ret paladin",
  ],
  "paladin-holy": ["奶骑", "神圣圣骑士", "holy paladin"],
  "paladin-protection": ["防骑", "防护圣骑士", "protection paladin", "prot paladin"],
  "hunter-beast-mastery": [
    "兽王猎", "野兽控制猎人", "野兽控制", "兽王",
    "beast mastery", "beast-mastery", "bm hunter",
  ],
  "hunter-marksmanship": ["射击猎", "射击猎人", "marksmanship", "marksman"],
  "hunter-survival": ["生存猎", "生存猎人", "survival hunter", "survival"],
  "shaman-elemental": ["元素萨", "元素萨满", "电萨", "elemental shaman", "elemental"],
  "shaman-enhancement": ["增强萨", "增强萨满", "enhancement shaman", "enhancement"],
  "shaman-restoration": [
    "奶萨", "恢复萨", "恢复萨满",
    "restoration shaman", "resto shaman",
  ],
  "evoker-devastation": ["湮灭唤魔师", "湮灭", "devastation evoker", "devastation"],
  "evoker-augmentation": ["增辉唤魔师", "增辉", "augmentation"],
  "evoker-preservation": ["恩护唤魔师", "恩护", "奶龙", "preservation"],
  "druid-balance": ["平衡德", "平衡德鲁伊", "鸟德", "咕咕", "balance druid", "balance"],
  "druid-feral": ["野德", "野性德鲁伊", "猫德", "feral"],
  "druid-restoration": [
    "奶德", "恢复德", "恢复德鲁伊",
    "restoration druid", "resto druid",
  ],
  "druid-guardian": ["熊德", "守护德鲁伊", "熊t", "guardian"],
  "rogue-subtlety": ["敏锐贼", "敏锐潜行者", "敏锐", "subtlety", "sub rogue"],
  "rogue-assassination": [
    "奇袭贼", "奇袭潜行者", "刺杀贼", "奇袭",
    "assassination",
  ],
  "rogue-outlaw": ["狂徒贼", "狂徒潜行者", "狂徒", "outlaw"],
  "demon-hunter-devourer": ["噬灭恶魔猎手", "噬灭", "devourer"],
  "demon-hunter-havoc": ["浩劫恶魔猎手", "浩劫", "havoc"],
  "monk-windwalker": ["踏风武僧", "踏风", "windwalker"],
  "monk-mistweaver": ["织雾武僧", "织雾", "龙僧", "奶僧", "mistweaver"],
  "monk-fistweaver": ["鹤僧", "fistweaver"],
  "mage-frost": ["冰法", "冰霜法师", "frost mage"],
  "mage-fire": ["火法", "火焰法师", "fire mage"],
  "mage-arcane": ["奥法", "奥术法师", "arcane mage", "arcane"],
  "warlock-affliction": ["痛苦术", "痛苦术士", "affliction"],
  "warlock-destruction": ["毁灭术", "毁灭术士", "destruction"],
  "warlock-demonology": ["恶魔术", "恶魔术士", "demonology"],
  "priest-shadow": ["暗牧", "暗影牧师", "shadow priest", "shadow"],
  "priest-holy": ["神牧", "神圣牧师", "holy priest"],
  "priest-discipline-oracle": [
    "戒律牧", "戒律牧师", "白戒律", "神谕者",
    "discipline priest", "discipline", "oracle",
  ],
  "priest-discipline-voidweaver": ["黑戒律", "虚空编织者", "voidweaver"],
};

/* ---- 启动时与 content/meta/classes.json 对照，确保覆盖全部 39 个专精 ---- */
function loadClassMeta() {
  try {
    const raw = fs.readFileSync(
      path.join(ROOT, "content", "meta", "classes.json"),
      "utf8"
    );
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

const classMeta = loadClassMeta();
export const ALL_SPEC_SLUGS = classMeta.flatMap((cls) =>
  (cls.specs || []).map((s) => s.slug)
);

const missing = ALL_SPEC_SLUGS.filter((slug) => !SPEC_KEYWORDS[slug]);
const extra = Object.keys(SPEC_KEYWORDS).filter(
  (slug) => !ALL_SPEC_SLUGS.includes(slug)
);
if (missing.length > 0) {
  console.warn(`[spec-keywords] 警告：以下专精缺少关键词映射：${missing.join(", ")}`);
}
if (extra.length > 0) {
  console.warn(`[spec-keywords] 警告：以下映射键在 classes.json 中不存在：${extra.join(", ")}`);
}

/* 预处理：关键词统一小写，长的优先（避免短词先吞掉匹配语义） */
const PREPARED = Object.entries(SPEC_KEYWORDS).map(([slug, keywords]) => ({
  slug,
  keywords: [...keywords].map((k) => k.toLowerCase()).sort((a, b) => b.length - a.length),
}));

/**
 * 输入任意文本（标题、摘要、正文），返回命中的专精 slug 数组（去重）。
 * @param {string} text
 * @returns {string[]}
 */
export function matchSpecIds(text) {
  if (!text || typeof text !== "string") return [];
  const haystack = text.toLowerCase();
  const hits = [];
  for (const { slug, keywords } of PREPARED) {
    if (keywords.some((k) => haystack.includes(k))) hits.push(slug);
  }
  return hits;
}
