import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { TreeData } from "@/lib/ladder/tree";

const trees: Record<string, TreeData> = JSON.parse(
  readFileSync(join(process.cwd(), "data", "ladder-trees.json"), "utf8"),
);
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  if (!Object.hasOwn(trees, slug))
    return Response.json({ error: "NOT_FOUND" }, { status: 404 });
  const data = trees[slug];
  const spell = new URL(request.url).searchParams.get("spell");
  if (spell === null)
    return Response.json(data, {
      headers: { "Cache-Control": "private, max-age=3600" },
    });
  // Only resolve tooltips for spells in the requested tree. Never return third-party HTML.
  if (
    !/^\d{1,8}$/.test(spell) ||
    ![...data.class, ...data.hero, ...data.specialization].some((n) =>
      n.options.some((o) => o.spell === +spell),
    )
  )
    return Response.json({ error: "BAD_SPELL" }, { status: 400 });
  try {
    const r = await fetch(
      "https://nether.wowhead.com/tooltip/spell/" +
        spell +
        "?dataEnv=1&locale=4",
      { next: { revalidate: 86400 }, signal: AbortSignal.timeout(5000) },
    );
    if (!r.ok) throw new Error();
    const item = await r.json();
    if (typeof item.name !== "string") throw new Error();
    return Response.json(
      { name: item.name.slice(0, 120) },
      { headers: { "Cache-Control": "private, max-age=86400" } },
    );
  } catch {
    return Response.json({ error: "UNAVAILABLE" }, { status: 503 });
  }
}
