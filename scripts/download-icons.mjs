#!/usr/bin/env node
/**
 * 下载魔兽世界官方职业/专精图标到 public/icons/，并生成
 * components/icons-manifest.ts（slug → 本地图标路径映射）。
 *
 * 幂等：已存在且非空的文件直接跳过；可反复运行。
 * 数据源：暴雪官方渲染 CDN（EU）
 *   https://render.worldofwarcraft.com/eu/icons/56/<icon>.jpg
 *
 * 用法：node scripts/download-icons.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "public", "icons");
const MANIFEST_PATH = path.join(ROOT, "components", "icons-manifest.ts");
const CDN = "https://render.worldofwarcraft.com/eu/icons/56";

/* 职业 id（classes.json）→ CDN 图标文件名 */
const CLASSES = [
  ["death-knight", "deathknight"],
  ["demon-hunter", "demonhunter"],
  ["druid", "druid"],
  ["evoker", "evoker"],
  ["hunter", "hunter"],
  ["mage", "mage"],
  ["monk", "monk"],
  ["paladin", "paladin"],
  ["priest", "priest"],
  ["rogue", "rogue"],
  ["shaman", "shaman"],
  ["warlock", "warlock"],
  ["warrior", "warrior"],
];

/* 专精 slug → 标志性技能图标候选（按优先级探测，全部 404 则回退职业图标） */
const SPEC_CANDIDATES = {
  "death-knight-unholy": [
    "spell_deathknight_unholypresence",
    "spell_deathknight_scourgestrike",
    "spell_shadow_raisedead",
    "ability_creature_disease_02",
  ],
  "death-knight-frost": [
    "spell_deathknight_frostpresence",
    "spell_deathknight_frostfever",
    "spell_frost_freezingbreath",
  ],
  "warrior-fury": [
    "ability_warrior_innerrage",
    "ability_warrior_rampage",
    "spell_nature_bloodlust",
    "ability_ghoulfrenzy",
  ],
  "warrior-arms": [
    "ability_warrior_colossussmash",
    "ability_warrior_savageblow",
    "ability_warrior_sunder",
    "ability_warrior_warcry",
  ],
  "warrior-protection": [
    "ability_warrior_defensivestance",
    "inv_shield_06",
    "ability_warrior_shieldwall",
    "ability_defend",
  ],
  "paladin-retribution": [
    "spell_holy_auraoflight",
    "ability_paladin_divinestorm",
    "spell_holy_crusaderstrike",
    "ability_paladin_bladeofjustice",
  ],
  "paladin-holy": [
    "spell_holy_holybolt",
    "spell_holy_flashheal",
    "spell_holy_lightsgrace",
    "spell_holy_sealofsalvation",
  ],
  "paladin-protection": [
    "spell_holy_devotionaura",
    "ability_paladin_shieldofthetemplar",
    "spell_holy_sealofprotection",
    "inv_shield_05",
  ],
  "hunter-beast-mastery": [
    "ability_hunter_bestialdiscipline",
    "ability_hunter_beasttaming",
    "ability_druid_ferociousbite",
  ],
  "hunter-marksmanship": [
    "ability_hunter_focusedaim",
    "ability_marksmanship",
    "ability_hunter_snipershot",
    "inv_spear_07",
  ],
  "hunter-survival": [
    "ability_hunter_camouflage",
    "ability_hunter_explosiveshot",
    "ability_hunter_swiftstrike",
  ],
  "shaman-elemental": [
    "spell_nature_lightning",
    "spell_fire_elementaldevastation",
    "spell_nature_chainlightning",
    "spell_shaman_thunderstorm",
  ],
  "shaman-enhancement": [
    "spell_nature_lightningshield",
    "spell_shaman_improvelavalash",
    "spell_shaman_improvedstormstrike",
  ],
  "shaman-restoration": [
    "spell_nature_magicimmunity",
    "spell_nature_healingwavegreater",
    "spell_nature_healingtouch",
    "spell_nature_healingway",
  ],
  "evoker-devastation": [
    "ability_evoker_disintegrate",
    "ability_evoker_azurestrike",
    "ability_evoker_firebreath",
    "ability_evoker_essenceburst",
  ],
  "evoker-augmentation": [
    "ability_evoker_ebonmight",
    "ability_evoker_oppressingroar",
    "ability_evoker_blessingofthebronze",
    "ability_evoker_spatialparadox",
  ],
  "evoker-preservation": [
    "ability_evoker_dreamflight",
    "ability_evoker_echo",
    "ability_evoker_livingflame",
    "ability_evoker_emeraldblossom",
  ],
  "druid-balance": [
    "spell_nature_starfall",
    "ability_druid_eclipse",
    "spell_arcane_starfire",
    "ability_druid_lunarguidance",
  ],
  "druid-feral": [
    "ability_druid_rake",
    "ability_druid_ravage",
    "ability_ambush",
    "ability_druid_mangle2",
  ],
  "druid-restoration": [
    "spell_nature_healingtouch",
    "ability_druid_flourish",
    "spell_nature_resistnature",
    "inv_relics_idolofrejuvenation",
  ],
  "druid-guardian": [
    "ability_racial_bearform",
    "ability_druid_demoralizingroar",
    "ability_druid_mangle",
    "spell_nature_stoneclawtotem",
  ],
  "rogue-subtlety": [
    "ability_stealth",
    "ability_rogue_shadowdance",
    "ability_rogue_shadowstep",
    "spell_shadow_charm",
  ],
  "rogue-assassination": [
    "ability_rogue_eviscerate",
    "ability_rogue_deadlybrew",
    "spell_shadow_deathscream",
    "ability_rogue_shadowstrikes",
  ],
  "rogue-outlaw": [
    "ability_rogue_combatreadiness",
    "ability_rogue_rollthebones",
    "inv_weapon_shortblade_38",
  ],
  "demon-hunter-havoc": [
    "ability_demonhunter_specdps",
    "ability_demonhunter_chaosstrike",
    "ability_demonhunter_eyebeam",
    "ability_demonhunter_felblade",
  ],
  "demon-hunter-devourer": [
    "ability_demonhunter_soulcleave4",
    "ability_demonhunter_soulcleave",
    "ability_demonhunter_soulcleave2",
    "ability_demonhunter_soulcarver",
  ],
  "monk-windwalker": [
    "monk_stance_whitetiger",
    "ability_monk_tigerpalm",
    "ability_monk_risingsunkick",
    "ability_monk_jab",
  ],
  "monk-mistweaver": [
    "spell_monk_envelopingmist",
    "monk_stance_wiseserpent",
    "ability_monk_surgingmist",
    "spell_monk_revival",
  ],
  "monk-fistweaver": [
    "ability_monk_cracklingjadelightning",
    "monk_stance_redcrane",
    "ability_monk_tigerpalm",
    "spell_monk_envelopingmist",
  ],
  "mage-frost": [
    "spell_frost_frostbolt02",
    "spell_frost_frostbolt",
    "spell_frost_frozenorb",
    "spell_frost_frostarmor02",
  ],
  "mage-fire": [
    "spell_fire_firebolt02",
    "spell_fire_firebolt",
    "spell_fire_flamebolt",
    "spell_fire_incinerate",
  ],
  "mage-arcane": [
    "spell_holy_magicalsentry",
    "spell_arcane_blast",
    "spell_arcane_arcanepotency",
  ],
  "warlock-affliction": [
    "spell_shadow_unstableaffliction_3",
    "spell_shadow_curseofsargeras",
    "spell_shadow_deathcoil",
  ],
  "warlock-destruction": [
    "spell_fire_immolation",
    "spell_shadow_rainoffire",
    "spell_fire_burnout",
    "spell_shadow_shadowbolt",
  ],
  "warlock-demonology": [
    "spell_shadow_metamorphosis",
    "spell_shadow_summonfelhunter",
    "spell_shadow_demonicempowerment",
    "spell_shadow_summonvoidwalker",
  ],
  "priest-shadow": [
    "spell_shadow_shadowwordpain",
    "spell_shadow_shadowfiend",
    "spell_shadow_shadowform",
    "spell_shadow_devouringplague",
  ],
  "priest-holy": [
    "spell_holy_guardianspirit",
    "spell_holy_heal02",
    "spell_holy_renew",
    "spell_holy_greaterheal",
  ],
  "priest-discipline-oracle": [
    "spell_holy_powerwordshield",
    "spell_holy_penance",
    "spell_holy_flashheal",
    "spell_holy_wordfortitude",
  ],
  "priest-discipline-voidweaver": [
    "spell_shadow_shadowbolt",
    "spell_shadow_devouringplague",
    "spell_shadow_shadowfiend",
    "spell_shadow_shadowwordpain",
  ],
};

