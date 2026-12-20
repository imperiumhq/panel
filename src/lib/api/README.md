# Panel ↔ Imperium API

The panel talks to `imperium-api` only when `VITE_API` is set. Without it every page runs on the mock data, exactly as before.

```sh
VITE_API=1 pnpm dev
```

In dev, Vite proxies `/api` (and its websockets) to `http://localhost:3080`. Point it elsewhere with `IMPERIUM_API_URL`. `VITE_API_BASE` sets an absolute API origin for builds served from a different host.

Session cookies are `Secure`, so use `http://localhost` (or HTTPS), not a LAN IP.

## Files

- `contract.ts`: copied from `imperium-api/contract/{permissions,types}.ts`. Run `node scripts/sync-contract.mjs` after the API contract changes. Don't edit it by hand.
- `client.ts`: `live` flag, `fetch` wrapper (cookies included), `ApiError` with `code` and `field`, 401 sends you to `#/login` unless you're already on an auth screen.
- `server.ts`: typed calls, one per route the panel uses.
- `session.ts`: `GET /me` on load, sign in, sign out, path-style email links (`/reset?token=`, `/verify-email?token=`, `/register?invite=`, `/login?error=`, `/servers/:id`) turned into hash routes.
- `sync.ts`: server list and server detail into `lib/app/data.ts`, power, hooks into `lib/mock.ts`.
- `console.ts`: daemon websocket into the console log list.
- `files.ts`, `backups.ts`, `activity.ts`: adapters behind those pages.
- `account.ts`: every account section, passkeys through `@simplewebauthn/browser`, Customize tweaks synced to `PUT /me/appearance`.
- `notifications.ts`: the bell and the Notifications page.
- `create.ts`: template and node catalog for New server, `POST /servers`, waiting for the install.
- `crashes.ts`, `usage.ts`, `automation.ts`: Crash help, Usage and the Overview chart, schedules with cron to and from the editor.
- `../qr.ts`: small QR encoder for the two-step setup code.

## Wired

| Page | Routes |
| --- | --- |
| Sign in | `GET /auth/methods` for which buttons to show, `POST /auth/login` (with `remember`), passkeys via `POST /auth/passkey/options` then `POST /auth/passkey`, Discord/GitHub/Google via `GET /auth/oauth/:provider`, Enterprise single sign-on via `GET /auth/sso/:provider` |
| Brand (every page) | `GET /branding` at boot for name, logo, accent and whether the Powered by Imperium label is hidden |
| Two-step check | `POST /auth/two-factor` (code or recovery code) |
| Sign up | `POST /auth/register` (with `invite` when the link has one) |
| Forgot / reset | `POST /auth/forgot`, `POST /auth/reset` |
| Verify email | `POST /auth/verify-email`, `GET /me` for "I clicked it", `POST /auth/resend-verification` for "Send again" |
| Invite | `POST /invites/accept` when signed in, otherwise sign up with the invite |
| Session | `GET /me` (with `adminRole` for staff), `POST /auth/logout` |
| Admin: Roles | `GET/POST /admin/roles`, `PUT/DELETE /admin/roles/:role`, `PUT /admin/users/:user/role` from the user page |
| Admin: License | `GET/PUT/DELETE /admin/license` |
| Admin: Settings, Sign-in | `GET/PUT /admin/sso`, `GET /admin/scim`, `POST/DELETE /admin/scim/token` (402 shows the Enterprise note) |
| Admin: Settings, General | `GET/PUT /admin/branding` for accent and the Powered by label |
| Admin: Audit log | `GET /admin/audit/export?format=csv\|jsonl`, `GET/PUT /admin/audit/retention` |
| Home | `GET /servers?live=1` (limits and owner name come on the card), `GET /me/folders` for folder order, `PUT /servers/:id/place` for folder, tags and pins, power menu `POST /servers/:id/power` |
| Notifications (bell and page) | `GET /me/notifications`, `POST /me/notifications/read` with `ids` or empty for all, polled every minute while the tab is open |
| New server | admins: `GET /admin/templates`, `GET /admin/nodes`, then `POST /servers`, `GET /servers/:id` until installed, `PUT /files/contents` for `eula.txt`, `POST /schedules` for the nightly backup, `POST /power` to start |
| Overview | `GET /servers/:id/crashes` into Crash help, `POST /crashes/:crash/share`, `GET /usage?range=7d` and `24h` for uptime and peak players, `GET /schedules` for the next task, `GET /backups`, `GET /activity`, `POST /backups` from quick actions |
| Performance chart on Overview | `GET /servers/:id/usage?range=24h` (1 hour is the last 12 samples), live from the websocket `stats` |
| Usage | `GET /servers/:id/usage?range=24h\|7d\|30d` |
| Automation | `GET/POST /schedules`, `PUT/DELETE /schedules/:schedule`, `POST /schedules/:schedule/run`, edits are saved 700 ms after the last change |
| Account: profile | `PATCH /me`, `POST /me/email`, `POST /auth/resend-verification` |
| Account: security | `POST /me/password`, `POST /me/two-factor` then `/confirm` (real QR from `otpUrl`, recovery codes shown once), `DELETE /me/two-factor`, `GET/POST/DELETE /me/passkeys`, `GET/DELETE /me/sessions` |
| Account: API keys, SSH keys | `GET/POST/DELETE /me/api-keys` (token shown once), `GET/POST/DELETE /me/ssh-keys` |
| Account: connections | `GET /me/connections`, linking through `GET /auth/oauth/:provider`, `DELETE /me/connections/:provider` |
| Account: notifications, appearance, activity | `GET/PUT /me/notification-prefs`, `PUT /me/appearance` (Customize changes are synced), `GET /me/activity` |
| Server header | `GET /servers/:id?live=1`, power buttons `POST /servers/:id/power` |
| Console and console bar | `GET /servers/:id/ws-token` then the daemon websocket (`console output`, `install output`, `status`, `stats`, `daemon error`, `daemon message`); commands over the socket, or `POST /servers/:id/command` when it's closed |
| Files | `GET /files`, `GET/PUT /files/contents`, `POST /files/folder`, `PUT /files/rename`, `POST /files/delete`, `POST /files/upload-url`, `GET /files/download-url` |
| Backups | `GET/POST /backups`, `PATCH /backups/:backup` (lock), `POST /backups/:backup/restore`, `DELETE /backups/:backup`, `GET /backups/:backup/download-url` |
| Activity | `GET /servers/:id/activity` (first page) |

