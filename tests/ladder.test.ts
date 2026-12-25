import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { specs } from "../lib/ladder/catalog";
import {
  parseBoard,
  parseProfile,
  codeFor,
  type Query,
  type Entry,
  type Profile,
} from "../lib/ladder/model";
import { comparison } from "../lib/ladder/compare";
import { createLadder } from "../lib/ladder/service";
import { resolveGraph, type TreeData } from "../lib/ladder/tree";
import { GET as getTree } from "../app/api/v1/talent-trees/[slug]/route";
import { GET as getBoard } from "../app/api/v1/leaderboards/[bracket]/[slug]/route";

const q: Query = {
  region: "us",
  spec: specs.find((s) => s.slug === "mage-fire")!,
  bracket: "3v3",
};
const model = (data: unknown) =>
  '<script id="model">model = ' + JSON.stringify(data) + ";</script>";
function row(name: string, rank: number, id = 63) {
  return {
    character: {
      name,
      slug: name.toLowerCase(),
      region: "us",
      spec: { id },
      realm: { slug: "test", name: "测试" },
    },
    rank,
    rating: String(3000 - rank),
  };
}
const actor = row("Élan", 2);
const board = (entries = [actor], page = 1, lastUpdated = 1798163281000) =>
  model({
    region: "us",
    bracket: "3v3",
    seasonName: "demo",
    lastUpdated,
    page: { page, total: 2 },
    entries,
  });
const eu = (html: string) => html.replaceAll('"us"', '"eu"');
const candidate = parseBoard(board(), q, 1).rows[0];
const code = "C8DA" + "A".repeat(50);
const build = {
  active: true,
  talentLoadoutCode: code,
  heroTalentTree: { name: "日怒" },
  specTalents: [{ id: 129597, rank: 1, name: "炎爆术" }],
};
const active = {
  active: true,
  pvpTalents: [
    { name: "乙", slot: 3 },
    { name: "甲", slot: 2 },
    { name: "丙", slot: 4 },
  ],
  loadouts: [{ active: false }, build],
};
const doc = (overrides: object = {}) =>
  model({
    reactMounts: [
      {
        id: "character-profile-mount",
        initialState: {
          character: {
            ...actor.character,
            specs: [active],
            gear: {
              head: {
                name: "测试头盔",
                id: 5,
                level: { value: 290 },
                slot: { type: "HEAD" },
                sockets: [{ item: { name: "宝石" } }],
                enchantments: [{ display_string: "附魔：加速" }],
              },
              shirt: { name: "衬衣", slot: { type: "SHIRT" } },
            },
            ...overrides,
          },
        },
      },
    ],
  });
const profile = parseProfile(doc(), candidate, "us");
const entry = (p: Profile | null): Entry => ({
  ...candidate,
  profile: p,
  reason: null,
});

