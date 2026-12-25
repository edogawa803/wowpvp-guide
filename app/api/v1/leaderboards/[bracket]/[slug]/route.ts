import { specs } from "@/lib/ladder/catalog";
import { LadderError } from "@/lib/ladder/model";
import { getLadder } from "@/lib/ladder/service";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
export async function GET(
  request: Request,
  { params }: { params: Promise<{ bracket: string; slug: string }> },
) {
  const { bracket, slug } = await params;
  const spec = specs.find((s) => s.slug === slug);
  if (!spec || !(bracket === "3v3" || bracket === "shuffle"))
    return json({ error: "NOT_FOUND" }, 404);
  const query = new URL(request.url).searchParams;
  // Older local bookmarks can send region/range. Ranking now always spans both regions.
  const valid: Record<string, string[]> = {
    region: ["us", "eu"],
    view: ["roster", "full"],
    range: bracket === "3v3" ? ["200", "1000"] : ["100"],
    refresh: ["1", "0"],
  };
  if (
    Array.from(query).some(
      ([k, v]) =>
        !Object.hasOwn(valid, k) ||
        !valid[k].includes(v) ||
        query.getAll(k).length !== 1,
    )
  )
    return json({ error: "BAD_QUERY" }, 400);
  try {
    const summary = query.get("view") === "roster";
    const data = await getLadder(
      { spec, bracket },
      {
        summary,
        refresh: query.get("refresh") === "1",
      },
    );
    return json({ schemaVersion: 1, view: summary ? "roster" : "full", data });
  } catch (e) {
    const error = e instanceof LadderError ? e.message : "UPSTREAM";
    return json({ error }, error === "LIMIT" || error === "BUSY" ? 429 : 503);
  }
}
