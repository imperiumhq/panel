import { reactive } from 'vue'
import { defaults, options, themeLayer, tweaks, type Tweaks } from '../tweaks'
import { absolute, verified } from './http'
import { tokenVar } from './tokens'
import { isAdminItem, themeTokens, type PluginsResponse, type ThemeInfo, type TokenSet } from './sdk/protocol'

export const themeState = reactive({ active: null as ThemeInfo | null, logo: null as string | null, error: null as string | null, choices: [] as ThemeInfo[], all: [] as ThemeInfo[], fallback: null as ThemeInfo | null })
export const themeAllow = reactive({ only: [] as string[] })

const APPLIED = 'imp:theme-applied'
type Applied = { id: string; values: Partial<Record<keyof Tweaks, unknown>> }

const read = (): Applied | null => {
  try {
    return JSON.parse(localStorage.getItem(APPLIED) ?? 'null') as Applied | null
  } catch {
    return null
  }
}

export function themeTweaks(t: ThemeInfo | null) {
  const out: Partial<Record<keyof Tweaks, unknown>> = {}
  if (!t) return out
  for (const [k, v] of Object.entries(t.theme.tweaks ?? {})) {
    if (k in options) {
      if ((options[k as keyof typeof options] as readonly unknown[]).includes(v)) out[k as keyof Tweaks] = v
    } else if (k in defaults && k !== 'theme' && k !== 'themePackage' && typeof v === typeof defaults[k as keyof Tweaks]) out[k as keyof Tweaks] = v
  }
  return out
}

function applyTweaks(t: ThemeInfo | null) {
  const was = read()
  const id = t ? `${t.id}@${t.version}` : ''
  if ((was?.id ?? '') === id) return
  const next = themeTweaks(t)
  const prev = was?.values ?? {}
  const bag = tweaks as unknown as Record<string, unknown>
  for (const [k, v] of Object.entries(prev)) if (!(k in next) && bag[k] === v) bag[k] = defaults[k as keyof Tweaks]
  for (const [k, v] of Object.entries(next)) if (bag[k] === defaults[k as keyof Tweaks] || bag[k] === prev[k as keyof Tweaks]) bag[k] = v
  if (id) localStorage.setItem(APPLIED, JSON.stringify({ id, values: next } satisfies Applied))
  else localStorage.removeItem(APPLIED)
}

const colorRe = /^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color-mix)\([^;{}<>]*\))$/i
const cleanColor = (v: unknown) => (typeof v === 'string' && v.length <= 120 && colorRe.test(v.trim()) ? v.trim() : null)

function tokenBlock(set: TokenSet | undefined) {
  if (!set) return ''
  return themeTokens
    .filter((k) => !k.startsWith('accent'))
    .map((k) => {
      const v = cleanColor(set[k])
      return v ? `${tokenVar[k]}:${v};` : ''
    })
    .join('')
}

function styleEl(id: string) {
  let el = document.getElementById(id) as HTMLStyleElement | null
  if (!el) {
    el = document.createElement('style')
    el.id = id
    document.head.append(el)
  }
  return el
}

function applyTokens(t: ThemeInfo | null) {
  const light = tokenBlock(t?.theme.tokens.light)
  const dark = tokenBlock(t?.theme.tokens.dark)
  styleEl('imp-theme-tokens').textContent = `${light ? `:root[data-theme="light"]{${light}}` : ''}${dark ? `:root[data-theme="dark"]{${dark}}` : ''}`
  const accent = (s?: TokenSet) => ({ accent: cleanColor(s?.accent) ?? undefined, deep: cleanColor(s?.['accent-deep']) ?? undefined, tint: cleanColor(s?.['accent-tint']) ?? undefined })
  themeLayer.light = accent(t?.theme.tokens.light)
  themeLayer.dark = accent(t?.theme.tokens.dark ?? t?.theme.tokens.light)
}

const loadedFonts = new Map<string, FontFace>()
let faces: { family: string; url: string; weight: string; style: string }[] = []
export const themeFaces = () => faces
const familyRe = /^[A-Za-z0-9 _-]{1,64}$/

