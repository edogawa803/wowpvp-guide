// 仅在本地站点已启动时手动运行；此测试会读取真实公开榜单。
import assert from "node:assert/strict";
const port = Number(process.argv[2] || 3000);
assert(Number.isInteger(port) && port > 0 && port <= 65535, "请提供有效的本机端口号");
async function check(path, status) {
  const start = Date.now();
  const res = await fetch("http://127.0.0.1:" + port + "/api/v1/leaderboards/" + path);
  const { data: d, error } = await res.json();
  console.log(
    path,
    res.status,
    Date.now() - start,
    "ms",
    error || [
      d.scanned,
      d.invalid,
      d.sources.map((s) => [s.region, s.scanned, s.warning]),
      d.entries.map((e) => [
        e.name,
        e.region,
        e.rank,
        e.rating,
        e.profile?.talents.pvp.length,
        e.profile?.code?.length,
        e.profile?.gear.length,
        e.reason,
      ]),
    ],
  );
  assert.equal(res.status, status);
  if (d) {
    assert.equal(d.entries.length, 5);
    assert.deepEqual(d.sources.map((s) => s.region).sort(), ["eu", "us"]);
    assert(d.sources.every((s) => s.updated && !s.warning));
    assert(
      d.entries.every(
        (e) =>
          e.key.startsWith(e.region + "/") &&
          e.url.includes("/" + e.region + "/armory/"),
      ),
    );
    if (path.includes("roster"))
      assert(d.entries.every((e) => e.profile === null));
    assert(
      d.entries.every((p, i) => !i || d.entries[i - 1].rating >= p.rating),
    );
    assert(new Set(d.entries.map((e) => e.key)).size === d.entries.length);
    assert(
      d.entries.every(
        (p) => p.specId === (path.includes("mage-fire") ? 63 : 64),
      ),
    );
    if (path.includes("mage-fire") && !path.includes("roster"))
      assert(
        d.entries.some(
          (e) =>
            e.profile?.gear.length &&
            e.profile?.code &&
            e.profile?.talents.pvp.length,
        ),
      );
  }
}
for (const [path, status] of [
  ["3v3/mage-fire?view=roster", 200],
  ["3v3/mage-fire", 200],
  ["3v3/mage-fire", 200],
  ["3v3/mage-fire?region=cn", 400],
  ["3v3/mage-fire?region=eu&region=us", 400],
  ["3v3/mage-invalid", 404],
  ["2v2/mage-fire", 404],
  ["3v3/mage-frost", 200],
  ["3v3/mage-fire?region=eu", 200],
  ["shuffle/mage-frost", 200],
])
  await check(path, status);