/* 专精 slug → 职业 id（用于回退映射） */
const SPEC_CLASS = {
  "death-knight-unholy": "death-knight",
  "death-knight-frost": "death-knight",
  "warrior-fury": "warrior",
  "warrior-arms": "warrior",
  "warrior-protection": "warrior",
  "paladin-retribution": "paladin",
  "paladin-holy": "paladin",
  "paladin-protection": "paladin",
  "hunter-beast-mastery": "hunter",
  "hunter-marksmanship": "hunter",
  "hunter-survival": "hunter",
  "shaman-elemental": "shaman",
  "shaman-enhancement": "shaman",
  "shaman-restoration": "shaman",
  "evoker-devastation": "evoker",
  "evoker-augmentation": "evoker",
  "evoker-preservation": "evoker",
  "druid-balance": "druid",
  "druid-feral": "druid",
  "druid-restoration": "druid",
  "druid-guardian": "druid",
  "rogue-subtlety": "rogue",
  "rogue-assassination": "rogue",
  "rogue-outlaw": "rogue",
  "demon-hunter-havoc": "demon-hunter",
  "demon-hunter-devourer": "demon-hunter",
  "monk-windwalker": "monk",
  "monk-mistweaver": "monk",
  "monk-fistweaver": "monk",
  "mage-frost": "mage",
  "mage-fire": "mage",
  "mage-arcane": "mage",
  "warlock-affliction": "warlock",
  "warlock-destruction": "warlock",
  "warlock-demonology": "warlock",
  "priest-shadow": "priest",
  "priest-holy": "priest",
  "priest-discipline-oracle": "priest",
  "priest-discipline-voidweaver": "priest",
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function existsNonEmpty(file) {
  try {
    return fs.statSync(file).size > 0;
  } catch {
    return false;
  }
}

async function headOk(iconName) {
  try {
    const res = await fetch(`${CDN}/${iconName}.jpg`, { method: "HEAD" });
    if (res.ok) return true;
    // 部分 CDN 对 HEAD 支持不佳，回退 GET 验证 content-type
    if (res.status === 403 || res.status === 405) {
      const get = await fetch(`${CDN}/${iconName}.jpg`);
      return get.ok && (get.headers.get("content-type") ?? "").includes("image");
    }
    return false;
  } catch {
    return false;
  }
}

async function download(iconName, dest) {
  const res = await fetch(`${CDN}/${iconName}.jpg`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
  return buf.length;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const classIconById = {};
  const specIconBySlug = {};
  const fallbackSpecs = [];
  const downloaded = [];
  const skipped = [];

  /* ---- 1) 13 职业图标 ---- */
  console.log("== 职业图标 ==");
  for (const [classId, cdnName] of CLASSES) {
    const file = path.join(OUT_DIR, `classicon_${cdnName}.jpg`);
    if (existsNonEmpty(file)) {
      classIconById[classId] = `/icons/classicon_${cdnName}.jpg`;
      skipped.push(`class ${classId}`);
      console.log(`  [跳过] ${classId}`);
      continue;
    }
    try {
      const size = await download(`classicon_${cdnName}`, file);
      classIconById[classId] = `/icons/classicon_${cdnName}.jpg`;
      downloaded.push(`class ${classId} (${size}B)`);
      console.log(`  [下载] ${classId} <- classicon_${cdnName} (${size}B)`);
    } catch (e) {
      classIconById[classId] = null;
      console.log(`  [失败] ${classId}: ${e.message}`);
    }
    await sleep(120);
  }

  /* ---- 2) 39 专精图标（候选探测 + 职业图标回退） ---- */
  console.log("== 专精图标 ==");
  for (const [slug, candidates] of Object.entries(SPEC_CANDIDATES)) {
    const file = path.join(OUT_DIR, `spec_${slug}.jpg`);
    if (existsNonEmpty(file)) {
      specIconBySlug[slug] = `/icons/spec_${slug}.jpg`;
      skipped.push(`spec ${slug}`);
      console.log(`  [跳过] ${slug}`);
      continue;
    }
    let hit = null;
    for (const cand of candidates) {
      if (await headOk(cand)) {
        hit = cand;
        break;
      }
      await sleep(80);
    }
    if (hit) {
      try {
        const size = await download(hit, file);
        specIconBySlug[slug] = `/icons/spec_${slug}.jpg`;
        downloaded.push(`spec ${slug} <- ${hit} (${size}B)`);
        console.log(`  [下载] ${slug} <- ${hit} (${size}B)`);
      } catch (e) {
        console.log(`  [失败] ${slug} 下载 ${hit}: ${e.message}`);
      }
    }
    if (!specIconBySlug[slug]) {
      const classId = SPEC_CLASS[slug];
      specIconBySlug[slug] = classIconById[classId] ?? null;
      fallbackSpecs.push(slug);
      console.log(`  [回退] ${slug} -> 职业图标 ${classId}`);
    }
    await sleep(120);
  }

  /* ---- 3) 生成 TS manifest ---- */
  const manifest = `/* eslint-disable */
/* 本文件由 scripts/download-icons.mjs 自动生成，请勿手改。
 * 重新运行脚本即可刷新映射。null 表示图标缺失，界面应回退为职业色圆点。 */

/** 职业 id → 本地职业图标路径 */
export const classIconById: Record<string, string | null> = ${JSON.stringify(classIconById, null, 2)};

/** 专精 slug → 本地图标路径（无专属图标时已回退为职业图标） */
export const specIconBySlug: Record<string, string | null> = ${JSON.stringify(specIconBySlug, null, 2)};
`;
  fs.writeFileSync(MANIFEST_PATH, manifest, "utf8");

  console.log("\n== 汇总 ==");
  console.log(`新下载: ${downloaded.length}，已存在跳过: ${skipped.length}`);
  console.log(
    fallbackSpecs.length > 0
      ? `回退职业图标的专精 (${fallbackSpecs.length}): ${fallbackSpecs.join(", ")}`
      : "全部专精均有专属图标"
  );
  console.log(`manifest: ${path.relative(ROOT, MANIFEST_PATH)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