## Not wired yet

| Page | Needs |
| --- | --- |
| Console prompts | `GET /servers/:id/prompts`, `POST /servers/:id/prompts/:prompt/dismiss` |
| Content (plugins, mods, modpacks, worlds, workshop) | `GET/POST /servers/:id/content`, `PATCH/DELETE /content/:item`, `POST /content/updates`, `POST /content/modpack`, `PUT /content/workshop/order`, `POST /content/workshop/apply` |
| Versions | `GET/POST /servers/:id/versions` |
| Players, bans, broadcasts, map | `GET /players`, `GET /players/:player`, `POST /players/:player/actions`, notes and watch, `GET/POST/DELETE /bans`, `GET /moderation`, `GET/PUT /broadcasts`, `POST /say`, `GET /map`, `PUT /map/places` |
| Settings: General, Danger zone | `PATCH /settings`, `POST /reinstall`, `DELETE /servers/:id` |
| Settings: Startup | `GET /startup`, `PUT /startup/variables`, `PUT /startup/image` |
| Settings: Network | `GET /network`, ports and domains routes |
| Settings: Databases | `GET/POST /databases`, rotate, delete |
| Settings: People | `GET/POST /people`, `PUT/DELETE /people/:member` |
| Settings: SFTP | `GET /sftp` |
| Settings: Secrets, Game, Split, Import, GitHub | their `/secrets`, `/game-state`, `/game`, `/split`, `/imports`, `/github` routes |
| Files extras | copy, chmod, compress, decompress, pull, search, sizes, trash |
| New server for non-admins | a template and node list they may use (only `/admin/templates` and `/admin/nodes` exist), port and subdomain choice on `POST /servers`, starter packs |
| Folder rename, reorder, delete | `PUT /me/folders` (Home only reads them) |
| Admin | every `/admin/*` route |
| First-time setup | none yet on the API side |

Mock-only numbers still show on wired pages where the API has nothing to give yet: the Overview charts, sidebar counts, backup schedule and storage card, and the home player trail.
