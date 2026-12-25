import type { Entry, Profile } from "./model";
export type Section = keyof Profile["talents"] | "gear";
export function comparison(players: Entry[], section: Section, slot: string) {
  const rows = new Map<
    string,
    { name: string; icon: string | null; values: (number | null)[] }
  >();
  const lists = players.map((p) => {
    const profile = p.profile;
    if (!profile) return null;
    if (section === "gear") {
      const items = profile.gear.filter((i) => i.slot === slot);
      return items.length
        ? items.map((i) => ({
            key: String(i.id || i.name),
            name: i.name,
            rank: 1,
            icon: i.icon,
          }))
        : null;
    }
    const options = profile.talents[section];
    // A partial PvP selection can't rule out an unreported talent.
    if (!options.length || (section === "pvp" && options.length !== 3))
      return null;
    return options.map((t) => ({
      key: String(t.id || t.name),
      name: t.name,
      rank: t.rank ?? 1,
      icon: t.icon,
    }));
  });
  lists.forEach((list, index) =>
    list?.forEach((item) => {
      if (!rows.has(item.key))
        rows.set(item.key, {
          name: item.name,
          icon: item.icon,
          values: lists.map((group) => (group ? 0 : null)),
        });
      rows.get(item.key)!.values[index] = item.rank;
    }),
  );
  const all = Array.from(rows)
    .map(([key, row]) => ({
      ...row,
      key,
      selected: row.values.filter(Boolean).length,
      changed: new Set(row.values.filter((v) => v !== null)).size > 1,
    }))
    .sort((a, b) => b.selected - a.selected);
  return { count: lists.filter(Boolean).length, rows: all };
}
