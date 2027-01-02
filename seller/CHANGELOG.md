# @crossly/cli

## 0.3.29

_2027-01-02_

- Maintenance release: internal changes and dependency updates, with no change recorded for users of the package.

## 0.3.28

_2027-01-02_

- Maintenance release: internal changes and dependency updates, with no change recorded for users of the package.

## 0.3.27

_2027-01-01_

- Maintenance release: internal changes and dependency updates, with no change recorded for users of the package.

## 0.3.26

_2027-01-01_

- Maintenance release: internal changes and dependency updates, with no change recorded for users of the package.

## 0.3.25

_2026-12-31_

- Maintenance release: internal changes and dependency updates, with no change recorded for users of the package.

## 0.3.24

_2026-12-31_

- Maintenance release: internal changes and dependency updates, with no change recorded for users of the package.

## 0.3.23

_2026-12-30_

- Currency on the rest of the money the API sends. Additive: no field changed name or unit.

  Customers: `totalSpent` is now a true total in your store currency (each order converted at the rate of the day it sold) with `currency` and `unconvertedSales` beside it, and each order in a customer's history has its own `currency`. Returns carry `currency` on the list, the detail and write responses, and on the refund quote. `GET /v1/orders/{id}/refunds` rows and refund responses carry `currency`.

  Repricing: reprice events, an assignment's `lastMove` and a waiting approval's `reprice` carry the `currency` of the price that marketplace copy shows (null for events recorded before); an assignment's floor has `floorCurrency`. `GET /v1/listings/{id}/offer-floor` already named its `currency`.

  Price history returns one currency per reply (`currency`, and `otherCurrencies` for what was left out) instead of mixing price points. Comp watchlists and their comps name `currency` (US dollars). The marketplace label quote names its `currency`.

  Types gain the matching optional fields.

## 0.3.22

_2026-12-30_

- Maintenance release: internal changes and dependency updates, with no change recorded for users of the package.

## 0.3.21

_2026-12-30_

- Asana: `crossly.asana.sendTestTask()` and `view=test_task` on the MCP tool `asana_integration`, over POST /v1/integrations/asana/test-task. It creates one sample task named Crossly test task in the project you picked and returns its link, so you can see the integration work without a sale. Completing the test task changes nothing in Crossly. At most one a minute per store.
- Multi-currency reads. Every order, sale and offer now carries `currency` (ISO 4217, upper-case, never null): the currency its amounts are in, which is the marketplace's own (an eBay UK order is GBP). The `sale.detected`, `order.created`, `order.refunded`, `refund.issued` and offer webhooks carry it too.

  Totals are now in your store currency. Analytics, books, the order and sale summaries and the glance used to add amounts in different currencies together as if they were the same; each sale is now converted at the exchange rate of the day it was made (European Central Bank reference rates) before it is summed. Those responses gain a top-level `currency` (the store currency all of their sums are in) and `unconvertedSales` (how many sales were left out because their currency has no exchange rate, normally 0). No field changed name or unit. If all your sales are in your store currency, no number changes.

  `GET /v1/glance` (`crossly.glance.get`, `get_glance`) reports the store currency instead of a fixed `USD`, and each order in its list has its own `currency`. `health.nonUsdSales` is deprecated: it now equals `health.unconvertedSales`. The books transactions CSV gains converted columns only when a sale is in another currency than the books; a single-currency file is unchanged. The 1099-K comparison is in US dollars whatever your store currency.

  Offers. `GET /v1/inbox` conversations (and offer messages inside one) carry `offerCurrency` beside `offerAmount`. The offer routes (`POST /v1/inbox/{id}/offer`, `/v1/inbox/conversations/{id}/offer-action`, `/v1/inbox/{id}/send-offer`, `/v1/offers/{id}/respond`) take the amount in the offer's own currency, as before, and now say so: the response has `currency`, and you may send `currency` with the amount. If it is not the offer's currency the request is refused with `currency_mismatch` and nothing is sent. `GET /v1/listings/{id}/offer-floor` returns the floor in the currency of the listing on that platform, with `currency`.

  `GET /v1/insights/by-platform` gains the top-level `currency` and `unconvertedSales`.

  Rules you saved with fixed amounts (counter with, amount off, offer price) keep meaning your store currency: when a rule answers or sends an offer on a listing in another currency, the amount is converted at the day's rate. Your floor and break-even are applied the same way.

  Types: `currency` and `unconvertedSales` on totals responses, and `health.unconvertedSales`, are no longer optional in the SDK types (the API always sends them). A goal carries `targetCurrency`, and its progress `targetInCurrency`. The item analytics response carries `priceCurrency`. The `sale.detected` test delivery no longer includes `netProfit`, which a real delivery never had. A currency whose last published exchange rate is more than ten days old on the day of a sale now counts as unconverted for that sale.
