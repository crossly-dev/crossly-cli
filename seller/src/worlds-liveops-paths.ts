/**
 * The spellings docs/creator/08 §10 promises over the generated
 * `worlds-analytics` group (mcp tools/worlds-analytics.ts):
 *
 *   crossly worlds analytics <exp> --report retention       → worlds-analytics report --experience-id <exp> --report retention
 *   crossly worlds analytics report|query …                 → worlds-analytics report|query …
 *   crossly worlds config get|put|versions|rollback <exp> … → worlds-analytics config-<verb> --experience-id <exp> …
 *   crossly worlds config set <exp> speed=20 mode=hard      → worlds-analytics config-set --experience-id <exp> --set '{"speed":20,"mode":"hard"}'
 *   crossly worlds experiments|events|alerts <verb> <exp> … → worlds-analytics <noun>-<verb> --experience-id <exp> …
 *   crossly worlds audit <exp>                              → worlds-analytics audit --experience-id <exp>
 *
 * Pure: it rewrites the path and adds flags; the generated command does the rest.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOUNS = new Set(['config', 'experiments', 'events', 'alerts']);

/** `20` → 20, `true` → true, `{"a":1}` → object, anything else stays a string. */
function value(v: string): unknown {
  try {
    return JSON.parse(v);
  } catch {
    return v;
  }
}

export function worldsLiveOpsPath(path: readonly string[], raw: Record<string, string | boolean>): string[] {
  const [first, second, ...rest] = path;
  if (first !== 'worlds' || !second) return [...path];
  const takeExperience = (words: string[]): string[] => {
    const i = words.findIndex((w) => UUID.test(w));
    if (i >= 0 && raw['experience-id'] === undefined && raw.experienceId === undefined) {
      raw['experience-id'] = words[i]!;
      return [...words.slice(0, i), ...words.slice(i + 1)];
    }
    return words;
  };
  if (second === 'analytics') {
    const words = takeExperience(rest);
    const verb = words[0] === 'report' || words[0] === 'query' ? words.shift()! : 'report';
    return ['worlds-analytics', verb, ...words];
  }
  if (second === 'audit') return ['worlds-analytics', 'audit', ...takeExperience(rest)];
  if (!NOUNS.has(second)) return [...path];
  // `crossly worlds config <exp>` names no verb: the experience id is not one.
  const named = rest[0] !== undefined && !UUID.test(rest[0]);
  const verb = named ? rest[0]! : second === 'config' ? 'get' : 'list';
  let words = takeExperience(named ? rest.slice(1) : rest);
  if (second === 'config' && verb === 'set') {
    const pairs = words.filter((w) => /^[A-Za-z][A-Za-z0-9_.-]*=/.test(w));
    words = words.filter((w) => !pairs.includes(w));
    if (pairs.length) {
      const set = Object.fromEntries(pairs.map((p) => [p.slice(0, p.indexOf('=')), value(p.slice(p.indexOf('=') + 1))]));
      const prior = typeof raw.set === 'string' ? (JSON.parse(raw.set) as Record<string, unknown>) : {};
      raw.set = JSON.stringify({ ...prior, ...set });
    }
  }
  return ['worlds-analytics', `${second}-${verb}`, ...words];
}
