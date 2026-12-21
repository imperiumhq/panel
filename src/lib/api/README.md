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
- `health.ts`: asks the open server how it is every few seconds, notices when the node or the panel goes away and tells pages when it is back (`onBack`). `../condition.ts` turns that into the words, buttons and notice on the page.
- `files.ts`: folders and file contents, kept per server. `../docs.ts` holds open files and unsaved text by server and path. Never cache anything by path alone.
- `filetools.ts`: uploads, archives, downloads from a link, move, copy, permissions and the trash. Long jobs are followed to their end, also after a reload.
- `backups.ts`, `activity.ts`: adapters behind those pages.
- `account.ts`: every account section, passkeys through `@simplewebauthn/browser`, Customize tweaks synced to `PUT /me/appearance`.
- `notifications.ts`: the bell and the Notifications page.
- `create.ts`: template and node catalog for New server, `POST /servers`, waiting for the install.
- `crashes.ts`, `usage.ts`, `automation.ts`: Crash help, Usage and the Overview chart, schedules with cron to and from the editor.
- `content.ts`, `players.ts`, `settings.ts`, `prompts.ts`: Content, Players and Map, every Settings section, console prompts.
- `admin-live.ts`: live state for admin pages, asked again every 15 seconds, or every 4 while something installs or moves.
- `admin-audit.ts`: the audit log, filtered and paged by the API.
- `admin-servers.ts`: one server in admin, its ports, databases, mounts, startup and moves. `admin-moves.ts` moves many, two at a time.
- `admin-nodes.ts`: one node, its history, log, ports and waiting changes.
- `admin-infra.ts`: locations, database hosts, mounts and backup storage, saved row by row.
- `admin.ts`: the admin area. New calls go into `admin-<area>.ts`.
- `../admin/areas/`: the admin pages of each area, read by the sidebar, the routes and search.
- `setup.ts`: which first-run setup steps are done, for the wizard in `views/setup/`.
- `../qr.ts`: small QR encoder for the two-step setup code.

## Not available yet

These pages or parts are left out until the API has a route for them. Worlds and FiveM resources need no route of their own: they read the server's files.

| Page | Needs |
| --- | --- |
| Performance | TPS, tick times and lag sources |
| Rust wipes, Rust framework | wipe now and wipe schedules, install or switch Oxide and Carbon |
| FiveM recipes, server build | recipe install, FXServer artifacts |
| Import from SFTP or FTP | a node job that lists and copies from another host |
| Stop an install | a route for the node's `install/abort` |
| Delete one item from the trash | a route for the node's `files/trash/:id` |
| Bedrock (Geyser, packs, worlds) | a Bedrock route |
| Admin: template store, domains, integrations, API keys, announcements, webhooks, activity, backups | their `/admin/*` routes. Pages marked `soon` in `lib/admin/areas/` stay out of the sidebar until then |
| Backup schedule and offsite storage per server | backups run from Automation; per-server backup settings need a route |
| New server: port, subdomain, starter pack | fields on `POST /servers` |
| Folder rename, reorder, delete | `PUT /me/folders` (Home only reads them) |