test("榜单解析核对地区、类型、页号、专精链接和异常响应", () => {
  assert.throws(() => parseBoard(board(), { ...q, region: "eu" }, 1), /FORMAT/);
  assert.throws(() => parseBoard(board(), q, 2), /FORMAT/);
  assert.throws(
    () => parseBoard(board(), { ...q, bracket: "shuffle" }, 1),
    /FORMAT/,
  );
  assert.throws(() => parseBoard("invalid", q, 1), /FORMAT/);
  assert.equal(parseBoard(board([]), q, 1).rows.length, 0);
  assert(candidate.url.endsWith("/test/%C3%A9lan/"));
});
test("只取激活配置，按槽位排序，过滤衬衣并保留附魔宝石", () => {
  assert.equal(profile.code, code);
  assert.deepEqual(
    profile.talents.pvp.map((t) => t.name),
    ["甲", "乙", "丙"],
  );
  assert.equal(profile.gear.length, 1);
  assert.equal(profile.gear[0].gems[0].name, "宝石");
  assert.equal(profile.gear[0].enchants[0], "加速");
  assert.equal(
    parseProfile(
      doc({ specs: [{ ...active, loadouts: [build, build] }] }),
      candidate,
      "us",
    ).code,
    null,
  );
});
test("角色已转服、改专精或错误导入串不会误用", () => {
  assert.throws(
    () => parseProfile(doc({ realm: { slug: "another" } }), candidate, "us"),
    /IDENTITY/,
  );
  assert.throws(
    () => parseProfile(doc({ spec: { id: 64 } }), candidate, "us"),
    /SPEC_CHANGED/,
  );
  assert.equal(codeFor(code, 64), null);
  assert.equal(codeFor("C8DA!" + code, 63), null);
});
test("去重、过滤异专精、跨页补足、按评分取五个、保留缺档位置", async () => {
  const get = createLadder(async (u) => {
    if (u.includes("page=2"))
      return board(
        [row("Gamma", 4), row("Delta", 5), row("Epsilon", 6), row("Last", 7)],
        2,
      );
    if (u.includes("leaderboards"))
      return board([actor, row("Beta", 3), row("Other", 1, 64), actor]);
    if (u === candidate.url) return doc();
    throw Error("source failed");
  });
  const d = await get(q);
  assert.deepEqual(
    d.entries.map((p) => p.rank),
    [2, 3, 4, 5, 6],
  );
  assert.equal(d.entries[0].profile?.code, code);
  assert.equal(d.entries[1].reason, "UPSTREAM");
  assert.equal(d.scanned, 8);
});
test("不混合不同时间的榜单，分页失败仍保留已验证的角色", async () => {
  const get = createLadder(async (u) =>
    u.includes("page=2") ? board([row("More", 3)], 2, 1798183281000) : board(),
  );
  const d = await get(q, { summary: true });
  assert.equal(d.sources[0].warning, "BATCH");
  assert.equal(d.scanned, 1);
  assert.equal(d.entries.length, 1);
});
test("上游恰好切换批次时复查旧页并重新排榜，不能保留上一批的高分角色", async () => {
  const old = 1798163281000,
    current = 1798168127000;
  for (const stalePage of [1, 2]) {
    const calls = [0, 0, 0];
    const get = createLadder(async (url) => {
      const page = Number(new URL(url).searchParams.get("page"));
      assert(page === 1 || page === 2);
      if (url.includes("/eu/")) return eu(board([], 1));
      calls[page]++;
      const stale = page === stalePage && calls[page] === 1;
      return board(
        [row(stale ? "Old" : page === 1 ? "Alpha" : "Beta", page)],
        page,
        stale ? old : current,
      );
    });
    const result = await get(q, { summary: true });
    assert.equal(result.sources[0].warning, null);
    assert.equal(result.sources[0].updated, new Date(current).toISOString());
    assert.deepEqual(
      result.entries.map((e) => e.name),
      ["Alpha", "Beta"],
    );
    const repeat = await get(q, { summary: true });
    assert.deepEqual(repeat.entries, result.entries);
    assert.equal(calls[stalePage], 2);
  }
});
test("同一更新时间反复不一致时，复查有次数上限", async () => {
  let hits = 0;
  const get = createLadder(async (url) => {
    if (url.includes("/eu/")) return eu(board([], 1));
    hits++;
    return url.includes("page=2")
      ? board([row("Next", 10)], 2, 1798168127000)
      : board();
  });
  for (let i = 0; i < 3; i++) {
    const result = await get(q, { summary: true });
    assert.equal(result.sources[0].warning, "BATCH");
    assert.equal(result.entries.length, 1);
  }
  assert.equal(hits, 3);
});
test("两服同名同服务器独立排名，另一服次页仍可能挤进合并前五", async () => {
  const hits: string[] = [];
  const get = createLadder(async (url) => {
    hits.push(url);
    if (url.includes("/eu/"))
      return eu(
        url.includes("page=2")
          ? board([row("Élan", 3), row("Euro", 4), row("Tail", 12)], 2)
          : board([row("Other", 1, 64), row("None", 2, 64)]),
      );
    return board([
      actor,
      row("Beta", 5),
      row("Gamma", 6),
      row("Delta", 7),
      row("Last", 8),
      row("Tail", 9, 64),
    ]);
  });
  const result = await get(q, { summary: true });
  assert.deepEqual(
    result.entries.map((p) => [p.name, p.region, p.rating]),
    [
      ["Élan", "us", 2998],
      ["Élan", "eu", 2997],
      ["Euro", "eu", 2996],
      ["Beta", "us", 2995],
      ["Gamma", "us", 2994],
    ],
  );
  assert.equal(hits.length, 3);
  assert.equal(new Set(result.entries.map((p) => p.key)).size, 5);
  assert(
    result.entries.every((e) => e.url.includes("/" + e.region + "/armory/")),
  );
  assert(result.sources.every((s) => !s.warning && s.updated));
});
test("同分参考原榜名次，保留含重音符号的服务器", async () => {
  const a = row("Duo", 3);
  a.character.realm.slug = "pozzo-delleternità";
  const get = createLadder(async (url) =>
    url.includes("/eu/")
      ? eu(board([a], 1).replace('"2997"', '"2998"'))
      : board(),
  );
  const result = await get(q, { summary: true });
  assert.deepEqual(
    result.entries.map((p) => [p.region, p.rank]),
    [
      ["us", 2],
      ["eu", 3],
    ],
  );
  assert(result.entries[1].url.includes("pozzo-delleternit%C3%A0/duo/"));
});
test("不同赛季不混排，单服不可用明确标识", async () => {
  const get = createLadder(async (url) =>
    url.includes("/eu/") ? eu(board()).replace("demo", "new") : board(),
  );
  await assert.rejects(get(q, { summary: true }), /SEASON/);
  const partial = createLadder(async (url) => {
    if (url.includes("/us/")) throw Error();
    return eu(url.includes("page=2") ? board([], 2) : board());
  });
  const result = await partial(q, { summary: true });
  assert.equal(result.sources[0].warning, "UPSTREAM");
  assert.equal(result.sources[1].warning, null);
  assert.deepEqual(
    result.entries.map((p) => p.region),
    ["eu"],
  );
  const unavailable = createLadder(async () => {
    throw Error();
  });
  await assert.rejects(unavailable(q, { summary: true }), /UPSTREAM/);
});
test("相同访问合并，按需缓存十分钟，主动刷新至少间隔一分钟", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1798163281000 });
  let count = 0;
  const get = createLadder(async (url) => {
    count++;
    const html = board([
      actor,
      row("B", 3),
      row("C", 4),
      row("D", 5),
      row("E", 6),
    ]);
    return url.includes("/eu/") ? eu(html) : html;
  });
  await Promise.all([get(q, { summary: true }), get(q, { summary: true })]);
  assert.equal(count, 2);
  t.mock.timers.tick(59999);
  await get(q, { summary: true, refresh: true });
  assert.equal(count, 2);
  t.mock.timers.tick(1);
  await get(q, { summary: true, refresh: true });
  assert.equal(count, 4);
  t.mock.timers.tick(599999);
  await get(q, { summary: true });
  assert.equal(count, 4);
  t.mock.timers.tick(1);
  await get(q, { summary: true });
  assert.equal(count, 6);
});
test("缺失的角色、装备和不完整 PvP 槽位不计入分母", () => {
  const partial = {
    ...profile,
    talents: { ...profile.talents, pvp: profile.talents.pvp.slice(1) },
    gear: [],
  };
  const players = [
    entry(profile),
    entry(profile),
    entry(profile),
    entry(partial),
    entry(null),
  ];
  for (const section of ["pvp", "gear"] as const) {
    const c = comparison(players, section, "HEAD");
    assert.equal(c.count, 3);
    assert.deepEqual(c.rows[0].values, [1, 1, 1, null, null]);
    assert(!c.rows[0].changed);
  }
});
const trees: Record<string, TreeData> = JSON.parse(
  readFileSync("data/ladder-trees.json", "utf8"),
);
test("全部在用专精都有树，节点与连线完整，英雄分支互相独立", () => {
  assert.equal(Object.keys(trees).length, specs.length);
  for (const spec of specs) {
    const t = trees[spec.slug];
    assert.equal(t.specId, spec.id);
    for (const ns of [t.class, t.hero, t.specialization]) {
      const positions = new Set<string>();
      for (const n of ns) {
        const key = [n.tree, n.x, n.y].join("/");
        assert(!positions.has(key));
        positions.add(key);
        assert(n.options.length > 0 && n.max > 0);
        for (const target of n.next)
          assert(ns.some((m) => m.id === target && n.tree === m.tree));
      }
    }
  }
});
test("按定义 ID 点亮路线，合并巅峰等级，错版不猜测", () => {
  const t = trees["mage-fire"];
  const talent = (id: number, rank = 1) => ({
    ...profile.talents.specialization[0],
    id,
    rank,
  });
  const p = {
    ...profile,
    talents: {
      ...profile.talents,
      specialization: [
        talent(129597),
        talent(129588),
        talent(141798),
        talent(141799, 2),
        talent(141800),
      ],
      hero: [talent(122262)],
    },
  };
  const g = resolveGraph(t, "specialization", p, [p])!;
  assert.equal(g.points, 6);
  assert.equal(g.vertices.find((n) => n.type === "tiered")?.rank, 4);
  assert.equal(g.edges.filter((e) => e.active).length, 1);
  assert(resolveGraph(t, "hero", p, [p])!.vertices.every((v) => v.tree === 39));
  assert.equal(
    resolveGraph(trees["mage-frost"], "specialization", p, [p]),
    null,
  );
});
test("无效请求在发起上游请求之前拒绝", async () => {
  const params = Promise.resolve({ slug: "mage-fire", bracket: "3v3" });
  for (const bad of [
    "region=cn",
    "region=us&region=eu",
    "range=5000",
    "region=toString",
    "extra=1",
  ]) {
    assert.equal(
      (await getBoard(new Request("http://localhost/?" + bad), { params }))
        .status,
      400,
    );
  }
  assert.equal(
    (await getTree(new Request("http://localhost/?spell=1"), { params }))
      .status,
    400,
  );
  assert.equal(
    (
      await getTree(new Request("http://localhost/"), {
        params: Promise.resolve({ slug: "constructor" }),
      })
    ).status,
    404,
  );
});
