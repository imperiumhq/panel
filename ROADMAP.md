# Imperium roadmap

Where Imperium is, and where it's going. Imperium is an open-source game server panel for every game: Minecraft, Rust, FiveM, Garry's Mod, ARK, Palworld, Valheim and more. It's in alpha and not ready for production yet.

This page covers the panel ([imperiumhq/panel](https://github.com/imperiumhq/panel)), the backend ([imperiumhq/api](https://github.com/imperiumhq/api)) and the node daemon ([imperiumhq/daemon](https://github.com/imperiumhq/daemon)). Plans change. If something here matters to you, say so on [Discord](https://discord.gg/T5n38kwYDq) or in an issue.

## Now

What we're working on today.

- **The panel UI.** Every page is designed, in light and dark, down to 390px wide: sign in, first-time setup, home, every server page, account, and the admin area. The panel is moving from its design-time sample data to the live API, page by page.
- **The API.** Bun, Hono and Postgres. Built and wired into the panel for sign in (passwords, two-factor, passkeys, Discord, GitHub and Google), account settings, the server list, the console, files, backups, schedules, usage, crash help, activity, notifications, new servers, custom admin roles and branding. [`src/lib/api/README.md`](src/lib/api/README.md) lists every wired page and what is still missing.
- **The daemon's game API.** `imperiumd games serve` runs game servers in Docker or Podman: power, console, stats, installs, files, backups, schedules, SFTP users, transfers and signed upload and download links. Paper, Rust, FiveM (with txAdmin) and Garry's Mod are tested end to end.
- **Pterodactyl eggs.** The daemon runs `PTDL_v1` and `PTDL_v2` eggs as they are, and the API imports them as templates. Templates you already have should keep working.

## Next

What comes once the above is solid.

- **Carry the game API over the daemon's outbound link.** Today the panel calls the game API over HTTP. Next, those requests travel over the link the daemon already dials out on, so nodes need no inbound port.
- **Finish the big flows end to end:** server transfers between nodes, schedules (time zones and more task types) and backups (long backups and restores that report back instead of waiting).
- **Wire the rest of the panel:** content installs (plugins, mods, modpacks, workshop), players and bans, server settings (startup, network, databases, people, SFTP) and the admin area.
- **The installer.** One command, `curl -fsSL https://rcon.sh | sh`, installs the panel. The rest happens in a setup wizard in the browser.
- **First alpha release.** Tagged builds of the panel, API and daemon that you can install and try on a spare machine.

## Later

- **Imperium Cloud.** Hosted panels for people who don't want to run their own.
- **Enterprise.** SAML and OIDC single sign-on, SCIM, audit log export and retention, and white-label. Part of this already exists in the API's `ee/` folder, under its own license.
- **Mercatus**, a marketplace for templates, themes and add-ons.
- **More game templates**, with game-aware features for each: wipes for Rust, workshop for Garry's Mod and ARK, mod support for Valheim and Palworld, and many more.
- **Import from Pterodactyl and Pelican.** Bring users, servers and templates over, with the old nodes running until you switch them.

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
