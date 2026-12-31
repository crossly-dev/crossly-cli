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

  list_my_appointments: 'appointments list',
  cancel_my_appointment: 'appointments cancel',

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
  // Store credit per store (a return, a loyalty reward or goodwill), spent at that store's checkout by itself.
  list_my_store_credit: 'wallets store-credit',
  // The glance the phone widgets show: parcels on their way, watched items that got cheaper, deals, the next drop.
  get_my_phone_widget_summary: 'widget summary',
  // The watch-sized glance: the most pressing thing, orders, offers waiting on you, price drops, unread messages.
  get_my_glance: 'widget glance',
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
  // Moved from the seller server's buyer tools (wave 44, cq-imports-47).
  // Catalogue and monitors.
  search_catalog: 'catalog search',
  get_catalog_listing: 'catalog listing',
  get_seller_trust: 'catalog seller-trust',
  check_listing_availability: 'catalog availability',
  get_listing_shipping: 'catalog shipping',
  quote_landed_cost: 'catalog landed-cost',
  get_catalog_facets: 'catalog facets',
  get_fx_rates: 'catalog fx',
  browse_catalog: 'catalog browse',
  search_sellers: 'catalog sellers',
  get_listing_sold_history: 'catalog sold-history',
  list_buyer_monitors: 'monitors list',
  create_buyer_monitor: 'monitors create',
  get_buyer_monitor_matches: 'monitors matches',
  update_buyer_monitor: 'monitors update',
  delete_buyer_monitor: 'monitors delete',
  // Offers, auctions, badges.
  list_my_offers: 'offers list',
  answer_my_offer: 'offers answer',
  list_my_auctions: 'auctions list',
  get_auction_activity: 'auctions activity',
  get_buyer_badges: 'profile badges',
  // Creation reviews.
  get_creations_to_review: 'reviews to-review',
  get_creation_page: 'reviews creation',
  review_creation: 'reviews write',
  remove_creation_review: 'reviews remove',
  // Gift cards (buying one stays in the seller server).
  list_my_gift_cards: 'gift-cards list',
  get_gift_card_credit: 'gift-cards credit',
  redeem_gift_card: 'gift-cards redeem',
  // Lists and following.
  saved_for_later: 'cart saved',
  combined_total_requests: 'cart total-requests',
  manage_wishlist: 'wishlists manage',
  clear_recently_viewed: 'activity clear-viewed',
  followed_sellers: 'following sellers',
  // Live Shop: scan, identify, lock-on.
  find_cheapest_anywhere: 'scan anywhere',
  identify_item: 'scan identify',
  scan_item: 'scan item',
  start_scan_session: 'scan start',
  end_scan_session: 'scan end',
  list_scan_sessions: 'scan sessions',
  get_scan_session: 'scan session',
  start_lockon: 'scan lockon',
  observe_lockon: 'scan observe',
  confirm_lockon: 'scan confirm',
  // After purchase.
  get_order_options: 'orders options',
  act_on_order: 'orders act',
  export_my_orders: 'orders export',
  report_seller: 'orders report-seller',
  report_store: 'orders report-store',
  get_my_cases: 'cases list',
  act_on_case: 'cases act',
  get_my_feedback: 'feedback list',
  leave_feedback: 'feedback leave',
  revise_feedback: 'feedback revise',
  return_purchase: 'orders return',
  request_buyback: 'orders buyback',
  // W7 and wave 3.
  usdc_checkout: 'catalog usdc',
  try_on: 'catalog try-on',
  protection_plans: 'orders protection-plans',
  listing_audio_summary: 'catalog audio-summary',
  price_guarantee: 'catalog price-guarantee',
  video_requests: 'catalog video-requests',
  gift_registries: 'registries manage',
  size_memory: 'profile size-memory',
  // Cross-marketplace extras.
  fit_garments: 'profile fit-garments',
  card_breaks: 'breaks manage',
  together_room: 'together room',
  shop_together: 'together rooms',
  discover_more: 'catalog discover',
  delivery_info: 'orders delivery',
  gift_finder: 'catalog gift-finder',
  listing_insight: 'catalog insight',
  cart_optimizer: 'cart optimize',
  instant_offers: 'collection instant-offers',
  collection_sets: 'collection sets',
  // Drops, events, live shows, trade drops.
  join_drop: 'drops join',
  leave_drop: 'drops leave',
  get_my_drop_entry: 'drops entry',
  list_events: 'events list',
  get_event: 'events get',
  rsvp_event: 'events rsvp',
  cancel_event_rsvp: 'events cancel-rsvp',
  live_show_buyer: 'live shows',
  buyer_trade_drops: 'trade drops',
  buyer_trade_drop: 'trade drop',
  buyer_prebooks: 'trade prebooks',
  // Friends, boards, clubs, shop the look.
  shop_with_friends: 'friends manage',
  outfit_boards: 'boards manage',
  loyalty_clubs: 'loyalty clubs',
  get_shop_the_look: 'catalog look',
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
