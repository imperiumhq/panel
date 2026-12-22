import type { Tokens } from './sdk/protocol'

const escAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const escScript = (s: string) => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')
const safeCss = (s: string) => s.replace(/[<>{};\\]/g, '')

function tokenCss(t: Tokens) {
  const out = Object.entries(t.colors).map(([k, v]) => `--imp-${k}:${safeCss(v)}`)
  out.push(`--imp-r-ctl:${t.radius.control}px`, `--imp-r-card:${t.radius.card}px`, `--imp-r-inner:${t.radius.inner}px`, `--imp-r-sm:${t.radius.small}px`)
  out.push(`--imp-font:${safeCss(t.font.sans)}`, `--imp-mono:${safeCss(t.font.mono)}`)
  return out.join(';')
}

export const channelBoot = `(()=>{const b=window.__imp,p=parent,c=new MessageChannel;
c.port1.onmessage=e=>dispatchEvent(new MessageEvent('message',{data:e.data,ports:[...e.ports],source:p,origin:b.origin}));
p.postMessage({impBoot:1,nonce:b.nonce},b.origin,[c.port2]);
addEventListener('pagehide',e=>{if(!e.persisted)p.postMessage({impGone:1,nonce:b.nonce},b.origin)})})();`

export function readBoot(data: unknown, nonce: string): 'boot' | 'gone' | null {
  const m = data as { impBoot?: unknown; impGone?: unknown; nonce?: unknown } | null
  if (!m || typeof m !== 'object' || m.nonce !== nonce) return null
  return m.impBoot === 1 ? 'boot' : m.impGone === 1 ? 'gone' : null
}

export function srcdoc(o: { code: string; nonce: string; hello: string; origin: string; assetBase: string; imageBase: string; tokens: Tokens; fonts?: string }) {
  const csp = [
    "default-src 'none'",
    `script-src 'nonce-${o.nonce}'`,
    "style-src 'unsafe-inline'",
    `img-src data: blob: ${o.assetBase} ${o.imageBase}`,
    `font-src data: ${o.assetBase}`,
    `media-src data: blob: ${o.assetBase}`,
    "connect-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
    "frame-src 'none'",
    "worker-src 'none'",
    "object-src 'none'",
    "webrtc 'block'",
  ].join('; ')
  const boot = JSON.stringify({ nonce: o.hello, origin: o.origin }).replace(/</g, '\\u003c')
  return `<!doctype html><html data-mode="${o.tokens.mode}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${escAttr(csp)}"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width"><style>:root{${tokenCss(o.tokens)};color-scheme:${o.tokens.mode}}html,body{margin:0;background:transparent;overscroll-behavior:none}body{font:400 13.5px/1.5 var(--imp-font);color:var(--imp-ink);-webkit-font-smoothing:antialiased}#root{display:flow-root}</style><script nonce="${o.nonce}">window.__imp=${boot};${channelBoot}${o.fonts ?? ''}</script></head><body><div id="root"></div><script type="module" nonce="${o.nonce}">${escScript(o.code)}</script></body></html>`
}
