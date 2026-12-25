import { test } from "node:test";
import assert from "node:assert/strict";
import { chapters, lessons, references } from "../app/lab/lessons";

test("基础教学的目录、标题和直达链接一一对应", () => {
  assert.equal(new Set(lessons.map((l) => l.id)).size, lessons.length);
  assert.equal(new Set(lessons.map((l) => l.title)).size, lessons.length);
  assert(chapters.every((c) => c.title && c.lessons.length));
  for (const lesson of lessons) assert.match(lesson.id, /^[a-z0-9-]+$/);
  for (const id of [
    "movement",
    "position",
    "chase",
    "kite",
    "healer",
    "juke",
    "interrupt",
    "dr",
    "peel",
    "2v2",
    "3v3",
    "shuffle",
  ])
    assert(lessons.some((l) => l.id === id));
});

test("每讲均含操作、练习、判断依据和可追溯的公开参考", () => {
  for (const lesson of lessons) {
    const [prompt, a, b, answer, reason] = lesson.check;
    assert(lesson.summary && lesson.practice && lesson.actions.length >= 2);
    assert(lesson.actions.every(([name, body]) => name && body));
    assert(prompt && a && b && a !== b && reason && [0, 1].includes(answer));
    assert(lesson.refs.length);
    for (const key of lesson.refs) {
      const ref = references[key];
      assert(ref.title);
      const url = new URL(ref.url);
      assert.equal(url.protocol, "https:");
      if (url.hostname === "www.youtube.com") {
        assert.match(url.searchParams.get("v") || "", /^[\w-]{11}$/);
        assert.match(url.searchParams.get("t") || "", /^\d+s$/);
      } else {
        assert.equal(url.hostname, "www.skill-capped.com");
        assert(url.pathname.startsWith("/wowarticles/general/"));
      }
    }
  }
});
