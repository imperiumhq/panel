import { FrameFonts, frameFonts } from './fonts'
import { limits, PROTOCOL, readFrameMessage, type FrameMode, type HostMessage, type Init, type Method, type RenderContext, type Tokens, type WireError } from './sdk/protocol'

export type Channel = { emit(name: string, data: unknown): void; tokens(t: Tokens): void | Promise<void> }

export type Dispatch = (method: Method, params: unknown, from: Bridge) => Promise<unknown>

export type FrameOptions = {
  plugin: Init['plugin']
  code: () => Promise<string>
  assetBase: string
  imageBase: string
  mode: FrameMode
  target: string | null
  context: RenderContext | null
  tokens: () => Tokens
  dispatch: Dispatch
  onReady?: () => void
  onFail?: (message: string) => void
  onSize?: (height: number) => void
  onVisible?: (visible: boolean) => void
}

const rand = () => {
  const b = new Uint8Array(18)
  crypto.getRandomValues(b)
  return btoa(String.fromCharCode(...b)).replace(/[+/=]/g, '')
}

const escAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const escScript = (s: string) => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')
const safeCss = (s: string) => s.replace(/[<>{};\\]/g, '')

function tokenCss(t: Tokens) {
  const out = Object.entries(t.colors).map(([k, v]) => `--imp-${k}:${safeCss(v)}`)
  out.push(`--imp-r-ctl:${t.radius.control}px`, `--imp-r-card:${t.radius.card}px`, `--imp-r-inner:${t.radius.inner}px`, `--imp-r-sm:${t.radius.small}px`)
  out.push(`--imp-font:${safeCss(t.font.sans)}`, `--imp-mono:${safeCss(t.font.mono)}`)
  return out.join(';')
}

export function srcdoc(o: { code: string; nonce: string; hello: string; origin: string; assetBase: string; imageBase: string; tokens: Tokens; fonts?: boolean }) {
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
  ].join('; ')
  const boot = JSON.stringify({ nonce: o.hello, origin: o.origin }).replace(/</g, '\\u003c')
  return `<!doctype html><html data-mode="${o.tokens.mode}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${escAttr(csp)}"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width"><style>:root{${tokenCss(o.tokens)};color-scheme:${o.tokens.mode}}html,body{margin:0;background:transparent;overscroll-behavior:none}body{font:400 13.5px/1.5 var(--imp-font);color:var(--imp-ink);-webkit-font-smoothing:antialiased}#root{display:flow-root}</style><script nonce="${o.nonce}">window.__imp=${boot};${o.fonts ? frameFonts : ''}</script></head><body><div id="root"></div><script type="module" nonce="${o.nonce}">${escScript(o.code)}</script></body></html>`
}

type Wait = { resolve: () => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }

const plain = <T>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T))

export class Bridge implements Channel {
  readonly frame: HTMLIFrameElement
  private port: MessagePort | null = null
  private hello = rand()
  private seq = 0
  private inflight = 0
  private waits = new Map<string, Wait>()
  private readyTimer: ReturnType<typeof setTimeout> | undefined
  private dead = false
  private fonts: FrameFonts | null = null
  private tokenSeq = 0
  private greeted = false
  ready = false

  constructor(
    frame: HTMLIFrameElement,
    readonly o: FrameOptions,
  ) {
    this.frame = frame
    frame.setAttribute('sandbox', 'allow-scripts allow-forms')
    frame.setAttribute('referrerpolicy', 'no-referrer')
    frame.setAttribute('allow', '')
    frame.setAttribute('loading', 'eager')
    window.addEventListener('message', this.onWindow)
    if (o.mode !== 'background') this.fonts = new FrameFonts(frame, this.hello)
  }

  get mode() {
    return this.o.mode
  }

  async start() {
    let code: string
    try {
      code = await this.o.code()
    } catch (e) {
      return this.fail(e instanceof Error ? e.message : 'Could not load the plugin code.')
    }
    if (this.dead) return
    this.frame.srcdoc = srcdoc({ code, nonce: rand(), hello: this.hello, origin: location.origin, assetBase: this.o.assetBase, imageBase: this.o.imageBase, tokens: this.o.tokens(), fonts: !!this.fonts })
    this.readyTimer = setTimeout(() => this.fail('It did not start in time.'), limits.readyTimeout)
  }

