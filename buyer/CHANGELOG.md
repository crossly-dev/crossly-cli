# @crossly/buyer-cli

## 0.2.16

_2027-01-01_

- Maintenance release: internal changes and dependency updates, with no change recorded for users of the package.

## 0.2.15

_2026-12-31_

- Maintenance release: internal changes and dependency updates, with no change recorded for users of the package.

## 0.2.14

_2026-12-31_

- The buyer glance for watches is on the Buyer API: `GET /v1/buyer/glance` returns, in one small flat response (about 3 KB), the orders on the way (stage, carrier, estimated day, the carrier's latest line), the offers waiting on you (a seller's offer to answer, an accepted offer to pay), saved items that got cheaper (was and now, each with its `currency`), the unread message count and one headline. SDK: `client.glance.get({ orders, limit })`. MCP: `get_my_glance` (in the `shopping` toolset, not in the hosted default list). CLI: `crossly-buyer widget glance`. Each section needs its own scope (`buyer:orders:read`, `buyer:offers:read`, `buyer:wishlist:read`, `buyer:profile:read`) and is `null` without it; a token with none of the four is refused. Read only.
- The glance the Crossly Shop phone widgets show is on the Buyer API: `GET /v1/buyer/widget/summary` returns up to three orders worth watching (stage, carrier, estimated delivery day), up to three saved items (watchlist and wishlists, `source` says which) that cost less than when you saved them, up to three of today's deals and the next drop. SDK: `client.phoneWidget.summary()`. MCP: `get_my_phone_widget_summary` (in the `shopping` toolset, not in the hosted default list). CLI: `crossly-buyer widget summary`. Needs `buyer:orders:read`; the price drops are filled only for a token that also holds `buyer:wishlist:read`. Read only.

  Wishlist items now remember what they cost when they were saved: `GET /v1/buyer/wishlists/{id}/items` returns `priceAtAddCents` on each item (null for items saved before this release, until their price is next read).

## 0.2.13

_2026-12-30_

- Maintenance release: internal changes and dependency updates, with no change recorded for users of the package.

## 0.2.12

_2026-12-29_

Covers every version published after 0.1.0: those releases had no entry here.

- Fractional options on Crossly prices (wsOpts). SDK: `vaultMarkets.options` (overview, series, chain, implied vol, contract, book, daily prices, settlement, quote, place / list / cancel orders, positions, payoff, margin, hedges, covered calls, practice). MCP: 36 `*_vault_option*` tools; CLI: the `vault-markets-options` command group. Buyer SDK / MCP / CLI: read-only `optionSeries`, `optionChain`, `optionImpliedVol`, `optionPositions`.
- Fractional options to industry standard (round 14, r14Opts). SDK: `vaultMarkets.optionsPro` (strategy kinds and preview, place / list / cancel strategies at one net price, the combo book, strategy RFQ, analytics, portfolio risk, roll, auto-close, notices, practice strategies). MCP / CLI: 22 strategy, analytics, risk and order-handling tools. Buyer SDK / MCP / CLI: read-only `optionStrategies`, `optionAnalytics`, `optionRisk`, `optionStrategyOrders`, `optionNotices`.
- Vault Shares: fractional shares of vaulted items (series, offerings, share book, buyouts, practice)

## 0.1.0

_Baseline: the version published before changesets (2026-10-12). Earlier history is in the monorepo's git log; every release from here is recorded by `node scripts/changeset.mjs version`._
