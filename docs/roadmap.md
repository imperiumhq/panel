# Imperium roadmap

## Goals
- **Setup in under 5 minutes:** from a blank VPS to a running Minecraft server. Run one install command, and the rest happens in the browser. No artisan commands, no editing `.env`, no copying node config by hand.
- **The add-ons people pay for in Pterodactyl, built in and free:** Modrinth and Hangar installs, version switching, a properties editor, player management, subdomains and schedules.
- **Faster and lighter than Pterodactyl:** the console feels live, and pages load instantly.
- **Customisable without forking:** themes, light and dark, layout options, and the plugin and add-on hooks in the panel.
- **Works everywhere:** every page in light and dark mode, and down to 390px wide.
- **Easy to move from Pterodactyl or Pelican:** an import wizard brings users, servers and eggs over, and the old nodes keep running.
- **Open core:** the panel core is AGPL-3.0. Hosted-only extras live in a separate private module.

## Page inventory
Status: ✅ designed · 🔨 in progress · ⬜ to do

### Install and first run (our big difference from Pterodactyl)
- ⬜ **Install command page.** A one-line `curl … | sh` that installs the panel with sensible defaults. It sets up the database, cache and HTTPS itself.
- ⬜ **Setup wizard** (first visit after install). Steps:
  1. Welcome
  2. System check, with each item live (database, cache, mail, storage, time sync)
  3. Create the admin account
  4. Panel address and HTTPS (automatic Let's Encrypt)
  5. Email (SMTP or Resend, with a test send)
  6. Add your first node: copy one command, and the wizard waits live for it to connect
  7. Pick a first game template
  8. Done, with a link to your first server
- ⬜ **Import from Pterodactyl or Pelican.** Connect the old panel's database, preview what comes over (users, servers, eggs, nodes), map it, then import. Nodes switch over one at a time.
- ⬜ **Add node flow** (also reachable from Admin): one command with a short-lived token. The panel detects the CPU, RAM and disk, suggests a port range, and shows a live "connected" check.

### Sign in
- ⬜ Login: email or username and password, passkey, "Continue with" Discord, GitHub or Google (each turned on by the admin), and Turnstile when enabled.
- ⬜ Sign up, either open, invite-only or off, as the admin chooses.
- ⬜ Two-factor checkpoint: authenticator code, recovery code or passkey.
- ⬜ Forgot password and reset password.
- ⬜ Verify email.
- ⬜ Accept an invite, for a subuser joining a server.
- ⬜ Account suspended, and session expired.

### Home and account
- ⬜ **Home:**
  - The server list as a grid or list, with live status, a CPU/RAM sparkline and a quick power button.
  - Folders and tags, search, and the ⌘K command palette.
- ⬜ **Notifications:** a bell menu, plus a full page.
- ⬜ **Account pages:**
  - Profile
  - Security: password, two-factor, passkeys and active sessions
  - API keys and SSH keys
  - Connected accounts
  - Notifications
  - Appearance: theme and the Customize options
  - Activity

### Server pages
- ✅ Console, Files (with the editor), Backups, Schedules, Players, Plugins, Mods, Versions
- 🔨 Databases, Users, Network, Startup, Settings, Activity, Worlds
- ⬜ Game settings: a form for server.properties, the Paper and Spigot ymls, and gamerules
- ⬜ Usage: resource history and limits
- ⬜ Modpacks: one-click installs from Modrinth and CurseForge packs
- ⬜ Import: pull files from another host over SFTP or FTP
- ⬜ Split: carve one server's resources into several
- ⬜ States: installing, install failed, suspended, node offline, transferring, restoring a backup

### Other games and server types (later)
- ⬜ Rust: wipes and uMod plugins
- ⬜ Steam Workshop
- ⬜ Discord bot hosting: deploy from GitHub, env editor, logs
- ⬜ FiveM: resources

### Admin
- ⬜ **Overview:** health of the panel and every node, versions, updates waiting, recent problems.
- ⬜ **Settings:** general, branding, mail, sign-in providers and SSO, captcha, registration rules and limits.
- ⬜ **Users:** list, view and create. Roles and permissions.
- ⬜ **Servers:** list, a guided create flow, and a server view (details, resources, startup, databases, transfer, suspend, delete).
- ⬜ **Nodes:** list, add (as above), and a node view (stats, allocations, configuration, servers, maintenance).
- ⬜ **Locations.**
- ⬜ **Templates** (Pterodactyl calls these eggs): a catalog, then variables, install script and startup for each template. Import a Pterodactyl egg JSON directly.
- ⬜ **Template store:** browse community templates.
- ⬜ **Database hosts. Mounts. Backup storage** (S3 or B2 for the whole panel).
- ⬜ **Domains:** free subdomains through Cloudflare.
- ⬜ **API keys** (application keys), audit log and announcements.
- ⬜ **Updates:** one click updates the panel and each daemon, with history and rollback.
- ⬜ **Integrations:** keys for Modrinth, CurseForge and Steam.

### System
- ⬜ 404, 500, maintenance, "no access", and the loading skeletons and empty states for every list.

## Phases
1. **Design the whole frontend** in this mock (now). Every page above, in light and dark, with mock data.
2. **Choose the backend and API.** The panel API, with auth, users, servers and nodes, talks to the daemon (`imperiumd`, our fork of the ServerOS daemon).
   - Decision needed: our own Bun + Hono API, or build on the ServerOS panel (Laravel, AGPL).
3. **Wire the frontend to the API**, page by page. The mock data stays as the fallback for demos.
4. **Installer, setup wizard and import from Pterodactyl or Pelican.**
5. **Docs site, private beta on our own hosting, then a public release.**
6. **Hosted-only extras** in a separate private module: off-site backups, AI helper, longer history, priority support.

## Decisions still open
- Backend stack (see phase 2).
- Licence for the panel core. AGPL-3.0 is recommended.
- Domain: one domain for everything, imperiumpanel.com (the open-source project and hosting together, the way ServerOS does it). Hosting lives at cloud.imperiumpanel.com. Player server addresses go on a separate cheap domain later.
- Which games ship at launch. Minecraft first; Rust and Discord bots are likely next.
