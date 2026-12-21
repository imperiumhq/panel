# Imperium Panel 0.5.0-beta.1

The first installable beta of the Imperium web panel. It is a beta: expect rough edges.

## Install

```sh
curl -fsSL https://rcon.sh | sh
```

The installer runs `ghcr.io/imperiumhq/panel:0.5.0-beta.1` behind Caddy, next to the API. See https://imperiumpanel.com/docs/install.

## What is in it

- A container image for amd64 and arm64: the built panel served by Caddy on port 8080 as a non-root user, with a health check at `/healthz`. It only serves files; the installer's Caddy sends `/api` to the API.
- `imperium-panel-0.5.0-beta.1.tar.gz` with the built static files and a `SHA256SUMS` file, for serving the panel from your own web server. Send `/api` and `/api/*` to the API on the same domain, and every other path that is not a file to `index.html`.
- The version shows on Admin, License, and on the Powered by Imperium link.

## Known gaps

- The panel expects the API on the same origin under `/api`.
- Some pages still show sample data until they are wired to the API.
- Server consoles connect straight to the node over the node's own address, so a panel on HTTPS needs HTTPS on the node too for consoles to open.
