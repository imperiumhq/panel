import { FrameFonts, frameFonts } from './fonts'
import { readBoot, srcdoc } from './srcdoc'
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

type Wait = { resolve: () => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }

const plain = <T>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T))

export class Bridge implements Channel {
  readonly frame: HTMLIFrameElement
  private port: MessagePort | null = null
  private own: MessagePort | null = null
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
    this.frame.srcdoc = srcdoc({ code, nonce: rand(), hello: this.hello, origin: location.origin, assetBase: this.o.assetBase, imageBase: this.o.imageBase, tokens: this.o.tokens(), fonts: this.fonts ? frameFonts : undefined })
    this.readyTimer = setTimeout(() => this.fail('It did not start in time.'), limits.readyTimeout)
  }

  stop() {
    this.dead = true
    clearTimeout(this.readyTimer)
    window.removeEventListener('message', this.onWindow)
    this.fonts?.stop()
    this.port?.close()
    this.port = null
    this.own?.close()
    this.own = null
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
    if (this.dead) return
    const state = readBoot(e.data, this.hello)
    if (state === 'gone') return this.fail('It tried to leave its page.')
    if (this.port || this.greeted || !this.frame.contentWindow || e.source !== this.frame.contentWindow) return
    if (state === 'boot') {
      this.own ??= e.ports[0] ?? null
      return
    }
    const own = this.own
    if (!own) return
    const m = readFrameMessage(e.data)
    if (!m || m.t !== 'hello' || m.nonce !== this.hello) return
    this.greeted = true
    const tokens = this.o.tokens()
    await this.fonts?.use(tokens)
    if (this.dead) return
    const ch = new MessageChannel()
    this.port = ch.port1
    this.port.onmessage = this.onPort
    const init: HostMessage = { imp: PROTOCOL, t: 'init', plugin: this.o.plugin, mode: this.o.mode, target: this.o.target, context: this.o.context, tokens: this.o.tokens() }
    own.postMessage(plain(init), [ch.port2])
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
