# Imperium Panel 0.5.0-beta.2

**This is a security update for 0.5.0-beta.1. Update the panel and every node now.**

The most serious problem is in the daemon: on a node with v0.5.0-beta.1, somebody who could upload files to one server could take over the whole machine. v0.5.0-beta.1.1 of the daemon is not a safe version to stay on either, so every node needs beta.2. See the notes of the daemon.

A sandboxed plugin could also reach parts of the panel outside its own routes, as the person who had it open. That is fixed, and trusting a plugin now asks for your password, a passkey or a two-factor code. If you used a plugin you do not fully trust on beta.1, check your list of admins and your API keys.

In the panel of beta.1, a file that was open in the editor could be saved over the same file of another server after switching servers. If a config file looks like it belongs to another server, restore it from a backup.

## Upgrade

Run the installer again on the panel's machine, then on every node:

```sh
curl -fsSL https://rcon.sh | sudo sh
```

Reload the panel in your browser afterwards.

## New

- The page says what a server is doing and why it can't start: installing, moving, restoring, suspended, disk full or Docker down.
- Files: a trash with restore, move, copy, unpack, permissions, search, and uploads that go on after a break.
- Import a folder from an old host, with progress and a stop button.
- An Admin area for templates, a template store, limits, roles, keys, webhooks, announcements and encrypted nodes.
- Import a whole Pterodactyl panel and hand its machines over, one server at a time.
- Before something is deleted, the page lists what is lost.
- Config files that are not UTF-8 are no longer changed by the settings pages, so special characters stay as they are.
- A plugin's page can't open other sites, and a plugin update shows which sites are new.

## Serving it yourself

`imperium-panel-0.5.0-beta.2.tar.gz` holds the built files, with a `SHA256SUMS` file next to it. Send `/api` and `/api/*` to the API on the same domain, and every other path that is not a file to `index.html`. Send the headers from `deploy/Caddyfile` too.

## Known gaps

- Web domains for game servers need the port. There is no proxy for them yet.
- A node from before beta.2 gets no uploads in parts, folder copies, imports from hosts or live progress. The panel says so where it matters.
