# Imperium roadmap

Where Imperium is, and where it's going. Imperium is an open-source game server panel for every game: Minecraft, Rust, FiveM, Garry's Mod, ARK, Palworld, Valheim and more. It's in beta: it works, and it still has rough edges.

This page covers the panel ([imperiumhq/panel](https://github.com/imperiumhq/panel)), the backend ([imperiumhq/api](https://github.com/imperiumhq/api)) and the node daemon ([imperiumhq/daemon](https://github.com/imperiumhq/daemon)). Plans change. If something here matters to you, say so on [Discord](https://discord.gg/T5n38kwYDq) or in an issue.

## In the beta

What you can use today.

- **The installer.** One command, `curl -fsSL https://rcon.sh | sudo sh`, installs the panel, the API and the daemon, or only the parts you want.
- **Servers for many games.** Console, files, backups, schedules, players, databases, startup, usage and activity. Pterodactyl eggs in the `PTDL_v1` and `PTDL_v2` formats work as templates.
- **Import from Pterodactyl.** Bring people, servers, schedules, databases and backups over, then switch one machine at a time. There is a way back.
- **Plugins and themes** for the panel, in a sandbox by default.
- **Updates from the panel.** The panel and its nodes can update themselves from a signed release list, and go back when a new version does not start.

## Next

- **Fix what the beta turns up.** Reports on Discord and in issues come first.
- **Carry the game API over the daemon's outbound link**, so nodes need no inbound port.
- **More testing of the import:** Pelican, older Pterodactyl versions, and panels with many machines.
- **More tested games**, with features that fit each one.

## Later

- **Imperium Cloud.** Hosted panels for people who don't want to run their own.
- **Enterprise.** SAML and OIDC single sign-on, SCIM, audit log export and retention, and white-label. Part of this already exists in the API's `ee/` folder, under its own license.
- **Mercatus**, a marketplace for templates, themes and add-ons.

## Good first issues

Small, well-contained jobs for a first pull request. Ask on Discord or in the issue before you start, so two people don't build the same thing.

- **Templates for more games.** Take a Pterodactyl egg for a game we don't ship yet, test it with `imperiumd games egg`, and send it in with what you checked.
- **Small polish on a page.** Spacing, wrapping or alignment problems, especially at 390px wide or in dark mode. Screenshots before and after.
- **Copy fixes.** Unclear wording, Title Case labels, em dashes, or text that assumes Minecraft when it shouldn't.
- **Empty and error states.** Lists that show nothing helpful when they're empty or when a request fails.
- **Reduced-motion paths.** Animations that don't respect `prefers-reduced-motion` yet.
- **API tests.** Routes in `contract/routes.ts` with thin test coverage in the API's `tests/` folder.
- **Daemon parser fixtures.** Real-world output the daemon's parsers don't handle, added as fixtures in `tests/fixtures`.
- **Docs.** Gaps and mistakes in [imperiumhq/docs](https://github.com/imperiumhq/docs).

Issues with the `good first issue` label are the best place to look once they're up.
