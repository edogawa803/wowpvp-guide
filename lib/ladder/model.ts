import type { Spec } from "./catalog";
export type Region = "us" | "eu";
export type Bracket = "3v3" | "shuffle";
export type Selection = { bracket: Bracket; spec: Spec };
export type Query = Selection & { region: Region };
export const base = "https://worldofwarcraft.blizzard.com/zh-cn/worldsoul/";
export function boardUrl({ bracket, spec, region }: Query) {
  return (
    base +
    region +
    "/leaderboards/pvp/" +
    (bracket === "shuffle" ? "shuffle/" + spec.solo : "3v3")
  );
}

export class LadderError extends Error {}
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {};
const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.map(obj) : []);
const str = (v: unknown, max = 120) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";
const number = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
const positive = (v: unknown) =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : null;
const date = (v: unknown) =>
  positive(v) && Number(v) < 8.64e15 ? new Date(Number(v)).toISOString() : null;
function image(v: unknown) {
  const url = str(v, 350);
  return /^https:\/\/render\.worldofwarcraft\.com\/(us|eu)\/(icons|character)\/[a-zA-Z0-9_./%+-]+\.(jpg|png)$/.test(
    url,
  )
    ? url
    : null;
}
// 只读取公开页面给出的 JSON，不执行上游脚本。
export function model(html: string) {
  const match =
    /<script\s+id="model">\s*model\s*=\s*(\{[\s\S]*?\})\s*;?\s*<\/script>/.exec(
      html,
    );
  if (match) {
    try {
      return obj(JSON.parse(match[1]));
    } catch {}
  }
  throw new LadderError("FORMAT");
}
function candidate(entry: Obj, region: Region) {
  const c = obj(entry.character),
    realm = obj(c.realm),
    server = str(realm.slug),
    name = str(c.name),
    slug = str(c.slug);
  const rank = positive(entry.rank),
    rating = positive(Number(entry.rating)),
    specId = positive(obj(c.spec).id);
  if (
    c.region !== region ||
    !/^[\p{L}\p{M}0-9-]+$/u.test(server) ||
    !/^\p{L}[\p{L}\p{M}]*$/u.test(slug) ||
    !name ||
    !rank ||
    !rating ||
    !specId
  )
    return null;
  const path = encodeURIComponent(server) + "/" + encodeURIComponent(slug);
  return {
    key: region + "/" + path,
    region,
    name,
    slug,
    server,
    realm: str(realm.name) || server,
    rank,
    rating,
    specId,
    avatar: image(obj(c.avatar).url),
    url: base + region + "/armory/character/" + path + "/",
    played: number(entry.seasonPlayed),
    won: number(entry.seasonWon),
  };
}
export type Candidate = NonNullable<ReturnType<typeof candidate>>;
export function parseBoard(html: string, q: Query, page: number) {
  const d = model(html);
  const season = str(d.seasonName),
    updated = date(d.lastUpdated);
  if (
    d.region !== q.region ||
    d.bracket !== q.bracket ||
    obj(d.page).page !== page ||
    !season ||
    !updated ||
    !Array.isArray(d.entries)
  )
    throw new LadderError("FORMAT");
  if (
    q.bracket === "shuffle" &&
    !list(obj(d.soloSpecsMenu).items).some(
      (x) =>
        x.active === true && x.url === new URL(boardUrl(q)).pathname.slice(6),
    )
  )
    throw new LadderError("FORMAT");
  const rows = list(d.entries)
    .map((row) => candidate(row, q.region))
    .filter((x): x is Candidate => x !== null);
  if (d.entries.length && !rows.length) throw new LadderError("FORMAT");
  return {
    season,
    updated,
    rows,
    count: d.entries.length,
    invalid: d.entries.length - rows.length,
    pages: positive(obj(d.page).total) ?? 1,
  };
}
export type Page = ReturnType<typeof parseBoard>;

