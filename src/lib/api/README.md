# Panel ↔ Imperium API

The panel has one mode: it talks to `imperium-api`. There is no mock data. Pages the API can't serve yet say "Not available yet" instead of showing made-up numbers.

```sh
cd imperium-api && scripts/dev.sh
cd panel && pnpm dev
```

In dev, Vite proxies `/api` (and its websockets) to `http://localhost:3080`. Point it elsewhere with `IMPERIUM_API_URL`. `VITE_API_BASE` sets an absolute API origin for builds served from a different host.

Session cookies are `Secure`, so use `http://localhost` (or HTTPS), not a LAN IP.

On a panel with no admin, the sign-in page asks for the setup code the API printed when it started (`views/auth/ClaimView.vue`). Signing up never makes an admin.

## Files

- `contract.ts`: copied from `imperium-api/contract/{permissions,types}.ts`. Run `node scripts/sync-contract.mjs` after the API contract changes. Don't edit it by hand.
- `client.ts`: `fetch` wrapper (cookies included), `ApiError` with `code` and `field`, 401 sends you to `#/login` unless you're already on an auth screen.
- `server.ts`: typed calls, one per route the panel uses.
- `session.ts`: `GET /me` on load, sign in, sign out, path-style email links (`/reset?token=`, `/verify-email?token=`, `/register?invite=`, `/login?error=`, `/servers/:id`) turned into hash routes.
- `sync.ts`: server list and server detail into `lib/app/data.ts`, limits into `lib/runtime.ts`, power, online players.
- `console.ts`: daemon websocket into the console log, stats and uptime in `lib/runtime.ts`.
- `files.ts`, `backups.ts`, `activity.ts`: adapters behind those pages.
- `account.ts`: every account section, passkeys through `@simplewebauthn/browser`, Customize tweaks synced to `PUT /me/appearance`.
- `notifications.ts`: the bell and the Notifications page.
- `create.ts`: template and node catalog for New server, `POST /servers`, waiting for the install.
- `crashes.ts`, `usage.ts`, `automation.ts`: Crash help, Usage and the Overview chart, schedules with cron to and from the editor.
- `content.ts`, `players.ts`, `settings.ts`, `prompts.ts`: Content, Players and Map, every Settings section, console prompts.
- `admin-live.ts`: live state for admin pages, asked again every 15 seconds, or every 4 while something installs or moves.
- `admin-audit.ts`: the audit log, filtered and paged by the API.
- `admin.ts`: the admin area. New calls go into `admin-<area>.ts`.
- `../admin/areas/`: the admin pages of each area, read by the sidebar, the routes and search.
- `setup.ts`: which first-run setup steps are done, for the wizard in `views/setup/`.
- `../qr.ts`: small QR encoder for the two-step setup code.

## Not available yet

These pages or parts show "Not available yet" or are left out until the API has a route for them.

| Page | Needs |
| --- | --- |
| Performance | TPS, tick times and lag sources |
| Worlds | list, reset, swap and upload worlds |
| Rust wipes, Rust framework | wipe now and wipe schedules, install or switch Oxide and Carbon |
| FiveM resources, recipes, server build | resource list and install, recipe install, FXServer artifacts |
| Bedrock (Geyser, packs, worlds) | a Bedrock route |
| Import from Pterodactyl | an import route |
| Admin: template store, domains, integrations, API keys, announcements, webhooks, activity, backups | their `/admin/*` routes. Pages marked `soon` in `lib/admin/areas/` stay out of the sidebar until then |
| Backup schedule and offsite storage per server | backups run from Automation; per-server backup settings need a route |
| New server: port, subdomain, starter pack | fields on `POST /servers` |
| Folder rename, reorder, delete | `PUT /me/folders` (Home only reads them) |