async function applyFonts(t: ThemeInfo | null) {
  let sans = ''
  let mono = ''
  const now: typeof faces = []
  for (const f of t?.theme.fonts ?? []) {
    if (!familyRe.test(f.family) || typeof f.url !== 'string') continue
    const url = absolute(f.url)
    if (!loadedFonts.has(url)) {
      try {
        const face = new FontFace(f.family, `url("${encodeURI(url)}")`, { weight: f.weight ?? '100 900', style: f.style ?? 'normal', display: 'swap' })
        document.fonts.add(face)
        loadedFonts.set(url, face)
        void face.load().catch(() => {})
      } catch {
        continue
      }
    }
    now.push({ family: f.family, url, weight: f.weight ?? '100 900', style: f.style ?? 'normal' })
    if (/mono|code/i.test(f.family)) mono ||= `"${f.family}"`
    else sans ||= `"${f.family}"`
  }
  faces = now
  themeLayer.sans = sans
  themeLayer.mono = mono
}

export function sanitizeCss(css: string, cssUrl: string) {
  const prefix = cssUrl.slice(0, cssUrl.indexOf('/asset/') + '/asset/'.length)
  let s = css.replace(/\/\*[\s\S]*?\*\//g, '').trim()
  const wrapped = /^@layer\s+imperium-theme\s*\{([\s\S]*)\}$/.exec(s)
  if (wrapped) s = wrapped[1]!
  s = s.replace(/<\/?style/gi, '')
  s = s.replace(/@(import|charset|namespace)\b[^;]*;?/gi, '')
  s = s.replace(/expression\s*\(|behavior\s*:|-moz-binding|(-webkit-)?image-set\s*\(|\bsrc\s*\(|javascript\s*:/gi, 'invalid(')
  s = s.replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (_, _q, raw: string) => {
    const u = raw.trim()
    if (!u || /^[a-z][a-z0-9+.-]*:/i.test(u) || u.startsWith('//') || u.startsWith('/') || u.includes('\\') || /[?#"\n]/.test(u)) return 'none'
    const full = new URL(u, cssUrl)
    full.search = ''
    return full.href.startsWith(prefix) ? `url("${full.href}")` : 'none'
  })
  let depth = 0
  let quote = ''
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (quote) {
      if (c === '\\') i++
      else if (c === quote) quote = ''
    } else if (c === '"' || c === "'") quote = c
    else if (c === '{') depth++
    else if (c === '}' && --depth < 0) return ''
  }
  return depth === 0 && !quote ? s : ''
}

async function applyCss(t: ThemeInfo | null) {
  const el = styleEl('imp-theme-css')
  const css = t?.theme.css
  if (!t || !css) return void (el.textContent = '')
  try {
    const raw = await verified(css.url, css.integrity)
    if (themeState.active?.id !== t.id) return
    const clean = sanitizeCss(raw, new URL(absolute(css.url), location.href).href)
    el.textContent = clean ? `@layer imperium-theme{${clean}}` : ''
    themeState.error = clean || !raw.trim() ? null : 'The theme CSS could not be read, so it was left out.'
  } catch (e) {
    el.textContent = ''
    themeState.error = e instanceof Error ? e.message : 'The theme CSS did not load.'
  }
}

const installed = (data: PluginsResponse) => data.items.filter((t): t is ThemeInfo => t.kind === 'theme' && (!isAdminItem(t) || t.enabled))
const themesOf = (data: PluginsResponse) => installed(data).filter((t) => !themeAllow.only.length || t.defaultTheme || themeAllow.only.includes(t.id))

export function pickTheme(data: PluginsResponse): ThemeInfo | null {
  const choice = tweaks.themePackage
  const fallback = installed(data).find((t) => t.defaultTheme) ?? data.theme
  if (choice === 'none') return themeAllow.only.length ? fallback ?? null : null
  return themesOf(data).find((t) => t.id === choice) ?? fallback ?? null
}

let last: PluginsResponse | null = null

export function applyThemes(data: PluginsResponse | null = last) {
  if (!data) return
  last = data
  const t = pickTheme(data)
  themeState.all = installed(data)
  themeState.choices = themesOf(data)
  themeState.fallback = themeState.all.find((x) => x.defaultTheme) ?? data.theme
  const same = themeState.active?.id === t?.id && themeState.active?.version === t?.version
  themeState.active = t
  themeState.logo = t?.theme.logo ? absolute(t.theme.logo.url) : null
  applyTweaks(t)
  applyTokens(t)
  void applyFonts(t)
  if (!same || !t) void applyCss(t)
}
