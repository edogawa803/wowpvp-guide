// Build a local, per-specialization projection of the Raidbots game data.
// Source and format: https://www.raidbots.com/developers
import { writeFile, rename, mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { specs } from "../lib/ladder/catalog";
import type { TreeData, TreeNode } from "../lib/ladder/tree";

type Raw = {
  id: number;
  type: string;
  posX: number;
  posY: number;
  maxRanks: number;
  freeNode?: boolean;
  subTreeId?: number;
  next: number[];
  entries: Array<{
    definitionId?: number;
    name: string;
    spellId: number;
    icon: string;
    type: string;
  }>;
};
type Source = {
  specId: number;
  classNodes: Raw[];
  heroNodes: Raw[];
  specNodes: Raw[];
};
const url = "https://www.raidbots.com/static/data/";
async function get(path: string) {
  const res = await fetch(url + path, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw Error("Raidbots HTTP " + res.status);
  return res.json();
}
function compact(nodes: Raw[]): TreeNode[] {
  return nodes
    .filter((n) => n.entries.some((e) => e.definitionId))
    .map((n) => ({
      id: n.id,
      x: n.posX,
      y: n.posY,
      next: n.next,
      max: n.maxRanks,
      ...(n.freeNode ? { free: true } : {}),
      ...(n.subTreeId ? { tree: n.subTreeId } : {}),
      type:
        n.type === "tiered"
          ? "tiered"
          : n.type === "choice"
            ? "choice"
            : n.entries[0].type === "active"
              ? "active"
              : "passive",
      options: n.entries
        .filter((e) => e.definitionId)
        .map((e) => ({
          id: e.definitionId!,
          spell: e.spellId,
          name: e.name,
          icon: e.icon.toLowerCase().replace(/\.tga$/, ""),
        })),
    }));
}
async function run() {
  const { wowBuild } = await get("live/metadata.json");
  assert(/^\d+(\.\d+){3}$/.test(wowBuild));
  const raw: Source[] = await get(wowBuild + "/talents.json");
  const trees: Record<string, TreeData> = {};
  for (const spec of specs) {
    const s = raw.find((x) => x.specId === spec.id);
    assert(s, spec.slug + " missing");
    const tree = {
      build: wowBuild,
      specId: spec.id,
      class: compact(s.classNodes),
      specialization: compact(s.specNodes),
      hero: compact(s.heroNodes),
    };
    for (const part of [tree.class, tree.specialization, tree.hero]) {
      assert(part.length > 0);
      const ids = new Set(part.map((n) => n.id));
      assert.equal(ids.size, part.length);
      for (const n of part) {
        assert(n.next.every((id) => ids.has(id)));
        assert(
          n.options.every(
            (o) => o.id && o.spell && o.name && /^[a-z0-9_-]+$/.test(o.icon),
          ),
        );
      }
    }
    trees[spec.slug] = tree;
  }
  await mkdir(".tmp", { recursive: true });
  await writeFile(".tmp/ladder-trees.json", JSON.stringify(trees) + "\n");
  await rename(".tmp/ladder-trees.json", "data/ladder-trees.json");
  console.log(wowBuild, specs.length, "talent trees");
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
