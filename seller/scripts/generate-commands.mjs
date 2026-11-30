#!/usr/bin/env node
/**
 * Generate the CLI command tree from the MCP tool registry.
 *
 * ── WHY GENERATE AT ALL ──────────────────────────────────────────────
 * There is one command per MCP tool — the count lives in the generated header
 * below and in counts.json (scripts/developer-platform), never in prose. Hand-
 * writing a command per endpoint is not the hard part — keeping all of them in
 * step with an API that gains routes weekly is,
 * and every surface that drifts does so silently. `packages/mcp/src/registry.ts`
 * already carries a name, a human description and a JSON Schema for every one
 * of them, so the command tree is derived from it rather than transcribed.
 *
 * Parity stops being a discipline: add an MCP tool, get a command.
 *
 * ── WHY FILE + NAME, NOT NAME ALONE ──────────────────────────────────
 * Deriving `list_orders` → `orders list` from the NAME works for about half
 * the registry (`list_*` 58, `get_*` 46, `update_*` 15, `create_*` 12,
 * `delete_*` 12, `search_*` 7 — 150 of the 287 tools when this was written). The rest are noun-first
 * (`orders_bulk_export`), domain-prefixed (`imap_test`, `ai_enhance_listing`)
 * or irregular (`extension_online`, `oauth_init_url`).
 *
 * But the registry is ALREADY grouped by domain, one file per noun. So the
 * file gives the group and the name gives the verb, and the irregular names
 * stop being irregular — `submit_tracking` in `orders.ts` is plainly
 * `crossly orders submit-tracking`.
 *
 * ── WHY OUTPUT IS COMMITTED ──────────────────────────────────────────
 * `src/generated/commands.ts` is written into the repo, not produced at
 * install time. A generated tree that only exists after a build step is one
 * nobody can review, and a diff showing "47 new commands appeared" is exactly
 * the review that should happen when someone adds 47 endpoints.
 */
