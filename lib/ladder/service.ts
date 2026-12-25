import {
  boardUrl,
  LadderError,
  parseBoard,
  parseProfile,
  type Selection,
  type LadderSource,
  type Board,
  type Page,
  type Profile,
  type Candidate,
  type Entry,
} from "./model";

const minute = 60000;
type Stored<T> = { at: number; value: T };
type Fetcher = (url: string) => Promise<string>;

// Only normalized snapshots live in process memory. No persistent character history.
class Memory<T> {
  private saved = new Map<string, Stored<T>>();
  private pending = new Map<string, Promise<Stored<T>>>();
  constructor(
    private max: number,
    private ttl = 10 * minute,
  ) {}
  save(key: string, item: Stored<T>) {
    if (!this.saved.has(key) && this.saved.size >= this.max)
      this.saved.delete(this.saved.keys().next().value!);
    this.saved.set(key, item);
  }
  async get(key: string, refresh: boolean, load: () => Promise<T>) {
    const now = Date.now();
    for (const [id, item] of this.saved)
      if (now - item.at >= this.ttl) this.saved.delete(id);
    const old = this.saved.get(key);
    if (old && (!refresh || now - old.at < minute)) return old;
    const current = this.pending.get(key);
    if (current) return current;
    const task = load()
      .then((value) => {
        const result = { at: Date.now(), value };
        this.save(key, result);
        return result;
      })
      .finally(() => this.pending.delete(key));
    this.pending.set(key, task);
    return task;
  }
}

let busy = 0,
  holdUntil = 0;
const waiters: Array<() => void> = [];
async function download(url: string) {
  if (busy >= 4) {
    if (waiters.length >= 18) throw new LadderError("BUSY");
    await new Promise<void>((resolve) => waiters.push(resolve));
  }
  busy++;
  try {
    if (Date.now() < holdUntil) throw new LadderError("LIMIT");
    const res = await fetch(url, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      await res.body?.cancel();
      if (res.status === 429) {
        const retry = res.headers.get("Retry-After");
        holdUntil = Math.max(
          Date.now() + minute,
          Number(retry) > 0
            ? Date.now() + Number(retry) * 1000
            : Date.parse(retry || "") || 0,
        );
        throw new LadderError("LIMIT");
      }
      throw new LadderError(res.status === 404 ? "UNAVAILABLE" : "UPSTREAM");
    }
    return await res.text();
  } catch (e) {
    if (e instanceof LadderError) throw e;
    throw new LadderError(
      e instanceof Error && e.name === "TimeoutError" ? "TIMEOUT" : "UPSTREAM",
    );
  } finally {
    busy--;
    waiters.shift()?.();
  }
}
const reason = (e: unknown) =>
  e instanceof LadderError ? e.message : "UPSTREAM";

const order = (a: Candidate, b: Candidate) =>
  b.rating - a.rating || a.rank - b.rank || a.key.localeCompare(b.key);

