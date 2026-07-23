/**
 * migrate-content.mjs
 * 一次性内容迁移脚本：把飞书导出的《12.1至暗之夜S1赛季PVP全专精指南.md》
 * 拆分为网站内容文件：
 *   - content/specs/<slug>.md   39 个专精章节（带 YAML frontmatter）
 *   - content/guides/<slug>.md  4 个通用章节
 *   - content/meta/classes.json 13 个职业元数据
 *
 * 用法：node scripts/migrate-content.mjs
 * 只写入 content/ 目录，不触碰其他文件。
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, '12.1至暗之夜S1赛季PVP全专精指南.md');
const UPDATED = '2026-07-22';

/* ---------------- 1. 读取并按一级标题拆分（保护代码块） ---------------- */
const raw = readFileSync(SRC, 'utf8').replace(/\r\n/g, '\n');
const lines = raw.split('\n');

// 标记每行是否在代码块内
const inCode = new Array(lines.length).fill(false);
{
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^```/.test(lines[i])) {
      inCode[i] = true; // 围栏行本身也不清洗
      fence = !fence;
      continue;
    }
    inCode[i] = fence;
  }
}

// 按 H1 切块
const chunks = []; // { heading, lines[] }
let cur = null;
for (let i = 0; i < lines.length; i++) {
  if (!inCode[i] && /^# /.test(lines[i])) {
    cur = { heading: lines[i].slice(2).trim(), startLine: i + 1, lines: [] };
    chunks.push(cur);
  } else if (cur) {
    cur.lines.push({ text: lines[i], code: inCode[i] });
  }
}

/* ---------------- 2. 飞书转义符清洗 ---------------- */
const PH = '\uE000'; // 占位符：保护 \\
function unescapeLine(s) {
  return s
    .replace(/\\\\/g, PH)
    .replace(/\\([!"#$%&'()*+,\-./:;<=>?@[\]^_`{|}~])/g, '$1')
    .replace(new RegExp(PH, 'g'), '\\');
}
function cleanChunk(chunk) {
  return chunk.lines
    .map((l) => (l.code ? l.text : unescapeLine(l.text)))
    .join('\n')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();
}

/* ---------------- 3. 专精映射表（按文档章节顺序） ---------------- */
// numeral: 章节编号（一、二、……）
const CLASSES = {
  'death-knight': { name: '死亡骑士', color: '#C41E3A' },
  warrior: { name: '战士', color: '#C69B6D' },
  paladin: { name: '圣骑士', color: '#F48CBA' },
  hunter: { name: '猎人', color: '#AAD372' },
  shaman: { name: '萨满祭司', color: '#0070DD' },
  evoker: { name: '唤魔师', color: '#33937F' },
  druid: { name: '德鲁伊', color: '#FF7C0A' },
  rogue: { name: '潜行者', color: '#FFF468' },
  'demon-hunter': { name: '恶魔猎手', color: '#A330C9' },
  monk: { name: '武僧', color: '#00FF98' },
  mage: { name: '法师', color: '#3FC7EB' },
  warlock: { name: '术士', color: '#8788EE' },
  priest: { name: '牧师', color: '#FFFFFF' },
};

