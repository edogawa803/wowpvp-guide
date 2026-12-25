import type { Profile } from "./model";
export type TreePart = "class" | "specialization" | "hero";
export type TreeNode = {
  id: number;
  x: number;
  y: number;
  next: number[];
  max: number;
  free?: boolean;
  tree?: number;
  type: "active" | "passive" | "choice" | "tiered";
  options: { id: number; spell: number; name: string; icon: string }[];
};
export type TreeData = { build: string; specId: number } & Record<
  TreePart,
  TreeNode[]
>;

export function resolveGraph(
  data: TreeData,
  part: TreePart,
  profile: Profile,
  samples: Profile[],
) {
  const picked = profile.talents[part];
  const pickedById = new Map(picked.map((t) => [t.id, t]));
  let nodes = data[part];
  if (part === "hero") {
    // The selected hero branch is identified by actual definitions, not a translated name.
    const trees = new Set(
      nodes
        .filter((n) => n.options.some((o) => pickedById.has(o.id)))
        .map((n) => n.tree),
    );
    if (trees.size !== 1) return null;
    nodes = nodes.filter((n) => trees.has(n.tree));
  }
  if (!nodes.length || !picked.length) return null;
  const ids = new Set(nodes.flatMap((n) => n.options.map((o) => o.id)));
  if (picked.some((t) => !t.id || !ids.has(t.id))) return null;
  const minX = Math.min(...nodes.map((n) => n.x)),
    minY = Math.min(...nodes.map((n) => n.y));
  const valid = samples
    .map((p) => p.talents[part])
    .filter((ts) => ts.length && ts.every((t) => !!t.id && ids.has(t.id)));
  const examples = new Map(valid.flat().map((t) => [t.id, t]));
  const sets = valid.map((ts) => new Set(ts.map((t) => t.id)));
  const vertices = nodes.map((n) => {
    const options = n.options.map((o) => {
      const selected = pickedById.get(o.id);
      const example = selected ?? examples.get(o.id);
      return {
        ...o,
        selected,
        name: example?.name || o.name,
        icon:
          example?.icon ||
          "https://render.worldofwarcraft.com/us/icons/56/" + o.icon + ".jpg",
        votes: sets.filter((s) => s.has(o.id)).length,
      };
    });
    const selected = options.filter((o) => o.selected);
    const rank = selected.reduce((sum, o) => sum + (o.selected?.rank ?? 1), 0);
    const votes = sets.filter((s) => options.some((o) => s.has(o.id))).length;
    return {
      ...n,
      options,
      rank,
      votes,
      icon: (selected[0] ?? options[0]).icon,
      label: (n.type === "tiered" ? [options[0]] : options)
        .map((o) => o.name)
        .join(" / "),
      x: (n.x - minX) / 600 + 0.6,
      y: (n.y - minY) / 600 + 0.6,
    };
  });
  if (vertices.some((n) => n.rank > n.max)) return null;
  const byId = new Map(vertices.map((v) => [v.id, v]));
  const edges = vertices.flatMap((v) =>
    v.next.flatMap((id) => {
      const target = byId.get(id);
      return target
        ? [{ from: v, to: target, active: v.rank > 0 && target.rank > 0 }]
        : [];
    }),
  );
  return {
    vertices,
    edges,
    total: valid.length,
    points: vertices.reduce((sum, v) => sum + (v.free ? 0 : v.rank), 0),
    width: Math.max(...vertices.map((v) => v.x)) + 0.6,
    height: Math.max(...vertices.map((v) => v.y)) + 0.66,
  };
}
export type Graph = NonNullable<ReturnType<typeof resolveGraph>>;
export type Vertex = Graph["vertices"][number];
