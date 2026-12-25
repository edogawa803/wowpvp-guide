import classes from "@/content/meta/classes.json";
import icons from "@/data/spec-icon-report.json";

// 与 scripts/fix-spec-icons.py 一致；戒律已合并，奥术法师未出现在旧图标报告中。
const ids: Record<string, { specId: number }> = {
  ...icons,
  "mage-arcane": { specId: 62 },
  "priest-discipline": { specId: 256 },
};
export const specs = classes.flatMap((c) =>
  c.specs.map((s) => ({
    slug: s.slug,
    name: s.name,
    classId: c.id,
    className: c.name,
    id: ids[s.slug].specId,
    solo: [c.id, s.specId].map((v) => v.replaceAll("-", "")).join("/"),
  })),
);
export type Spec = (typeof specs)[number];
