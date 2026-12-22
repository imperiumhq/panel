import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { channelBoot, readBoot, srcdoc } from '../src/lib/plugins/srcdoc.ts'

const tokens = { mode: 'dark', colors: { ink: '#fff' }, radius: { control: 8, card: 16, inner: 12, small: 6 }, font: { sans: 'Geist', mono: 'Geist Mono' } } as never
const page = (code = '') => srcdoc({ code, nonce: 'n1', hello: 'h1', origin: 'https://panel.example', assetBase: 'https://panel.example/a/', imageBase: 'https://panel.example/i', tokens })

test('the page of the panel only frames itself and the captcha, in the header and in the document', () => {
  const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')
  const rule = "frame-src 'self' https://challenges.cloudflare.com; object-src 'none'; base-uri 'self'"
  assert.ok(read('index.html').includes(`http-equiv="Content-Security-Policy" content="${rule}"`))
  assert.ok(read('deploy/Caddyfile').includes(`Content-Security-Policy "${rule}; frame-ancestors 'none'"`))
})

test('a plugin page can not connect, frame, submit or start a call', () => {
  const html = page()
  for (const rule of ["connect-src 'none'", "frame-src 'none'", "form-action 'none'", "worker-src 'none'", "webrtc 'block'"]) assert.ok(html.includes(rule), rule)
})

test('the channel is set up before the code of the plugin', () => {
  const html = page('steal()')
  assert.ok(html.indexOf('impBoot') > 0 && html.indexOf('impBoot') < html.indexOf('steal()'))
  assert.ok(page('</script><b>').includes('<\\/script><b>'))
})

test('the start message reaches the page that opened the channel', async () => {
  const sent: { data: unknown; origin: string; ports: MessagePort[] }[] = []
  const listeners: Record<string, (e: unknown) => void> = {}
  const got: { data: unknown; origin: string; ports: MessagePort[] }[] = []
  const parent = { postMessage: (data: unknown, origin: string, ports: MessagePort[] = []) => sent.push({ data, origin, ports }) }
  class Ev {
    data: unknown
    origin!: string
    ports!: MessagePort[]
    constructor(_: string, init: object) {
      Object.assign(this, init)
    }
  }
  new Function('window', 'parent', 'dispatchEvent', 'addEventListener', 'MessageEvent', channelBoot)({ __imp: { nonce: 'h1', origin: 'https://panel.example' } }, parent, (e: never) => got.push(e), (name: string, f: never) => (listeners[name] = f), Ev)
  assert.equal(readBoot(sent[0]!.data, 'h1'), 'boot')
  assert.equal(sent[0]!.origin, 'https://panel.example')
  const own = sent[0]!.ports[0]!
  const ch = new MessageChannel()
  own.postMessage({ t: 'init' }, [ch.port2])
  await new Promise((r) => setTimeout(r, 20))
  assert.deepEqual(got[0]!.data, { t: 'init' })
  assert.equal(got[0]!.ports.length, 1)
  listeners.pagehide!({ persisted: true })
  assert.equal(sent.length, 1)
  listeners.pagehide!({ persisted: false })
  assert.equal(readBoot(sent[1]!.data, 'h1'), 'gone')
  got[0]!.ports[0]!.close()
  own.close()
})

test('messages with another code are ignored', () => {
  assert.equal(readBoot({ impBoot: 1, nonce: 'x' }, 'h1'), null)
  assert.equal(readBoot({ impGone: 1 }, 'h1'), null)
  assert.equal(readBoot(null, 'h1'), null)
  assert.equal(readBoot({ impBoot: 2, nonce: 'h1' }, 'h1'), null)
})
