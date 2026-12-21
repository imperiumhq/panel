import { themeFaces } from './theme'
import type { Tokens } from './sdk/protocol'

export type Face = { key: string; family: string; weight: string; style: string; range: string; url: string }

const MAX = 8 * 1024 * 1024
const files = new Map<string, Promise<ArrayBuffer>>()

const unquote = (s: string) => s.trim().replace(/^["']|["']$/g, '')

function load(url: string) {
  let hit = files.get(url)
  if (!hit) {
    hit = fetch(url).then(async (r) => {
      const data = r.ok ? await r.arrayBuffer() : null
      if (!data || !data.byteLength || data.byteLength > MAX) throw new Error('That font did not load.')
      return data
    })
    files.set(url, hit)
    hit.catch(() => files.delete(url))
  }
  return hit
}

function rules() {
  const out: CSSFontFaceRule[] = []
  const walk = (list: CSSRuleList) => {
    for (const r of list) {
      if (r instanceof CSSFontFaceRule) out.push(r)
      else if ('cssRules' in r) walk((r as CSSGroupingRule).cssRules)
    }
  }
  for (const sheet of document.styleSheets) {
    try {
      walk(sheet.cssRules)
    } catch {}
  }
  return out
}

function builtIn(family: string): Face[] {
  return rules()
    .filter((r) => unquote(r.style.getPropertyValue('font-family')) === family)
    .flatMap((r) => {
      const src = /url\(\s*(['"]?)(.*?)\1\s*\)/.exec(r.style.getPropertyValue('src'))?.[2]
      if (!src) return []
      const url = new URL(src, r.parentStyleSheet?.href ?? document.baseURI).href
      return [{ key: url, family, weight: r.style.getPropertyValue('font-weight') || '400', style: r.style.getPropertyValue('font-style') || 'normal', range: r.style.getPropertyValue('unicode-range') || '', url }]
    })
}

export function facesFor(t: Tokens): Face[] {
  const out: Face[] = []
  for (const stack of [t.font.sans, t.font.mono]) {
    for (const family of stack.split(',').map(unquote)) {
      const theme = themeFaces().filter((f) => f.family === family)
      const hit = theme.length ? theme.map((f) => ({ ...f, key: new URL(f.url, location.href).href, range: '' })) : builtIn(family)
      if (!hit.length) continue
      out.push(...hit.filter((f) => !out.some((o) => o.key === f.key)))
      break
    }
  }
  return out
}

export function spans(range: string): [number, number][] {
  return range
    .split(',')
    .map((p) => /^\s*u\+([0-9a-f?]+)(?:-([0-9a-f]+))?\s*$/i.exec(p))
    .filter((m): m is RegExpExecArray => !!m)
    .map((m) => [parseInt(m[1]!.replace(/\?/g, '0'), 16), parseInt(m[2] ?? m[1]!.replace(/\?/g, 'f'), 16)])
}

const basic = (f: Face) => !f.range || spans(f.range).some(([a, b]) => a <= 0x41 && b >= 0x41)

const later = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))

export const frameFonts = `(()=>{const b=window.__imp,have=new Set,asked=new Set;let left=[];
const post=m=>parent.postMessage({impFonts:1,nonce:b.nonce,...m},b.origin);
const scan=t=>{if(!left.length||!/[^\\u0000-\\u00ff]/.test(t))return;const want=[];for(const ch of t){const c=ch.codePointAt(0);if(c<256)continue;for(const s of left)if(!asked.has(s.key)&&!have.has(s.key)&&s.spans.some(r=>c>=r[0]&&c<=r[1])){asked.add(s.key);want.push(s.key)}}if(want.length)post({want})};
addEventListener('message',e=>{const m=e.data;if(e.source!==parent||e.origin!==b.origin||!m||m.impFonts!==1)return;e.stopImmediatePropagation();
for(const f of m.faces){if(have.has(f.key))continue;try{document.fonts.add(new FontFace(f.family,f.data,{weight:f.weight,style:f.style,...(f.range?{unicodeRange:f.range}:{})}));have.add(f.key)}catch{}}
if(m.left){left=m.left;asked.clear();scan(document.body?document.body.textContent:'')}
if(m.id)post({done:m.id})});
new MutationObserver(l=>{for(const r of l){if(r.type==='characterData')scan(r.target.data);else for(const n of r.addedNodes)scan(n.textContent||'')}}).observe(document,{childList:true,subtree:true,characterData:true});
addEventListener('input',e=>scan(String(e.target&&e.target.value||'')),true)})()`

export class FrameFonts {
  private sent = new Set<string>()
  private known: Face[] = []
  private waits = new Map<number, () => void>()
  private seq = 0

  constructor(
    private frame: HTMLIFrameElement,
    private nonce: string,
  ) {
    window.addEventListener('message', this.onMessage)
  }

  stop() {
    window.removeEventListener('message', this.onMessage)
    this.waits.forEach((f) => f())
    this.waits.clear()
  }

  async use(t: Tokens) {
    this.known = facesFor(t)
    const first = this.known.filter(basic)
    await Promise.race([this.give(first, this.known.filter((f) => !basic(f))), later(1500)])
  }

  private async give(list: Face[], left?: Face[]) {
    const fresh = list.filter((f) => !this.sent.has(f.key))
    const faces = (await Promise.all(fresh.map((f) => load(f.url).then((data) => ({ ...f, data })).catch(() => null)))).filter((f) => f !== null)
    if (!faces.length && !left) return
    faces.forEach((f) => this.sent.add(f.key))
    const id = ++this.seq
    const done = new Promise<void>((r) => this.waits.set(id, r))
    this.frame.contentWindow?.postMessage({ impFonts: 1, id, faces, ...(left ? { left: left.map((f) => ({ key: f.key, spans: spans(f.range) })) } : {}) }, '*')
    await done
  }

  private onMessage = (e: MessageEvent) => {
    const m = e.data as { impFonts?: unknown; nonce?: unknown; done?: unknown; want?: unknown } | null
    if (!this.frame.contentWindow || e.source !== this.frame.contentWindow || !m || m.impFonts !== 1 || m.nonce !== this.nonce) return
    if (typeof m.done === 'number') {
      this.waits.get(m.done)?.()
      this.waits.delete(m.done)
    }
    if (Array.isArray(m.want)) {
      const want = m.want
      void this.give(this.known.filter((f) => want.includes(f.key)))
    }
  }
}