- Glance: `crossly.glance.get({ orders, tz })` and the MCP tool `get_glance` over the new GET /v1/glance. One small response for watch faces and home-screen widgets: 30-day net sales, the number of orders to ship, the unread count and a short, flat list of the orders to ship (about 4.5 KB with 12 orders). A part your token may not read is null: revenue needs `analytics:read`, the to-ship count and list `orders:read`, unread `inbox:read`.

## 0.3.20

_2026-12-29_

- Maintenance release: internal changes and dependency updates, with no change recorded for users of the package.

## 0.3.19

_2026-12-29_

Covers every version published after 0.2.0: those releases had no entry here.

- Account closure checklist: `account.closureChecklist()` / `get_account_closure_checklist` / `crossly account closure-checklist` (GET /v1/account/closure-checklist) says what closing the account will and will not do. Requesting deletion now pauses every automation and ends subscriptions at period end; the responses carry `subscriptionsEnding` and `billingResumed`.
- Activity Log rebuilt (BREAKING for `/v1/action-log` and `actionLog`). Every event now carries `view`, the server's plain-words rendering (title, item, sentence, fields, who did it, failure headline + advice), and typed `detail`. Removed: `ipAddress`, `userAgent`, `subjectUserId`; `requestSummary` / `resultSummary` moved into `debug`. Paging is `cursor` / `pagination.nextCursor` (`offset` deprecated, 1000 deep). New filters `area`, `actorUserId`, `at`. SDK: typed `ActionLogEvent` / `ActionLogView` / `ActionLogPage`, `actionLog.iterate`, `histogram`, `createExport` / `getExport` / `downloadExport`. MCP: `action_log_histogram`, `create_action_log_export`, `get_action_log_export`; `list_action_log` takes `area`, `actorUserId`, `cursor`, `at`. `crossly logs` prints the view's title, item and failure advice.
- Asana integration: `crossly.asana` (status, workspaces, projects, sections, update, tasks, disconnect) and the MCP tool `asana_integration` over GET/PATCH/DELETE /v1/integrations/asana and its picker and task routes. Store events create Asana tasks in the project you pick; two opt-in settings, both off to start, let a completed order task mark the order shipped and a task added in Asana become an unlisted item.
- crossly login runs on Atlas's own CLI sign-in (createCliLogin from @atlasauth/backend): the same browser sign-in with a loopback redirect and PKCE, the same device code over SSH or with --device, and the token still names Crossly's API as its resource. Your stored session in ~/.crossly/auth.json keeps working; logout revokes at Atlas as before.
- crossly login signs in with Atlas directly: the issuer's own endpoints (OIDC discovery at <web origin>/atlas, CROSSLY_ATLAS_ISSUER to override) instead of Crossly's legacy /oauth relay, asking for openid + offline_access; crossly logout revokes the refresh token at Atlas.
- Crossly Worlds analytics + live ops: reports (overview, engagement, retention, monetization, funnels, economy, performance, custom), custom-event queries, remote config pushed to running servers, A/B experiments with always-valid intervals and guardrail auto-stop, scheduled live events, alerts and the live-ops audit log (sdk.worldsAnalytics, worlds-analytics MCP tools, crossly worlds analytics|config|experiments|events|alerts|audit).
- Customer notes: customers.setNotes() / set_customer_notes (PUT /v1/customers/:handle/notes); customers.get() returns notes
- MCP tool annotations follow OpenAI's ChatGPT app directory rules: every write is destructiveHint true unless it only adds a record, and openWorldHint is true for any tool that reaches a connected marketplace or a third-party system (email, CRM, AI provider, print / mail, design tools, carriers). Renamed: list_bulk_relist → bulk_relist_listings, list_bulk_crosspost → bulk_crosspost_listings, list_bulk_crosspost_preflight → preflight_bulk_crosspost, list_bulk_delist → bulk_delist_listings, list_bulk_delete → bulk_delete_listings, list_bulk_hard_delete → bulk_hard_delete_listings, list_bulk_update → bulk_update_listings, list_bulk_update_rows → bulk_update_listing_rows, list_bulk_update_preview → preview_bulk_update, list_bulk_check_status → bulk_check_listing_status, list_bulk_delist_preview → preview_bulk_delist, customers_bulk_delete → bulk_delete_customers. Split: reprice_events (list) + approve_reprice_event + skip_reprice_event; policy_returns (list) + mark_policy_return_received; place_detection_rule → insert_detection_rule + replace_detection_rule_at_position; confirm_detected_event (preselected actions) + confirm_detected_event_with_actions. Removed create_trade_block_post (its route is retired and always refused).
- Open platform GA (P7). SDK: `developerApps` (Worlds client certification, conformance runs, app verification for `worlds:publish` / `worlds:monetize`) and `creatorRewards` (formula, months, your report); earnings source `creator_rewards`. MCP: 17 open-platform tools (`*_app_certification`, `*_conformance_run*`, `*_app_verification`, `check_app_domain`, `*_creator_rewards*`). CLI: the `open-platform` command group. Webhooks: `world.rewards_credited`, `app.certification_decided`, `app.verification_decided`.
- Plan catalog: account.listPlans() / list_plans read GET /v1/billing/plans (Stripe prices, limits, features)
- Sandbox: the separate sandbox host (sandbox.crossly.net) is retired. Every token, `_test_` included, now defaults to https://crossly.net/api, where a test token acts on the sandbox seller it was minted for (Settings → API & developers → Sandbox). `SANDBOX_BASE_URL` is kept as an export and equals the production base.
- Sandbox: `_test_` tokens default to https://sandbox.crossly.net/api (production and the sandbox each refuse the other's tokens with `credential_environment_mismatch`). CLI: 29 commands for tools that had no command (seller events, storefront sections, group buys, world controls…); the buyer-side events are `seller-events browse|show`. MCP: package descriptions state the real tool counts.
- Saved replies: cannedResponsesReorder() / reorder_canned_responses (PUT /v1/inbox/canned-responses/order); canned responses carry sortOrder and list in the seller's order
- Fractional options on Crossly prices (wsOpts). SDK: `vaultMarkets.options` (overview, series, chain, implied vol, contract, book, daily prices, settlement, quote, place / list / cancel orders, positions, payoff, margin, hedges, covered calls, practice). MCP: 36 `*_vault_option*` tools; CLI: the `vault-markets-options` command group. Buyer SDK / MCP / CLI: read-only `optionSeries`, `optionChain`, `optionImpliedVol`, `optionPositions`.
- Fractional options to industry standard (round 14, r14Opts). SDK: `vaultMarkets.optionsPro` (strategy kinds and preview, place / list / cancel strategies at one net price, the combo book, strategy RFQ, analytics, portfolio risk, roll, auto-close, notices, practice strategies). MCP / CLI: 22 strategy, analytics, risk and order-handling tools. Buyer SDK / MCP / CLI: read-only `optionStrategies`, `optionAnalytics`, `optionRisk`, `optionStrategyOrders`, `optionNotices`.
- Vault Shares: fractional shares of vaulted items (series, offerings, share book, buyouts, practice)

## 0.2.0

_Baseline: the version published before changesets (2026-10-12). Earlier history is in the monorepo's git log; every release from here is recorded by `node scripts/changeset.mjs version`._
