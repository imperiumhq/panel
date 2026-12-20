# Imperium panel

The web panel for [Imperium](https://imperiumpanel.com), the free, open-source game server panel for every game: Minecraft, Rust, FiveM, Garry's Mod, ARK, Palworld, Valheim and more.

> **Status: alpha.** Imperium is under active development and not ready for production. Expect breaking changes, and don't run it on servers you care about yet.

Built with Vue 3, Vite, Tailwind 4 and TypeScript. It talks to the backend in [imperiumhq/api](https://github.com/imperiumhq/api), which talks to `imperiumd`, the daemon on each node, in [imperiumhq/daemon](https://github.com/imperiumhq/daemon).

## Quick start

The panel needs the API running. Clone both side by side:

```sh
git clone https://github.com/imperiumhq/api imperium-api
cd imperium-api && bun install && scripts/dev.sh
```

That starts Postgres in podman, seeds an admin and serves the API on port 3080. Then, in another terminal:

```sh
git clone https://github.com/imperiumhq/panel
cd panel && pnpm install && pnpm dev
```

Open `http://localhost:5190`. Vite proxies `/api` to `http://localhost:3080`; set `IMPERIUM_API_URL` to use another address. [CONTRIBUTING.md](CONTRIBUTING.md) has the details.

## Links

- [Docs](https://imperiumpanel.com/docs)
- [Discord](https://discord.gg/T5n38kwYDq)
- [Contributing](CONTRIBUTING.md)
- [Roadmap](ROADMAP.md)
- [Design guide](docs/DESIGN.md)
- [Security policy](https://github.com/imperiumhq/.github/blob/main/SECURITY.md)

## License

[GNU Affero General Public License v3.0](LICENSE). You can run it, read it, change it and share it. If you run a changed version for other people over a network, you have to offer them the source of your changes under the AGPL too.