// [numeral, classId, specId, title(中文), role]
const SPEC_TABLE = [
  ['一', 'death-knight', 'unholy', '邪恶死亡骑士', 'dps'],
  ['二', 'death-knight', 'frost', '冰霜死亡骑士', 'dps'],
  ['三', 'warrior', 'fury', '狂暴战士', 'dps'],
  ['四', 'warrior', 'arms', '武器战士', 'dps'],
  ['五', 'paladin', 'retribution', '惩戒圣骑士', 'dps'],
  ['六', 'hunter', 'beast-mastery', '野兽控制猎人', 'dps'],
  ['七', 'hunter', 'marksmanship', '射击猎人', 'dps'],
  ['八', 'hunter', 'survival', '生存猎人', 'dps'],
  ['九', 'shaman', 'elemental', '元素萨满', 'dps'],
  ['十', 'shaman', 'enhancement', '增强萨满', 'dps'],
  ['十一', 'evoker', 'devastation', '湮灭唤魔师', 'dps'],
  ['十二', 'evoker', 'augmentation', '增辉唤魔师', 'dps'],
  ['十三', 'druid', 'balance', '平衡德鲁伊', 'dps'],
  ['十四', 'druid', 'feral', '野性德鲁伊', 'dps'],
  ['十五', 'rogue', 'subtlety', '敏锐潜行者', 'dps'],
  ['十六', 'rogue', 'assassination', '奇袭潜行者', 'dps'],
  ['十七', 'rogue', 'outlaw', '狂徒潜行者', 'dps'],
  ['十八', 'demon-hunter', 'devourer', '噬灭恶魔猎手', 'dps'],
  ['十九', 'demon-hunter', 'havoc', '浩劫恶魔猎手', 'dps'],
  ['二十', 'monk', 'windwalker', '踏风武僧', 'dps'],
  ['二十一', 'mage', 'frost', '冰霜法师', 'dps'],
  ['二十二', 'mage', 'fire', '火焰法师', 'dps'],
  ['二十三', 'mage', 'arcane', '奥术法师', 'dps'],
  ['二十四', 'warlock', 'affliction', '痛苦术士', 'dps'],
  ['二十五', 'warlock', 'destruction', '毁灭术士', 'dps'],
  ['二十六', 'warlock', 'demonology', '恶魔术士', 'dps'],
  ['二十七', 'priest', 'shadow', '暗影牧师', 'dps'],
  ['二十八', 'paladin', 'holy', '神圣圣骑士', 'healer'],
  ['二十九', 'shaman', 'restoration', '恢复萨满', 'healer'],
  ['三十', 'evoker', 'preservation', '恩护唤魔师', 'healer'],
  ['三十一', 'druid', 'restoration', '恢复德鲁伊', 'healer'],
  ['三十二', 'monk', 'mistweaver', '织雾武僧（龙僧）', 'healer'],
  ['三十三', 'monk', 'fistweaver', '织雾武僧（鹤僧）', 'healer'],
  ['三十四', 'priest', 'holy', '神圣牧师', 'healer'],
  ['三十五', 'priest', 'discipline-oracle', '戒律牧师（神谕者·白戒律）', 'healer'],
  ['三十六', 'priest', 'discipline-voidweaver', '戒律牧师（虚空编织者·黑戒律）', 'healer'],
  ['三十七', 'druid', 'guardian', '守护德鲁伊', 'tank'],
  ['三十八', 'paladin', 'protection', '防护圣骑士', 'tank'],
  ['三十九', 'warrior', 'protection', '防护战士', 'tank'],
];

const GUIDE_TABLE = [
  { match: /^强度排行/, slug: 'tier-list', title: '强度排行（5月20日）' },
  { match: /^零、PVP装备获取/, slug: 'pvp-gearing', title: 'PVP装备获取' },
  { match: /^零-2、/, slug: 'useful-websites', title: '常用网站' },
  { match: /^零-3、/, slug: 'race-choice', title: '关于种族选择的补充' },
];

/* ---------------- 4. 分类各 chunk ---------------- */
const anomalies = [];
const specChunks = new Map(); // numeral -> { chunk, extra[] }
const guideChunks = new Map(); // slug -> chunk
let guardianExtra = null;

for (const chunk of chunks) {
  const h = unescapeLine(chunk.heading);
  if (h.startsWith('12.1至暗之夜')) continue; // 文档总标题，跳过

  const guide = GUIDE_TABLE.find((g) => g.match.test(h));
  if (guide) {
    guideChunks.set(guide.slug, chunk);
    continue;
  }

  if (/^3月14日大砍/.test(h)) {
    guardianExtra = chunk; // 熊德被砍说明，并入 druid-guardian
    continue;
  }

  const m = h.match(/^([一二三四五六七八九十]+)、/);
  if (m && SPEC_TABLE.some(([n]) => n === m[1])) {
    specChunks.set(m[1], chunk);
    continue;
  }

  anomalies.push(`未识别的章节: "${h}" (源文件第 ${chunk.startLine} 行)`);
}

/* ---------------- 5. 写出文件 ---------------- */
const stats = { specs: [], guides: [], totalImages: 0 };
const imgRe = /!\[[^\]]*\]\((https:\/\/internal-api-drive-stream\.feishu\.cn[^)]+)\)/g;

