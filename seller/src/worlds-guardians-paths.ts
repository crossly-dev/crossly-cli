/**
 * The spellings for Mature, parental controls, the rating questionnaire and
 * the transparency report over the generated `worlds-guardians` group
 * (mcp tools/worlds-guardians.ts; docs/creator/07-SAFETY §2, §5.4, §7):
 *
 *   crossly worlds mature [status]                 → worlds-guardians mature-status
 *   crossly worlds mature on|off                   → worlds-guardians mature-set --show-mature true|false
 *   crossly worlds mature verify                   → worlds-guardians mature-verify
 *   crossly worlds parental [me]                   → worlds-guardians parental-me
 *   crossly worlds parental invite|withdraw        → worlds-guardians parental-invite|parental-withdraw
 *   crossly worlds parental accept <code> --pin …  → worlds-guardians parental-accept --code <code>
 *   crossly worlds parental children               → worlds-guardians parental-children
 *   crossly worlds parental child|set|pin|unlink <childId> … → worlds-guardians parental-<verb> --child-id <childId>
 *   crossly worlds rating [questionnaire]          → worlds-guardians rating-questionnaire
 *   crossly worlds rating compute <answers.json>   → worlds-guardians rating-compute --answers @<answers.json>
 *   crossly worlds transparency [month]            → worlds-guardians transparency-list | transparency-get --month <month>
 *
 * Pure: it rewrites the path and adds flags; the generated command does the rest.
 */
const NOUNS = new Set(['mature', 'parental', 'rating', 'transparency']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const CHILD_VERBS = new Set(['child', 'set', 'pin', 'unlink']);
const has = (raw: Record<string, string | boolean>, ...keys: string[]) => keys.some((k) => raw[k] !== undefined);

export function worldsGuardiansPath(path: readonly string[], raw: Record<string, string | boolean>): string[] {
  const [first, noun, verb, ...rest] = path;
  if (first !== 'worlds' || !noun || !NOUNS.has(noun)) return [...path];
  const out = (v: string, words: string[] = rest): string[] => ['worlds-guardians', `${noun}-${v}`, ...words];
  switch (noun) {
    case 'mature': {
      if (verb === 'on' || verb === 'off') {
        if (!has(raw, 'show-mature', 'showMature')) raw['show-mature'] = verb === 'on' ? 'true' : 'false';
        return out('set');
      }
      if (verb === 'verify' || verb === 'set') return out(verb);
      return out('status', verb === undefined || verb === 'status' ? rest : [verb, ...rest]);
    }
    case 'parental': {
      if (verb === undefined || verb === 'me') return out('me');
      if (verb === 'accept') {
        const [code, ...more] = rest;
        if (code === undefined || has(raw, 'code')) return out('accept');
        raw.code = code;
        return out('accept', more);
      }
      if (CHILD_VERBS.has(verb)) {
        const i = rest.findIndex((w) => UUID.test(w));
        if (i >= 0 && !has(raw, 'child-id', 'childId')) {
          raw['child-id'] = rest[i]!;
          return out(verb, [...rest.slice(0, i), ...rest.slice(i + 1)]);
        }
        return out(verb);
      }
      return out(verb);
    }
    case 'rating': {
      if (verb === undefined || verb === 'questionnaire') return out('questionnaire');
      if (verb === 'compute') {
        const [answers, ...more] = rest;
        if (answers !== undefined && !has(raw, 'answers')) {
          raw.answers = answers.trimStart().startsWith('{') || answers.startsWith('@') ? answers : `@${answers}`;
          return out('compute', more);
        }
        return out('compute');
      }
      return out(verb);
    }
    default: {
      // transparency
      if (verb === undefined || verb === 'list') return out('list');
      if (MONTH.test(verb)) {
        if (!has(raw, 'month')) raw.month = verb;
        return out('get');
      }
      if (verb === 'get') {
        const [month, ...more] = rest;
        if (month !== undefined && MONTH.test(month) && !has(raw, 'month')) {
          raw.month = month;
          return out('get', more);
        }
        return out('get');
      }
      return out(verb);
    }
  }
}