  stop() {
    this.dead = true
    clearTimeout(this.readyTimer)
    window.removeEventListener('message', this.onWindow)
    this.fonts?.stop()
    this.port?.close()
    this.port = null
    for (const w of this.waits.values()) {
      clearTimeout(w.timer)
      w.reject(new Error('The plugin was closed.'))
    }
    this.waits.clear()
  }

  private fail(message: string) {
    if (this.dead) return
    this.stop()
    this.o.onFail?.(message)
  }

  private send(m: HostMessage) {
    try {
      this.port?.postMessage(plain(m))
    } catch {
      this.fail('The panel could not send data to the plugin.')
    }
  }

  emit(name: string, data: unknown) {
    this.send({ imp: PROTOCOL, t: 'event', name: name as never, data })
  }

  async tokens(t: Tokens) {
    const seq = ++this.tokenSeq
    await this.fonts?.use(t)
    if (seq === this.tokenSeq) this.send({ imp: PROTOCOL, t: 'tokens', tokens: t })
  }

  invoke(fn: string, arg: unknown) {
    if (!this.port) return Promise.reject(new Error('The plugin is not running.'))
    const id = `h${++this.seq}`
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waits.delete(id)
        reject(new Error('The plugin did not answer in time.'))
      }, limits.invokeTimeout)
      this.waits.set(id, { resolve, reject, timer })
      this.send({ imp: PROTOCOL, t: 'invoke', id, fn, arg })
    })
  }

  private onWindow = async (e: MessageEvent) => {
    if (this.port || this.greeted || this.dead || !this.frame.contentWindow || e.source !== this.frame.contentWindow) return
    const m = readFrameMessage(e.data)
    if (!m || m.t !== 'hello' || m.nonce !== this.hello) return
    this.greeted = true
    const tokens = this.o.tokens()
    await this.fonts?.use(tokens)
    if (this.dead || !this.frame.contentWindow) return
    const ch = new MessageChannel()
    this.port = ch.port1
    this.port.onmessage = this.onPort
    const init: HostMessage = { imp: PROTOCOL, t: 'init', plugin: this.o.plugin, mode: this.o.mode, target: this.o.target, context: this.o.context, tokens: this.o.tokens() }
    this.frame.contentWindow.postMessage(plain(init), '*', [ch.port2])
  }

  private onPort = (e: MessageEvent) => {
    const m = readFrameMessage(e.data)
    if (!m || this.dead) return
    if (m.t === 'ready') {
      clearTimeout(this.readyTimer)
      if (!this.ready) {
        this.ready = true
        this.o.onReady?.()
      }
    } else if (m.t === 'size') this.o.onSize?.(m.height)
    else if (m.t === 'visible') this.o.onVisible?.(m.visible)
    else if (m.t === 'fail') this.fail(m.message || 'It stopped with an error.')
    else if (m.t === 'done') {
      const w = this.waits.get(m.id)
      if (!w) return
      this.waits.delete(m.id)
      clearTimeout(w.timer)
      if (m.ok) w.resolve()
      else w.reject(new Error(m.error?.message ?? 'The plugin action failed.'))
    } else if (m.t === 'call') void this.call(m.id, m.method, m.params)
  }

  private async call(id: string, method: Method, params: unknown) {
    if (this.inflight >= limits.pending) return this.send({ imp: PROTOCOL, t: 'result', id, ok: false, error: { code: 'busy', message: 'Too many calls at once.' } })
    this.inflight++
    try {
      const value = await this.o.dispatch(method, params, this)
      this.send({ imp: PROTOCOL, t: 'result', id, ok: true, value: value ?? null })
    } catch (e) {
      this.send({ imp: PROTOCOL, t: 'result', id, ok: false, error: wire(e) })
    } finally {
      this.inflight--
    }
  }
}

export function wire(e: unknown): WireError {
  const x = e as { code?: unknown; message?: unknown }
  return { code: typeof x?.code === 'string' ? x.code : 'error', message: typeof x?.message === 'string' ? x.message.slice(0, limits.message) : 'The call failed.' }
}