export function createLadder(fetchPage: Fetcher = download) {
  const pages = new Memory<Page>(120),
    rechecks = new Memory<Page>(30, minute),
    profiles = new Memory<Profile>(240);

  async function roster(
    q: Selection,
    refresh: boolean,
    canRetry = true,
  ): Promise<Board> {
    const found = new Map<string, Candidate>();
    const states = (["us", "eu"] as const).map((region) => {
      const query = { ...q, region };
      const source: LadderSource = {
        region,
        url: boardUrl(query),
        scanned: 0,
        invalid: 0,
        updated: null,
        warning: null,
      };
      return {
        query,
        source,
        first: null as Stored<Page> | null,
        next: 1,
        last: 1,
        floor: Infinity,
      };
    });
    let top: Candidate[] = [];
    let rebuilt = false;
    // Compare the last rating on each sorted page against the *combined* fifth.
    // A region with no matches yet may still outrank the other region's top five.
    while (true) {
      const cutoff = top[4]?.rating ?? 0;
      const pending = states.filter(
        (s) => !s.source.warning && s.next <= s.last && s.floor >= cutoff,
      );
      if (!pending.length) break;
      await Promise.all(
        pending.map(async (state) => {
          const { query, source, first } = state;
          const start = state.next;
          // Read one page initially. Only deep searches need the second concurrent page.
          const end =
            start === 1 || top.length >= 5
              ? start
              : Math.min(state.last, start + 1);
          const batch = await Promise.allSettled(
            Array.from({ length: end - start + 1 }, (_, offset) => {
              const i = start + offset;
              // The unnumbered landing page can lag behind the paginated feed.
              const href = source.url + "?page=" + i;
              const key = first ? href + "|" + first.value.updated : href;
              return pages.get(key, refresh, async () =>
                parseBoard(await fetchPage(href), query, i),
              );
            }),
          );
          for (const result of batch) {
            if (result.status === "rejected") {
              source.warning = reason(result.reason);
              break;
            }
            const { value: page } = result.value;
            state.first ??= result.value;
            if (
              page.updated !== state.first.value.updated ||
              page.season !== state.first.value.season
            ) {
              source.warning = "BATCH";
              // Refresh only the older page. Never combine two snapshots, even
              // when the last rank and first rank appear to be consecutive.
              const firstPage = state.first.value;
              if (canRetry && firstPage.season === page.season) {
                const n = page.updated > firstPage.updated ? 1 : state.next;
                const expected = n === 1 ? page.updated : firstPage.updated;
                const href = source.url + "?page=" + n;
                try {
                  const fresh = await rechecks.get(
                    href + "|" + expected,
                    false,
                    async () => parseBoard(await fetchPage(href), query, n),
                  );
                  if (
                    fresh.value.season === firstPage.season &&
                    fresh.value.updated === expected
                  ) {
                    pages.save(n === 1 ? href : href + "|" + expected, fresh);
                    rebuilt = true;
                  }
                } catch (e) {
                  source.warning = reason(e);
                }
              }
              break;
            }
            source.updated = page.updated;
            source.scanned += page.count;
            source.invalid += page.invalid;
            for (const p of page.rows) {
              if (p.specId !== q.spec.id) continue;
              const prev = found.get(p.key);
              if (!prev || order(p, prev) < 0) found.set(p.key, p);
            }
            state.last = Math.min(10, page.pages);
            state.next++;
            state.floor = page.rows.at(-1)?.rating ?? 0;
            if (!page.count) {
              state.last = 0;
              break;
            }
          }
        }),
      );
      if (rebuilt) return roster(q, false, false);
      const seasons = new Set(
        states.flatMap((s) => (s.first ? [s.first.value.season] : [])),
      );
      if (seasons.size > 1) throw new LadderError("SEASON");
      top = Array.from(found.values()).sort(order).slice(0, 5);
    }
    const first = states.flatMap((s) => (s.first ? [s.first] : []));
    if (!first.length)
      throw new LadderError(states[0].source.warning ?? "UNAVAILABLE");
    const sources = states.map((s) => s.source);
    return {
      bracket: q.bracket,
      specSlug: q.spec.slug,
      season: first[0].value.season,
      observedAt: new Date(Math.min(...first.map((p) => p.at))).toISOString(),
      scanned: sources.reduce((sum, s) => sum + s.scanned, 0),
      invalid: sources.reduce((sum, s) => sum + s.invalid, 0),
      sources,
      entries: top.map((p) => ({ ...p, profile: null, reason: null })),
    };
  }

  async function details(
    p: Entry,
    refresh: boolean,
    version: string,
  ): Promise<Entry> {
    try {
      const key = [p.url, p.specId, version].join("|");
      const snapshot = await profiles.get(key, refresh, async () =>
        parseProfile(await fetchPage(p.url), p, p.region),
      );
      return { ...p, profile: snapshot.value };
    } catch (e) {
      return { ...p, reason: reason(e) };
    }
  }
  return async (
    q: Selection,
    options: { refresh?: boolean; summary?: boolean } = {},
  ): Promise<Board> => {
    const { refresh = false, summary = false } = options;
    const board = await roster(q, refresh);
    if (summary) return board;
    const entries = await Promise.all(
      board.entries.map((p) => {
        const source = board.sources.find((s) => s.region === p.region)!;
        return details(p, refresh, board.season + "|" + source.updated);
      }),
    );
    return { ...board, entries };
  };
}
export const getLadder = createLadder();
