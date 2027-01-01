<p align="center">
  <a href="https://crossly.net"><img src="https://crossly.net/logo.png" alt="Crossly" height="64"></a>
</p>
<h1 align="center">Crossly CLI</h1>
<p align="center">Crossly from the terminal: one command for every endpoint, for people and for agents.</p>
<p align="center">
  <a href="https://crossly.net"><img src="https://raw.githubusercontent.com/crossly-dev/.github/main/badges/official-sdk.svg" alt="Official Crossly SDK" height="28"></a><br>
  <a href="https://www.npmjs.com/package/@crossly/cli"><img src="https://img.shields.io/npm/v/@crossly/cli?label=%40crossly%2Fcli" alt="npm @crossly/cli"></a>
  <a href="https://www.npmjs.com/package/@crossly/buyer-cli"><img src="https://img.shields.io/npm/v/@crossly/buyer-cli?label=%40crossly%2Fbuyer-cli" alt="npm @crossly/buyer-cli"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/crossly-dev/crossly-cli" alt="License"></a>
  <a href="https://github.com/crossly-dev/crossly-cli/actions/workflows/ci.yml"><img src="https://github.com/crossly-dev/crossly-cli/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://scorecard.dev/viewer/?uri=github.com/crossly-dev/crossly-cli"><img src="https://api.securityscorecards.dev/projects/github.com/crossly-dev/crossly-cli/badge" alt="OpenSSF Scorecard"></a>
  <a href="https://www.bestpractices.dev/projects/18993"><img src="https://www.bestpractices.dev/projects/18993/badge" alt="OpenSSF Best Practices"></a>
</p>
<p align="center">
  <a href="https://crossly.net/docs">Docs</a> ·
  <a href="https://crossly.net/docs/api-cli">Guide</a> ·
  <a href="https://crossly.net/register">Free account</a> ·
  <a href="https://github.com/crossly-dev">All Crossly repos</a>
</p>

## Quick start

```bash
npm i -g @crossly/cli
crossly login
crossly orders list --status pending
```

The shopper CLI is a separate binary:

```bash
npm i -g @crossly/buyer-cli
crossly-buyer login --token <buyer OAuth access token>
crossly-buyer cart get
```

## Packages in this repo

Crossly has two APIs with separate keys: the **seller** API runs a store, the **buyer** API is for shoppers. Each has its own package in this repo.

| Folder | Package | For |
|---|---|---|
| [`seller/`](./seller) | [`@crossly/cli`](https://www.npmjs.com/package/@crossly/cli) | `crossly`: the seller API |
| [`buyer/`](./buyer) | [`@crossly/buyer-cli`](https://www.npmjs.com/package/@crossly/buyer-cli) | `crossly-buyer`: the buyer API |

Each folder has its own README with setup and examples. Docs: https://crossly.net/docs/api-cli

## Authentication

- **`crossly`:** `crossly login` opens the browser (PKCE); `crossly login --device` prints a short code for SSH, containers and agent sandboxes. In CI set `CROSSLY_PAT` to a Personal Access Token from your secret store: it takes precedence over a stored session.
- **`crossly-buyer`:** `crossly-buyer login --token <access token>` with a buyer OAuth token (`buyer:*` scopes), or `CROSSLY_BUYER_TOKEN` in the environment. A seller token is refused at login.

## Running the tests

Each package has its own test suite ([Vitest](https://vitest.dev)). From a clone of this repo, with Node 22:

```bash
cd seller        # or: cd buyer
npm install
npm run build
npm test
```

The [CI workflow](.github/workflows/ci.yml) runs these steps for every package on each push and pull request, and prints a coverage summary. New features and bug fixes come with tests: see [Contributing](https://github.com/crossly-dev/.github/blob/main/CONTRIBUTING.md#tests).

## Releases

Every version is on the [releases page](https://github.com/crossly-dev/crossly-cli/releases) with what changed in it, and in each package's changelog ([seller](seller/CHANGELOG.md), [buyer](buyer/CHANGELOG.md)).

## Links

**[Crossly](https://crossly.net)** is the crosslisting platform for resellers: list an item once to eBay, Poshmark, Mercari, Depop, Grailed, Etsy and more, keep one inventory synced across every marketplace, and delist sold items everywhere automatically. The CLI scripts all of it from a shell, CI job or AI agent.

- [Create a free Crossly account](https://crossly.net/register)
- [CLI guide](https://crossly.net/docs/api-cli)
- [Single-binary installs (Homebrew, Scoop, winget)](https://github.com/crossly-dev/homebrew-tap)
- [GitHub Action](https://github.com/crossly-dev/crossly-action)
- [Crossly: list once, sell on eBay, Poshmark, Mercari, Depop, Etsy and more](https://crossly.net)
- [All Crossly developer tools](https://github.com/crossly-dev)

## Help

Questions or bugs: [support@crossly.net](mailto:support@crossly.net), [crossly.net/contact](https://crossly.net/contact), or open an issue here.

## License

[MIT](LICENSE)

_Synced from the Crossly monorepo at 286281e415. Open issues here; pull requests are welcome but are applied upstream._

---

<p align="center">
  <a href="https://crossly.net"><img src="https://raw.githubusercontent.com/crossly-dev/.github/main/badges/crossly.svg" alt="Crossly"></a>
</p>
<p align="center">
  <b>Crossly</b>: list once, sell everywhere.<br>
  <a href="https://crossly.net">Website</a> · <a href="https://crossly.net/docs">API docs</a> · <a href="https://github.com/crossly-dev/crossly-sdk">SDK</a> · <a href="https://github.com/crossly-dev/crossly-cli">CLI</a> · <a href="https://github.com/crossly-dev/crossly-mcp">MCP</a> · <a href="https://github.com/crossly-dev">All repos</a>
</p>