function countImages(md) {
  const n = (md.match(imgRe) || []).length;
  stats.totalImages += n;
  return n;
}

mkdirSync(join(ROOT, 'content/specs'), { recursive: true });
mkdirSync(join(ROOT, 'content/guides'), { recursive: true });
mkdirSync(join(ROOT, 'content/meta'), { recursive: true });

// 5a. 专精文件
SPEC_TABLE.forEach(([numeral, classId, specId, title, role], idx) => {
  const slug = `${classId}-${specId}`;
  const chunk = specChunks.get(numeral);
  if (!chunk) {
    anomalies.push(`缺少专精章节: ${numeral} (${slug})`);
    return;
  }
  let body = cleanChunk(chunk);
  // 熊德：源文档中「三十七、~~熊德~~」标题下无正文，正文在随后的
  // 一级标题「3月14日大砍，退出PVP」之下，将其降级为二级标题并入本章节
  if (slug === 'druid-guardian' && guardianExtra) {
    const extra = cleanChunk(guardianExtra);
    body = `## ${unescapeLine(guardianExtra.heading)}\n\n` + (body ? body + '\n\n' + extra : extra);
  }
  const md =
    `---\n` +
    `title: "${title}"\n` +
    `classId: "${classId}"\n` +
    `specId: "${specId}"\n` +
    `role: "${role}"\n` +
    `updated: ${UPDATED}\n` +
    `order: ${idx + 1}\n` +
    `---\n\n` +
    `# ${title}\n\n` +
    body +
    '\n';
  writeFileSync(join(ROOT, 'content/specs', `${slug}.md`), md, 'utf8');
  const images = countImages(md);
  stats.specs.push({ slug, title, role, order: idx + 1, lines: md.split('\n').length, images });
});

// 5b. 通用章节
for (const g of GUIDE_TABLE) {
  const chunk = guideChunks.get(g.slug);
  if (!chunk) {
    anomalies.push(`缺少通用章节: ${g.slug}`);
    continue;
  }
  const md =
    `---\n` +
    `title: "${g.title}"\n` +
    `updated: ${UPDATED}\n` +
    `---\n\n` +
    `# ${g.title}\n\n` +
    cleanChunk(chunk) +
    '\n';
  writeFileSync(join(ROOT, 'content/guides', `${g.slug}.md`), md, 'utf8');
  const images = countImages(md);
  stats.guides.push({ slug: g.slug, title: g.title, lines: md.split('\n').length, images });
}

// 5c. classes.json（按职业首次出现顺序）
const classOrder = [];
const classSpecs = {};
for (const [numeral, classId, specId, title, role] of SPEC_TABLE) {
  if (!classSpecs[classId]) {
    classSpecs[classId] = [];
    classOrder.push(classId);
  }
  classSpecs[classId].push({ specId, slug: `${classId}-${specId}`, name: title, role });
}
const classesJson = classOrder.map((id) => ({
  id,
  name: CLASSES[id].name,
  color: CLASSES[id].color,
  specs: classSpecs[id],
}));
writeFileSync(
  join(ROOT, 'content/meta/classes.json'),
  JSON.stringify(classesJson, null, 2) + '\n',
  'utf8'
);

/* ---------------- 6. 报告 ---------------- */
console.log('=== 迁移完成 ===');
console.log(`专精文件: ${stats.specs.length}/39`);
console.log(`通用章节: ${stats.guides.length}/4`);
console.log(`职业元数据: ${classesJson.length} 个职业`);
console.log(`图片总数(internal-api-drive-stream): ${stats.totalImages}`);
console.log('\n--- 各文件图片分布 ---');
for (const s of [...stats.guides, ...stats.specs]) {
  console.log(`  ${s.slug}.md  ${s.images} 张  (${s.lines} 行)`);
}
console.log('\n--- classes.json 概要 ---');
for (const c of classesJson) {
  console.log(`  ${c.id} (${c.name}) ${c.color}  specs: ${c.specs.map((s) => s.specId).join(', ')}`);
}
if (anomalies.length) {
  console.log('\n!!! 解析异常 !!!');
  anomalies.forEach((a) => console.log('  - ' + a));
  process.exitCode = 1;
} else {
  console.log('\n无解析异常。');
}
