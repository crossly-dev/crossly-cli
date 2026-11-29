/**
 * Three-word commands over the generated two-word tree.
 *
 * The registry derives `group verb` from a tool's file and name, so the
 * Classic game lifecycle in mcp tools/worlds.ts comes out as
 * `crossly worlds classic-versions`. The plan's spelling is
 * `crossly worlds classic versions` (docs/creator/09-DEVELOPER-PLATFORM.md:
 * `crossly worlds|items|cards ...`), so a listed sub-group's next word is
 * joined onto it here -- both spellings run the same command.
 *
 * A tool FILE of its own (mcp tools/worlds-badges.ts → group `worlds-badges`)
 * is promoted the other way: `crossly worlds badges list` runs
 * `crossly worlds-badges list`.
 */
const SUBGROUPS: Record<string, readonly string[]> = {
  worlds: ['classic'],
};

/** `crossly <first> <second> ...` → the generated group `<first>-<second>`. */
const PROMOTED: Record<string, readonly string[]> = {
  worlds: ['badges'],
};

/** `[worlds, classic, versions, ...]` -> `[worlds, classic-versions, ...]`; `[worlds, badges, list]` -> `[worlds-badges, list]`; anything else unchanged. Pure. */
export function joinSubgroups(path: readonly string[]): string[] {
  const [first, second, third, ...rest] = path;
  if (first && second && PROMOTED[first]?.includes(second)) return [`${first}-${second}`, ...path.slice(2)];
  if (first && second && third && SUBGROUPS[first]?.includes(second)) return [first, `${second}-${third}`, ...rest];
  return [...path];
}