export const slots: Record<string, string> = {
  HEAD: "头部",
  NECK: "颈部",
  SHOULDER: "肩部",
  BACK: "背部",
  CHEST: "胸部",
  WRIST: "手腕",
  HANDS: "手部",
  WAIST: "腰部",
  LEGS: "腿部",
  FEET: "脚部",
  FINGER_1: "戒指 1",
  FINGER_2: "戒指 2",
  TRINKET_1: "饰品 1",
  TRINKET_2: "饰品 2",
  MAIN_HAND: "主手",
  OFF_HAND: "副手",
  RANGED: "远程",
};
function equipment(g: Obj) {
  const slot = str(obj(g.slot).type);
  return {
    slot,
    name: str(g.name),
    id: positive(g.id),
    level: positive(obj(g.level).value),
    quality: str(obj(g.quality).type),
    icon: image(
      list(obj(obj(g.media).content).assets).find((a) => a.key === "icon")
        ?.value,
    ),
    set: str(obj(obj(g.set).item_set).name),
    stats: list(g.stats)
      .filter((s) => !s.is_negated)
      .map((s) => str(obj(s.display).display_string))
      .filter(Boolean),
    gems: list(g.sockets).map((s) => ({
      name: str(obj(s.item).name) || "空插槽",
      detail: str(s.display_string),
    })),
    enchants: list(g.enchantments)
      .map((e) => str(e.display_string).replace(/^附魔[：:]\s*/, ""))
      .filter(Boolean),
  };
}
export type Item = ReturnType<typeof equipment>;
function talents(v: unknown) {
  return list(v)
    .filter((t) => str(t.name))
    .map((t) => ({
      name: str(t.name),
      rank: positive(t.rank),
      slot: number(t.slot),
      id: positive(t.id),
      icon: image(obj(t.icon).url),
      description: str(t.description, 650),
      cooldown: str(t.cooldown),
    }));
}
export type Talent = ReturnType<typeof talents>[number];
const stats: Record<string, string> = {
  VERSATILITY: "全能",
  HASTE: "急速",
  MASTERY: "精通",
  CRITICALSTRIKE: "暴击",
};

// 导入串为游戏的低位优先编码。只检查字符、长度和头部专精，不能代替游戏内导入。
export function codeFor(value: unknown, specId: number) {
  if (typeof value !== "string" || !/^[A-Za-z0-9+/]{40,512}={0,2}$/.test(value))
    return null;
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const header = value
    .slice(0, 4)
    .split("")
    .reduce((n, c, i) => n + (alphabet.indexOf(c) << (6 * i)), 0);
  return header >> 8 === specId && (header & 255) > 0 ? value : null;
}
export function parseProfile(html: string, p: Candidate, region: Region) {
  const mount = list(model(html).reactMounts).find(
    (m) => m.id === "character-profile-mount",
  );
  const c = obj(obj(mount?.initialState).character);
  if (!c.name) throw new LadderError("FORMAT");
  if (
    c.region !== region ||
    obj(c.realm).slug !== p.server ||
    c.slug !== p.slug ||
    c.name !== p.name
  )
    throw new LadderError("IDENTITY");
  if (obj(c.spec).id !== p.specId) throw new LadderError("SPEC_CHANGED");
  const active = list(c.specs).filter((s) => s.active === true);
  const spec = active.length === 1 ? active[0] : {};
  const choices = list(spec.loadouts).filter((l) => l.active === true);
  const build = choices.length === 1 ? choices[0] : {};
  const gear = Object.values(obj(c.gear))
    .map((o) => equipment(obj(o)))
    .filter((g) => Object.hasOwn(slots, g.slot) && g.name);
  gear.sort(
    (a, b) =>
      Object.keys(slots).indexOf(a.slot) - Object.keys(slots).indexOf(b.slot),
  );
  const overview = list(obj(c.stats).overview);
  const attributes = Object.entries(stats).flatMap(([k, label]) => {
    const v = obj(overview.find((s) => s.enum === k)?.value);
    return v.type === "PERCENTAGE" && number(v.value) !== null
      ? [{ label, value: Number(v.value) }]
      : [];
  });
  const pvp = talents(spec.pvpTalents).sort(
    (a, b) => (a.slot ?? 0) - (b.slot ?? 0),
  );
  return {
    updated: date(obj(c.lastUpdatedTimestamp).epoch),
    outdated: c.isOutdated === true,
    level: positive(c.averageItemLevel),
    race: str(obj(c.race).name),
    hero: str(obj(build.heroTalentTree).name),
    code: codeFor(build.talentLoadoutCode, p.specId),
    talents: {
      pvp,
      class: talents(build.classTalents),
      specialization: talents(build.specTalents),
      hero: talents(build.heroTalents),
    },
    attributes,
    gear,
  };
}
export type Profile = ReturnType<typeof parseProfile>;
export type Entry = Candidate & {
  profile: Profile | null;
  reason: string | null;
};
export type LadderSource = {
  region: Region;
  url: string;
  updated: string | null;
  scanned: number;
  invalid: number;
  warning: string | null;
};
export type Board = {
  bracket: Bracket;
  specSlug: string;
  season: string;
  observedAt: string;
  sources: LadderSource[];
  scanned: number;
  invalid: number;
  entries: Entry[];
};
