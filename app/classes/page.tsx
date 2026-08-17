import type { Metadata } from "next";
import { getClasses, getSpecUpdatedMap } from "@/lib/content";
import ClassCard from "@/components/ClassCard";

export const metadata: Metadata = {
  title: "职业攻略",
  description:
    "魔兽世界 12.1 至暗之夜 S2 赛季 13 职业 39 专精 PVP 攻略总览：天赋、配装、手法与对局思路。",
};

export default function ClassesPage() {
  const classes = getClasses();
  const specCount = classes.reduce((n, c) => n + (c.specs?.length ?? 0), 0);
  const updatedMap = getSpecUpdatedMap();
  const latestUpdate = Object.values(updatedMap).sort().at(-1);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-base-100">职业攻略总览</h1>
        <p className="mt-2 text-sm text-base-400">
          12.1 至暗之夜 S2 赛季 · {classes.length} 个职业 · {specCount}{" "}
          个专精，点击专精查看完整攻略。
        </p>
        {latestUpdate && (
          <p className="mt-2 text-xs text-base-500">
            最近更新时间：<span className="text-accent-400">{latestUpdate}</span>
          </p>
        )}
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {classes.map((cls) => (
          <ClassCard
            key={cls.id}
            id={cls.id}
            name={cls.name}
            color={cls.color}
            specs={cls.specs}
            updatedMap={updatedMap}
          />
        ))}
      </div>
    </div>
  );
}
