# Contributing to the Imperium panel

Thanks for wanting to help. This is the web panel for Imperium, the open-source game server panel. It's built with Vue 3, Vite, Tailwind 4 and TypeScript, and it talks to [imperiumhq/api](https://github.com/imperiumhq/api).

Imperium is in alpha. Things move fast, so ask on [Discord](https://discord.gg/T5n38kwYDq) before you start anything big.

## Before you write code

- **Small fixes** (typos, a broken layout, an obvious bug): just open a pull request.
- **Anything bigger** (a new page, a new setting, a change to how something works): open an [issue](https://github.com/imperiumhq/panel/issues/new/choose) first and wait for a maintainer to agree on the approach.
- **Security problems:** never in public. See [SECURITY.md](https://github.com/imperiumhq/.github/blob/main/SECURITY.md).
- Not sure where to start? Look at the [good first issues](ROADMAP.md#good-first-issues) in the roadmap.

## Local setup

You need Node 22 or newer, pnpm, and a running copy of the API. The panel has no demo mode: every page talks to the API.

### 1. Start the API

Clone the API next to the panel, in a folder called `imperium-api`:

```sh
git clone https://github.com/imperiumhq/api imperium-api
cd imperium-api
bun install
scripts/dev.sh
```

`scripts/dev.sh` starts Postgres in podman, runs the migrations, seeds an admin and serves the API on port 3080. The admin's password comes from `SEED_ADMIN_PASSWORD`, or a random one is printed once. See the API's [CONTRIBUTING.md](https://github.com/imperiumhq/api/blob/main/CONTRIBUTING.md) for what you need installed.

### 2. Start the panel

```sh
git clone https://github.com/imperiumhq/panel
cd panel
pnpm install
pnpm dev
```

Vite serves the panel on port 5190 and proxies `/api` (and its websockets) to `http://localhost:3080`. To use an API somewhere else, set `IMPERIUM_API_URL`:

```sh
IMPERIUM_API_URL=http://localhost:4000 pnpm dev
```

Open the panel at `http://localhost:5190`, not a LAN IP. Session cookies are `Secure`, and browsers only allow that on `localhost` or HTTPS.

The API builds mail links and checks passkeys against `PANEL_URL`. `scripts/dev.sh` sets it to `http://localhost:5191`, so if Vite is on another port, start the API with `PANEL_URL=http://localhost:5190 scripts/dev.sh`.

Without mail set up, the API prints verify, reset and invite links to its console, so you can click them.

### Checks

```sh
pnpm build
```

This type-checks with `vue-tsc` and builds. It has to pass before you open a pull request. `pnpm typecheck` runs only the first half, which is the quick way to find a wrong type or an import of a file that is not there.

## The API contract

`src/lib/api/contract.ts` is a copy of the API's `contract/permissions.ts` and `contract/types.ts`. Don't edit it by hand. After the API contract changes, run:

```sh
node scripts/sync-contract.mjs
```

It reads from `../imperium-api` by default. If your API checkout lives somewhere else, point at it:

```sh
IMPERIUM_API=/path/to/api node scripts/sync-contract.mjs
```

A change that needs a new route goes to the API first. `src/lib/api/README.md` lists which pages are wired to which routes, and what is still missing.

## Project layout

| Path | What's in it |
| --- | --- |
| `src/views` | Whole screens: sign in, setup, home, account, admin, new server, import |
| `src/pages` | The pages inside a server: Overview, Files, Players, Settings and the game-specific ones |
| `src/shell` | The app frame: shells, sidebars, skeletons and the base controls in `shell/ui` |
| `src/components` | Shared pieces, with the shared controls in `components/ui` |
| `src/lib/api` | The API client, the contract copy, and one adapter per area |
| `src/lib` | State, game helpers, the glide, the action guard and everything else that isn't a component |
| `src/style.css` | Theme tokens and base styles |
| `scripts` | `sync-contract.mjs`, plus generators for icons, game logos and loader icons |
| `docs` | [DESIGN.md](docs/DESIGN.md) (the design guide), [identity.md](docs/identity.md) (how we differ from Pterodactyl) |
| `public/games` | Game logos |

## Code style

- **No code comments.** None, anywhere. Name things so they don't need one.
- Vue 3 `<script setup>` with TypeScript.
- Tailwind 4 classes for layout, theme tokens for colour. Never hard-code colours.
- Theme is `data-theme` on `<html>`. In scoped CSS write `:root[data-theme='dark'] .x`, never `:global(...)` on html.
- Use the custom controls for every dropdown, modal, confirm, checkbox and time picker. Never a native `<select>`.
- Every action that changes state goes through `src/lib/guard.ts`.
- Copy is short and plain. Sentence case, no em dashes. Use our words: Ports, People, Templates, Games and Node (not allocations, subusers, eggs, nests and Wings).
- Imperium runs every game. Don't write copy, defaults or examples that assume Minecraft.

UI changes follow the [design guide](docs/DESIGN.md). Read section 2 ("Never ship") before you open a pull request.

## Pull requests

- One change per pull request, focused and small, ideally under 500 changed lines.
- Fill in the template: what changed, why, and how you tested it.
- UI changes need screenshots in light and dark mode, and a check at 390px wide.
- `pnpm test` and `pnpm build` pass. Tests live in `test/` and cover plain logic, so put rules in a small file without Vue components where you can.
- Only maintainers merge. We squash-merge.

## License and sign-off

The panel is licensed under the [GNU Affero General Public License v3.0](LICENSE). Contributions are made under the same license, and you keep the copyright in your work. There is no CLA.

We use the [Developer Certificate of Origin](https://developercertificate.org/). Sign off every commit to say you wrote it, or have the right to submit it under the AGPL:

```sh
git commit -s
```

That adds a `Signed-off-by: Your Name <you@example.com>` line. Forgot? `git commit --amend -s` fixes the last commit, and `git rebase --signoff main` fixes a whole branch.

## Code of Conduct

Everyone taking part follows our [Code of Conduct](https://github.com/imperiumhq/.github/blob/main/CODE_OF_CONDUCT.md). Be kind, assume good faith, and keep discussion about the work.
