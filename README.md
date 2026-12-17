# Crossly CLI

[![npm @crossly/cli](https://img.shields.io/npm/v/@crossly/cli?label=%40crossly%2Fcli)](https://www.npmjs.com/package/@crossly/cli) [![npm @crossly/buyer-cli](https://img.shields.io/npm/v/@crossly/buyer-cli?label=%40crossly%2Fbuyer-cli)](https://www.npmjs.com/package/@crossly/buyer-cli) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE) [![Docs](https://img.shields.io/badge/docs-crossly.net-0a7cff.svg)](https://crossly.net/docs/api-cli)

Crossly from the terminal: one command for every endpoint, for people and for agents.

**[Crossly](https://crossly.net)** is the crosslisting platform for resellers: list an item once to eBay, Poshmark, Mercari, Depop, Grailed, Etsy and more, keep one inventory synced across every marketplace, and delist sold items everywhere automatically. The CLI scripts all of it from a shell, CI job or AI agent.

- [Create a free Crossly account](https://crossly.net/register)
- [CLI guide](https://crossly.net/docs/api-cli)
- [Single-binary installs (Homebrew, Scoop, winget)](https://github.com/crossly-dev/homebrew-tap)
- [GitHub Action](https://github.com/crossly-dev/crossly-action)

Crossly has two APIs with separate keys: the **seller** API runs a store, the **buyer** API is for shoppers. Each has its own package in this repo.

| Folder | Package | For |
|---|---|---|
| [`seller/`](./seller) | `@crossly/cli` | `crossly`: the seller API |
| [`buyer/`](./buyer) | `@crossly/buyer-cli` | `crossly-buyer`: the buyer API |

```bash
npm install @crossly/cli
npm install @crossly/buyer-cli
```

Each folder has its own README with setup and examples. Docs: https://crossly.net/docs/api-cli

## Links

- [Crossly](https://crossly.net): list once, sell on eBay, Poshmark, Mercari, Depop, Etsy and more
- [Create a free Crossly account](https://crossly.net/register)
- [Documentation](https://crossly.net/docs/api-cli)
- [All Crossly developer tools](https://github.com/crossly-dev)

## License

[MIT](LICENSE)

_Synced from the Crossly monorepo at fe02e132e1. Open issues here; pull requests are welcome but are applied upstream._