import { existsSync, readFileSync, readdirSync, realpathSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLI = join(HERE, '..');
/**
 * The registry is read through the dependency this package declares, never a sibling folder, so the script runs the
 * same in the monorepo and in a standalone clone of the public crossly-cli repo. In the monorepo
 * node_modules/@crossly/mcp links packages/mcp and the tools are its src/*.ts; installed from npm the package has
 * only dist/, whose compiled tools/*.js carry the same `name: '…'` literals, so the tree matches the installed
 * registry exactly (the one command-coverage.test.ts reads).
 */
const MCP = join(CLI, 'node_modules', '@crossly', 'mcp');
const MCP_REAL = existsSync(MCP) ? realpathSync(MCP) : null;
const FROM_SOURCE = Boolean(MCP_REAL && existsSync(join(MCP_REAL, 'src', 'tools')));
const TOOLS_DIR = MCP_REAL ? join(MCP_REAL, FROM_SOURCE ? 'src' : 'dist', 'tools') : null;
const EXT = FROM_SOURCE ? '.ts' : '.js';
if (!TOOLS_DIR || !existsSync(TOOLS_DIR)) {
  console.error('generate-commands: @crossly/mcp is not installed (node_modules/@crossly/mcp): install first');
  process.exit(1);
}
const OUT = join(CLI, 'src', 'generated', 'commands.ts');

/**
 * Groups whose filename is not the word a person would type.
 *
 * Kept deliberately short. A long list here means the registry's own file
 * names have stopped describing their contents, and the fix belongs there.
 */
const GROUP_ALIASES = {
  // `account` (your own) and `accounts` (connected marketplaces) are one
  // letter apart and mean different things — a genuine trap at a prompt, where
  // there is no docblock to disambiguate. The plural one is renamed for what
  // it actually holds: connect_platform, disconnect_platform, platform limits.
  accounts: 'platforms',
  action_log: 'logs',
  comp_watchlists: 'watchlists',
  connected_apps: 'apps',
  saved_views: 'views',
  'catalog-lookup': 'catalog',
  'policy-presets': 'policies',
  // Discovery is what a PLAYER does: `crossly play charts trending`, `crossly play search obby`, `crossly play vote <key> up`.
  'worlds-discovery': 'play',
  variation_groups: 'variations',
  pat: 'tokens',
};

/**
 * Verbs the derivation gets wrong, by tool name.
 *
 * Each entry is a judgement that the mechanical answer reads badly to a human,
 * not a gap in the rule.
 */
const VERB_OVERRIDES = {
  get_me: 'me',
  // One mailbox's picked-up emails vs the mailbox list: both derive to `email-connections list`.
  list_email_connection_emails: 'emails',
  // The print-ready label PDF vs sending it to the print agent (print_order_label keeps `print-label`).
  order_print_label: 'label-pdf',
  // Buyer-side trade drops share the wholesale-drops group: list vs one.
  buyer_trade_drops: 'buyer-list',
  buyer_trade_drop: 'buyer-get',
  // The app DIRECTORY (list_apps/get_app) owns `apps list`/`apps get`; the
  // connected-apps tools share the `apps` group, so disambiguate their verbs.
  list_connected_apps: 'connected',
  get_app: 'get',
  app_earnings: 'earnings',
  extension_online: 'extension-status',
  oauth_init_url: 'oauth-url',
  logout_all_sessions: 'logout-all',
  revoke_all_auth_sessions: 'revoke-all',
  // list_policies (v1 /policies, grouped by kind with defaults) and list_policy_presets share `policies`.
  list_policies: 'grouped',
  // run_workflow starts a run; get_workflow_run reads one. Both derive to `workflows run`.
  get_workflow_run: 'get-run',
  // A verb must start with a letter: "1099k-reconciliation" needs quoting in some shells.
  get_1099k_reconciliation: 'reconcile-1099k',

  // In listings.ts, `list_` abbreviates LISTING — it is the noun, not the verb
  // "list". The rule cannot know that (`list_listings` genuinely does start
  // with the verb), and guessing from what follows would be a heuristic that
  // breaks the next time someone adds `list_something`. Eight explicit lines
  // beat a clever rule nobody can predict.
  list_bulk_relist: 'bulk-relist',
  list_bulk_crosspost: 'bulk-crosspost',
  list_bulk_crosspost_preflight: 'bulk-crosspost-preflight',
  list_bulk_delist: 'bulk-delist',
  list_bulk_delete: 'bulk-delete',
  list_bulk_hard_delete: 'bulk-hard-delete',
  list_bulk_update: 'bulk-update',
  list_bulk_check_status: 'bulk-check-status',
  list_bulk_delist_preview: 'bulk-delist-preview',

  // `stake` is both a noun and a verb, so `get_cbx_stake` (read my stake)
  // and `stake_cbx` (put tokens at stake) both reduce to `cbx-rewards
  // stake`. The collision is real rather than cosmetic: one is a query
  // and the other locks tokens for a cooldown period, and a user who
  // meant to look would have staked.
  //
  // The ACTION keeps the bare verb because that is what somebody typing
  // `stake` intends; the read becomes explicit.
  get_cbx_stake: 'show-stake',

  // Files holding more than one noun, where the derivation gives two tools
  // the same command: vault-markets-joint-tod.ts (joint vaults + transfer on
  // death) and the oracle/DCM pair. Each keeps its noun in the verb.
  get_vault_joint_vault: 'get-joint',
  get_vault_tod: 'get-tod',
  accept_vault_joint_terms: 'accept-joint-terms',
  accept_vault_tod_terms: 'accept-tod-terms',
  get_vault_markets_oracle: 'get-oracle',
  get_vault_markets_dcm: 'get-dcm',

  // seller-events.ts holds the seller's own events AND the buyer's view of
  // everyone's. Stripping the noun leaves `list_seller_events` and
  // `list_events` both as `seller-events list` (and the two `get`s likewise);
  // the seller's own tools keep the bare verbs (they are the file's subject)
  // and the buyer side says what it does: browse the feed, view one by slug.
  list_events: 'browse',
  get_event: 'view',

  // worlds-analytics.ts holds five nouns (reports, config, experiments, live
  // events, alerts). Each verb leads with its noun so `crossly worlds config
  // set` / `crossly worlds experiments start` (src/worlds-liveops-paths.ts)
  // land on one command each, as docs/creator/08 §10 spells them.
  get_worlds_analytics: 'report',
  query_worlds_custom_event: 'query',
  get_worlds_config: 'config-get',
  put_worlds_config: 'config-put',
  set_worlds_config_values: 'config-set',
  list_worlds_config_versions: 'config-versions',
  rollback_worlds_config: 'config-rollback',
  list_worlds_experiments: 'experiments-list',
  create_worlds_experiment: 'experiments-create',
  get_worlds_experiment_results: 'experiments-results',
  update_worlds_experiment: 'experiments-update',
  start_worlds_experiment: 'experiments-start',
  stop_worlds_experiment: 'experiments-stop',
  ship_worlds_experiment: 'experiments-ship',
  list_worlds_live_events: 'events-list',
  create_worlds_live_event: 'events-create',
  update_worlds_live_event: 'events-update',
  cancel_worlds_live_event: 'events-cancel',
  list_worlds_alerts: 'alerts-list',
  get_worlds_alert_settings: 'alerts-settings',
  put_worlds_alert_settings: 'alerts-configure',
  ack_worlds_alert: 'alerts-ack',
  get_worlds_audit_log: 'audit',

  // worlds-guardians.ts holds four nouns (mature, parental, rating,
  // transparency). Each verb leads with its noun so `crossly worlds mature on` /
  // `crossly worlds parental set <child>` (src/worlds-guardians-paths.ts) land
  // on one command each.
  get_worlds_mature_status: 'mature-status',
  set_worlds_show_mature: 'mature-set',
  start_worlds_mature_verification: 'mature-verify',
  get_worlds_parental_link: 'parental-me',
  create_worlds_parent_invite: 'parental-invite',
  withdraw_worlds_parent_invite: 'parental-withdraw',
  accept_worlds_parent_invite: 'parental-accept',
  list_worlds_parental_children: 'parental-children',
  get_worlds_parental_child: 'parental-child',
  set_worlds_parental_controls: 'parental-set',
  change_worlds_parent_pin: 'parental-pin',
  unlink_worlds_parental_child: 'parental-unlink',
  get_worlds_rating_questionnaire: 'rating-questionnaire',
  compute_worlds_rating: 'rating-compute',
  list_worlds_transparency_reports: 'transparency-list',
  get_worlds_transparency_report: 'transparency-get',
};

/**
 * Words that are the NOUN and so add nothing to the verb.
 *
 * Drawn from the file basename AND the aliased group, each split on its
 * separator, each in both numbers. Both halves are needed: `accounts.ts` is
 * aliased to `platforms`, so `connect_platform` only loses its noun if the
 * ALIAS is considered — without it the command is `platforms connect-platform`.
 * And `action_log.ts` only strips if the basename is SPLIT, because no single
 * part of `list_action_log` equals `action_log`.
 */
function nounWords(base, group) {
  const words = new Set();
  for (const w of [...base.split(/[_-]/), ...group.split(/[_-]/)]) {
    if (!w) continue;
    words.add(w);
    words.add(`${w}s`);
    words.add(w.replace(/s$/, ''));
  }
  return words;
}

function deriveVerb(toolName, base, group) {
  if (VERB_OVERRIDES[toolName]) return VERB_OVERRIDES[toolName];

  const parts = toolName.split('_');
  const nouns = nounWords(base, group);
  const kept = parts.filter((p) => !nouns.has(p));

  // Everything was the noun (`list_orders` in orders.ts → nothing left but
  // `list`). If stripping consumed the whole name, keep the original: a
  // command called "" is worse than a slightly redundant one.
  let verb = kept.length > 0 ? kept : parts;

  // Drop a leading `get` when a noun follows it: `get_order_shipments` in
  // orders.ts derives to `get-shipments`, and `crossly orders shipments` is
  // the same command without the stutter. A BARE `get` stays — that is the
  // fetch-one verb and removing it would leave no command at all.
  if (verb.length > 1 && verb[0] === 'get') verb = verb.slice(1);

  return verb.join('-');
}

/** Extract tool metadata without executing the module. */
function parseToolFile(file) {
  const src = readFileSync(join(TOOLS_DIR, file), 'utf8');
  const out = [];
  // Tools are declared as object literals with `name:` then `description:`.
  // A regex is enough and keeps this script dependency-free; the guard test
  // compares the result against the REAL registry, so a parse that silently
  // missed a tool fails the build rather than shipping a smaller CLI.
  const re = /name:\s*'([a-z0-9_]+)'/g;
  let m;
  while ((m = re.exec(src))) out.push(m[1]);
  return out;
}

/**
 * One entry per DOMAIN, not per file.
 *
 * This used to be a flat `readdirSync(TOOLS_DIR).filter(endsWith('.ts'))`,
 * which silently stopped seeing a domain the moment it was split from
 * `tools/listings.ts` into `tools/listings/*` — the per-section directory + shim
 * pattern this repo uses for anything over 650 lines. Three domains were split
 * that way (automation, listings, orders) and the generator emitted a CLI
 * missing 148 of the registry's tools.
 *
 * It was NOT silent, only because `command-coverage.test.ts` diffs the generated
 * tree against the real registry and failed. Without that test this would have
 * shipped a CLI that simply could not call a third of the API.
 *
 * The group name comes from the top-level segment either way, so a file and a
 * directory of the same name produce the same command group.
 */
function domains() {
  const out = new Map(); // base -> relative .ts paths
  // ADD, never replace: a split domain has BOTH `listings.ts` (the re-export
  // shim) and `listings/` (the sections). They share a base name, so assigning
  // instead of appending let whichever readdir returned last win — and when
  // that was the shim, the domain contributed ZERO tools, because a shim holds
  // re-exports and no `name:` literals. That is how the first version of this
  // fix still emitted a CLI missing all 148 tools.
  const add = (base, paths) => out.set(base, [...(out.get(base) ?? []), ...paths]);

  for (const entry of readdirSync(TOOLS_DIR, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      const walk = (rel) =>
        readdirSync(join(TOOLS_DIR, rel), { withFileTypes: true }).flatMap((e) =>
          e.isDirectory()
            ? walk(join(rel, e.name))
            : e.name.endsWith(EXT) && e.name !== `types${EXT}`
              ? [join(rel, e.name)]
              : [],
        );
      add(entry.name, walk(entry.name));
      continue;
    }
    if (!entry.name.endsWith(EXT) || entry.name === `types${EXT}`) continue;
    add(entry.name.slice(0, -EXT.length), [entry.name]);
  }
  return out;
}

const commands = [];
const seen = new Map();

for (const [base, paths] of domains()) {
  const group = GROUP_ALIASES[base] ?? base.replace(/_/g, '-');
  // A split domain's shim re-exports its sections, so the same tool name can
  // appear in more than one file of the domain. Dedupe within the domain —
  // cross-domain collisions still fail loudly below.
  const tools = [...new Set(paths.flatMap((p) => parseToolFile(p)))];
  for (const tool of tools) {
    const verb = deriveVerb(tool, base, group);
    const path = `${group} ${verb}`;
    if (seen.has(path)) {
      // Two tools deriving to one command would make one unreachable. Fail
      // loudly at build time rather than shipping a CLI that silently cannot
      // call an endpoint.
      console.error(
        `\ncollision: "${path}" from both ${seen.get(path)} and ${tool}.\n` +
          `Add a VERB_OVERRIDES entry in scripts/generate-commands.mjs.\n`,
      );
      process.exit(1);
    }
    seen.set(path, tool);
    commands.push({ group, verb, tool });
  }
}

commands.sort((a, b) => (a.group + a.verb).localeCompare(b.group + b.verb));

const body = `/**
 * GENERATED by scripts/generate-commands.mjs — do not edit.
 *
 * ${commands.length} commands across ${new Set(commands.map((c) => c.group)).size} groups,
 * derived from the MCP tool registry. Run \`pnpm generate\` after changing it.
 *
 * Only the MAPPING lives here. Descriptions, flags and validation are read
 * from the registry at runtime, so help text can never disagree with the tool
 * it describes.
 */

export interface GeneratedCommand {
  /** Command group — the first word after \`crossly\`. */
  group: string;
  /** Verb within the group. */
  verb: string;
  /** The MCP tool this runs. Also usable directly: \`crossly api <tool>\`. */
  tool: string;
}

export const GENERATED_COMMANDS: GeneratedCommand[] = ${JSON.stringify(commands, null, 2)};

/** Lookup by \`"group verb"\`. */
export const COMMAND_INDEX: ReadonlyMap<string, GeneratedCommand> = new Map(
  GENERATED_COMMANDS.map((c) => [\`\${c.group} \${c.verb}\`, c]),
);

/** Lookup by MCP tool name — the \`crossly api\` path. */
export const TOOL_INDEX: ReadonlyMap<string, GeneratedCommand> = new Map(
  GENERATED_COMMANDS.map((c) => [c.tool, c]),
);
`;

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, body, 'utf8');

const groups = new Set(commands.map((c) => c.group));
console.log(`generated ${commands.length} commands across ${groups.size} groups → src/generated/commands.ts`);
