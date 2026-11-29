/**
 * The command tree, derived from the buyer MCP registry.
 *
 * ── WHY THE MAP IS EXPLICIT HERE ─────────────────────────────────────
 * `@crossly/cli` derives 287 commands from tool names by rule, because at that
 * size a rule is the only maintainable option and a wrong guess costs one odd
 * verb. There are THIRTY buyer tools. A rule over that few names would produce
 * `crossly-buyer my get-my-cart` and similar, which is worse in every way than
 * writing `cart get` down once.
 *
 * The guard test asserts this map covers the registry exactly, so adding a tool
 * without a command here fails the build rather than silently shipping a CLI
 * that is missing an endpoint.
 */
import { ALL_TOOLS, type ToolDef } from '@crossly/buyer-mcp/registry';

export interface Command {
  /** Noun the user types first, e.g. `cart`. */
  group: string;
  /** Verb after the noun, e.g. `get`. */
  verb: string;
  /** The MCP tool this runs. */
  tool: string;
}

/**
 * tool name → `<group> <verb>`.
 *
 * Read the right-hand column aloud: "cart get", "cart add", "offers make".
 * That is the whole test for whether a name is right.
 */
const MAP: Record<string, string> = {
  get_my_shopping_profile: 'profile get',
  list_my_purchases: 'orders list',
  get_my_cashback: 'cashback list',

  get_my_cart: 'cart get',
  add_to_my_cart: 'cart add',
  remove_from_my_cart: 'cart remove',
  quote_my_cart: 'cart quote',

  list_my_wishlists: 'wishlists list',
  get_my_wishlist_items: 'wishlists items',
  create_my_wishlist: 'wishlists create',
  add_to_my_wishlist: 'wishlists add',

  report_shopping_activity: 'activity report',
  list_my_shopping_activity: 'activity list',
  // Saved cards (express checkout): list them, pick the default. Adding a card stays in the browser/app.
  list_my_saved_cards: 'cards list',
  set_my_default_card: 'cards default',
  get_my_shopping_preferences: 'activity preferences',

  offer_on_listing: 'offers make',

  list_shopping_agent_sessions: 'agent list',
  start_shopping_agent: 'agent start',
  get_shopping_agent_session: 'agent get',
  delete_shopping_agent_session: 'agent delete',
  talk_to_shopping_agent: 'agent say',
  react_to_agent_option: 'agent react',
  act_on_agent_option: 'agent act',

  // Vault Markets, read only: what the vault is worth, and the quotes behind it.
  get_my_vault_worth: 'vault worth',
  list_my_vault_holdings: 'vault holdings',
  get_my_vault_history: 'vault history',
  list_my_vault_watchlist: 'vault watchlist',
  list_my_instant_exit_quotes: 'vault exits',
  get_my_instant_exit_quote: 'vault exit',
  list_vault_indexes: 'vault indexes',
  get_vault_index: 'vault index',
  // Vault Shares, read only.
  get_my_vault_shares: 'vault shares',
  list_vault_share_series: 'vault share-series',
  get_vault_share_series: 'vault share-series-get',
  // Fractional options, read only.
  list_vault_option_series: 'options series',
  get_vault_option_chain: 'options chain',
  get_vault_option_implied_vol: 'options iv',
  list_my_vault_option_positions: 'options positions',
  list_vault_option_strategies: 'options strategies',
  get_vault_options_analytics: 'options analytics',
  get_my_vault_options_risk: 'options risk',
  list_my_vault_option_strategies: 'options my-strategies',
  list_my_vault_option_notices: 'options notices',
  list_vault_prediction_markets: 'vault predictions',
  get_vault_prediction_market: 'vault prediction',
  list_my_prediction_positions: 'vault prediction-positions',
  get_vault_predictions_board: 'vault prediction-board',
  get_vault_prediction_history: 'vault prediction-history',
  get_vault_prediction_event: 'vault prediction-event',
  get_vault_prediction_leaderboard: 'vault prediction-leaderboard',
  list_vault_prediction_comments: 'vault prediction-comments',
  // Vault Shares round 14, read only.
  get_vault_share_drops: 'vault share-drops',
  list_vault_share_baskets: 'vault share-baskets',
  get_vault_share_basket: 'vault share-basket',
  get_vault_share_price_history: 'vault share-history',
  get_vault_share_perks: 'vault share-perks',
  list_my_vault_share_auto_invest: 'vault share-auto-invest',
  list_my_vault_share_gifts: 'vault share-gifts',
  // Loyalty clubs: tiers, progress, typed perks; join or leave.
  list_my_loyalty_clubs: 'loyalty list',
  get_seller_loyalty_club: 'loyalty club',
  join_seller_loyalty_club: 'loyalty join',
  leave_seller_loyalty_club: 'loyalty leave',
  // Points history (E2) and the rewards shelf (E3): spend points on typed perks.
  list_my_loyalty_points: 'loyalty points',
  list_loyalty_rewards_shelf: 'loyalty rewards',
  redeem_loyalty_reward: 'loyalty redeem',
  // Group buys (E4): the tier share link.
  get_group_buy_share_link: 'group-buys share',
  // Store browsing: a store's listings with program chips.
  browse_store_listings: 'stores listings',

  // Wholesale buying (W3): quotes, order sheets, reorder, CSV / PO, the trade cart, suppliers, statement.
  list_my_wholesale_quotes: 'trade quotes',
  request_wholesale_quote: 'trade request-quote',
  get_my_wholesale_quote: 'trade quote',
  accept_wholesale_quote: 'trade accept-quote',
  withdraw_wholesale_quote: 'trade withdraw-quote',
  list_my_order_sheets: 'trade sheets',
  get_my_order_sheet: 'trade sheet',
  save_order_sheet: 'trade save-sheet',
  update_order_sheet: 'trade update-sheet',
  delete_order_sheet: 'trade delete-sheet',
  list_my_wholesale_orders: 'trade orders',
  reorder_wholesale_order: 'trade reorder',
  validate_wholesale_upload: 'trade validate-upload',
  get_my_wholesale_cart: 'trade cart',
  set_wholesale_po_reference: 'trade set-po',
  list_my_suppliers: 'trade suppliers',
  get_my_trade_statement: 'trade statement',
  list_my_freight_requests: 'trade freight-requests',
  request_freight_quote: 'trade request-freight',
  get_catalog_application_form: 'trade apply-form',
  apply_to_wholesale_catalog: 'trade apply',
  // Product passports: verify an item by its tag's code, claim it as its new owner.
  get_product_passport: 'passports verify',
  claim_product_passport: 'passports claim',
  // Your World home (WD8: it lives on the buyer account): the home, what can go in it, its co-builders, the guestbook.
  get_my_home: 'home get',
  update_my_home: 'home update',
  set_my_home_layout: 'home set-layout',
  list_my_home_placeable: 'home placeable',
  list_my_home_builders: 'home builders',
  set_my_home_builders: 'home set-builders',
  hide_my_home_guestbook_entry: 'home hide-guestbook-entry',
  list_homes_i_co_build: 'home co-building',
  list_my_pets: 'home pets',
  set_my_active_pet: 'home set-pet',
  // Your wallets: the perks (holder discounts) the NFTs in them unlock.
  list_my_wallet_perks: 'wallets perks',
  // W7 buyer companies: teammates, roles, approval limits, spend approvals, shared addresses; paying an invoice.
  get_my_company: 'company get',
  create_company: 'company create',
  update_company: 'company update',
  invite_company_member: 'company invite',
  update_company_member: 'company update-member',
  remove_company_member: 'company remove-member',
  set_company_addresses: 'company set-addresses',
  list_spend_approvals: 'company approvals',
  request_spend_approval: 'company request-approval',
  decide_spend_approval: 'company decide-approval',
  get_invoice_pay_quote: 'trade invoice-pay-quote',
  get_invoice_pay_link: 'trade invoice-pay-link',
};

export const COMMANDS: Command[] = Object.entries(MAP).map(([tool, path]) => {
  const [group, verb] = path.split(' ');
  return { group: group!, verb: verb!, tool };
});

export const TOOL_BY_COMMAND = new Map<string, ToolDef>(
  COMMANDS.map((c) => {
    const tool = ALL_TOOLS.find((t) => t.name === c.tool);
    if (!tool) throw new Error(`commands.ts maps ${c.tool}, which is not in the registry`);
    return [`${c.group} ${c.verb}`, tool];
  }),
);

/** Groups in a stable order, for help output. */
export function groups(): Map<string, Command[]> {
  const out = new Map<string, Command[]>();
  for (const c of COMMANDS) {
    if (!out.has(c.group)) out.set(c.group, []);
    out.get(c.group)!.push(c);
  }
  return out;
}

export { ALL_TOOLS };
export type { ToolDef };
