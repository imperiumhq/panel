import { reactive, watch } from 'vue'

export type ThemeAccent = { accent?: string; deep?: string; tint?: string }
export const themeLayer = reactive<{ light: ThemeAccent; dark: ThemeAccent; sans: string; mono: string }>({ light: {}, dark: {}, sans: '', mono: '' })

export const options = {
  icons: ['lucide', 'tabler', 'phosphor', 'phosphor-duotone', 'phosphor-fill', 'solar-linear', 'solar-duotone', 'heroicons', 'iconoir', 'mingcute', 'hugeicons', 'fontawesome', 'fontawesome-regular', 'reicon'],
  layout: ['side', 'top'],
  sidebar: ['classic', 'rail', 'floating', 'minimal', 'dual', 'glass', 'inset', 'dark'],
  sideWidth: ['narrow', 'normal', 'wide'],
  sidePos: ['left', 'right'],
  active: ['fill', 'bar', 'text', 'tint', 'solid'],
  transition: ['none', 'fade', 'slide', 'blur', 'scale'],
  speed: ['fast', 'normal', 'relaxed'],
  switcher: ['glide', 'slide', 'instant'],
  density: ['compact', 'cozy', 'roomy'],
  radius: ['sharp', 'subtle', 'default', 'round', 'soft'],
  border: ['hairline', 'none', 'strong', 'dashed'],
  shadow: ['flat', 'soft', 'lifted'],
  edges: ['on', 'off'],
  glass: ['off', 'frost', 'clear'],
  background: ['plain', 'dots', 'grid', 'mesh', 'aurora', 'grain'],
  accent: ['blue', 'cobalt', 'teal', 'emerald', 'orange', 'rose', 'graphite'],
  font: ['geist', 'inter', 'manrope', 'jakarta', 'dyslexic'],
  mono: ['geist', 'jetbrains', 'plex'],
  console: ['paper', 'white', 'dark', 'midnight'],
  timeline: ['dither', 'halftone', 'gradient', 'line', 'bars', 'stepped', 'heat', 'scatter'],
  cpu: ['matrix', 'spark', 'bars', 'ring', 'pulse'],
  memory: ['ticks', 'bar', 'blocks', 'ring'],
  network: ['mirror', 'lines', 'area'],
} as const

type O = typeof options
export type Tweaks = { -readonly [K in keyof O]: O[K][number] } & {
  iconStroke: number
  glassBlur: number
  sidebarLabels: boolean
  sidebarCounts: boolean
  sidebarPromo: boolean
  railPinned: boolean
  timestamps: boolean
  consoleSize: number
  consoleBar: boolean
  theme: 'light' | 'dark' | 'system'
  themePackage: string
}

export const defaults: Tweaks = {
  icons: 'lucide',
  layout: 'side',
  sidebar: 'classic',
  sideWidth: 'normal',
  sidePos: 'left',
  active: 'fill',
  transition: 'slide',
  speed: 'normal',
  switcher: 'glide',
  density: 'cozy',
  radius: 'default',
  border: 'hairline',
  shadow: 'soft',
  edges: 'on',
  glass: 'off',
  background: 'plain',
  accent: 'blue',
  font: 'geist',
  mono: 'geist',
  console: 'paper',
  timeline: 'dither',
  cpu: 'matrix',
  memory: 'ticks',
  network: 'mirror',
  iconStroke: 1.75,
  glassBlur: 18,
  sidebarLabels: true,
  sidebarCounts: true,
  sidebarPromo: true,
  railPinned: false,
  timestamps: true,
  consoleSize: 12,
  consoleBar: true,
  theme: 'light',
  themePackage: '',
}

export const presets: { name: string; note: string; t: Partial<Tweaks> }[] = [
  { name: 'Studio', note: 'The baseline', t: {} },
  {
    name: 'Frosted',
    note: 'Glass over a soft mesh',
    t: { glass: 'frost', background: 'mesh', sidebar: 'floating', radius: 'round', shadow: 'lifted', active: 'tint', icons: 'phosphor-duotone', timeline: 'gradient', cpu: 'spark', memory: 'bar' },
  },
  {
    name: 'Midnight rail',
    note: 'Dark sidebar, dark console',
    t: { sidebar: 'dark', active: 'solid', console: 'midnight', icons: 'solar-duotone', accent: 'cobalt', timeline: 'halftone', cpu: 'bars', radius: 'subtle' },
  },
  {
    name: 'Blueprint',
    note: 'Sharp corners, grid paper',
    t: { radius: 'sharp', border: 'strong', shadow: 'flat', background: 'grid', icons: 'tabler', iconStroke: 1.5, active: 'bar', mono: 'jetbrains', timeline: 'stepped', cpu: 'pulse', memory: 'blocks', network: 'lines' },
  },
  {
    name: 'Soft',
    note: 'Round, roomy, quiet',
    t: { radius: 'soft', density: 'roomy', sidebar: 'inset', active: 'tint', icons: 'hugeicons', font: 'jakarta', console: 'white', timeline: 'heat', cpu: 'ring', memory: 'ring', network: 'area' },
  },
  {
    name: 'Aurora',
    note: 'Clear glass, colour behind',
    t: { glass: 'clear', glassBlur: 26, background: 'aurora', sidebar: 'floating', radius: 'round', active: 'solid', icons: 'mingcute', accent: 'teal', timeline: 'scatter', cpu: 'matrix', console: 'dark' },
  },
]

const KEY = 'panel-concept:tweaks'
const saved = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Tweaks>
  } catch {
    return {}
  }
})()

const preset = new URLSearchParams(location.search).get('preset')
const fromUrl = presets.find((p) => p.name.toLowerCase().replace(/\s+/g, '-') === preset)?.t
const urlLayout = new URLSearchParams(location.search).get('layout')

export const urlTweaks: Partial<Tweaks> = { ...(fromUrl ? { ...defaults, ...fromUrl } : {}), ...(urlLayout === 'top' || urlLayout === 'side' ? { layout: urlLayout } : {}) }

export const tweaks = reactive<Tweaks>({ ...defaults, ...saved, ...urlTweaks })

const mine: Tweaks = { ...tweaks }
let fresh = localStorage.getItem(KEY) === null
export const locks = reactive<{ v: Partial<Tweaks> }>({ v: {} })
const bag = tweaks as unknown as Record<string, unknown>

export const ownTweaks = (): Tweaks => ({ ...mine })

export function setLocks(next: Partial<Tweaks>) {
  const prev = locks.v
  locks.v = next
  for (const k of Object.keys(prev) as (keyof Tweaks)[]) if (!(k in next)) bag[k] = mine[k]
  Object.assign(tweaks, next)
}

export function adopt(pick: Partial<Tweaks>) {
  fresh = false
  Object.assign(mine, pick)
  for (const [k, v] of Object.entries(pick)) if (!(k in locks.v)) bag[k] = v
}

export function seed(values: Partial<Tweaks>) {
  if (!fresh) return
  fresh = false
  adopt(values)
}

export function forgetMine() {
  Object.assign(mine, defaults)
  for (const k of Object.keys(defaults) as (keyof Tweaks)[]) if (!(k in locks.v)) bag[k] = defaults[k]
  fresh = true
}

export function applyPreset(p: Partial<Tweaks>) {
  Object.assign(tweaks, defaults, { theme: tweaks.theme, layout: tweaks.layout, consoleBar: tweaks.consoleBar, themePackage: tweaks.themePackage }, p)
}

export function randomize() {
  const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)]
  const theme = tweaks.theme
  for (const k of Object.keys(options) as (keyof O)[]) if (k !== 'sidePos' && k !== 'layout') (tweaks as Record<string, unknown>)[k] = pick(options[k])
  tweaks.theme = theme
  if (tweaks.glass !== 'off' && tweaks.background === 'plain') tweaks.background = 'mesh'
}

export const accents: Record<Tweaks['accent'], [string, string, string]> = {
  blue: ['#2563ff', '#1647d6', '#e6edff'],
  cobalt: ['#3b5bdb', '#2b45b0', '#e5eafc'],
  teal: ['#0d9488', '#0b766d', '#dcf3f0'],
  emerald: ['#16a34a', '#12803b', '#e0f4e6'],
  orange: ['#ea580c', '#c2410c', '#fdeadf'],
  rose: ['#e11d48', '#be123c', '#fde4ea'],
  graphite: ['#3f3f46', '#18181b', '#ececee'],
}

const radii: Record<Tweaks['radius'], [number, number, number, number]> = {
  sharp: [2, 3, 2, 1],
  subtle: [5, 7, 5, 3],
  default: [7, 14, 10, 5],
  round: [10, 18, 13, 7],
  soft: [14, 22, 16, 9],
}

const fonts: Record<Tweaks['font'], string> = {
  geist: '"Geist Variable"',
  inter: '"Inter Variable"',
  manrope: '"Manrope Variable"',
  jakarta: '"Plus Jakarta Sans Variable"',
  dyslexic: '"OpenDyslexic"',
}

const monos: Record<Tweaks['mono'], string> = {
  geist: '"Geist Mono Variable"',
  jetbrains: '"JetBrains Mono Variable"',
  plex: '"IBM Plex Mono"',
}

export const sideWidths: Record<Tweaks['sideWidth'], number> = { narrow: 232, normal: 268, wide: 304 }

export const speeds: Record<Tweaks['speed'], [number, number]> = { fast: [110, 140], normal: [180, 220], relaxed: [260, 340] }

const densities: Record<Tweaks['density'], [number, number, number]> = { compact: [28, 1, 8], cozy: [32, 1, 12], roomy: [32, 5, 24] }

const media = window.matchMedia('(prefers-color-scheme: dark)')
media.addEventListener('change', () => tweaks.theme === 'system' && apply())

export const isDark = () => tweaks.theme === 'dark' || (tweaks.theme === 'system' && media.matches)

function enforce() {
  for (const [k, v] of Object.entries(locks.v)) if (bag[k] !== v) bag[k] = v
  for (const k of Object.keys(defaults) as (keyof Tweaks)[]) if (!(k in locks.v)) (mine as Record<string, unknown>)[k] = tweaks[k]
}

let brandAccent = ''

export function setBrandAccent(hex: string) {
  if (hex === brandAccent) return
  brandAccent = hex
  apply()
}

export function apply() {
  enforce()
  const r = document.documentElement
  const s = r.style
  const dark = isDark()
  const [a, d, t] = accents[tweaks.accent]
  const ta: ThemeAccent = tweaks.accent !== defaults.accent ? {} : brandAccent ? { accent: brandAccent } : themeLayer[dark ? 'dark' : 'light']
  if (ta.accent) {
    s.setProperty('--color-accent', ta.accent)
    s.setProperty('--color-accent-deep', ta.deep ?? (dark ? `color-mix(in srgb, ${ta.accent} 55%, #fff)` : `color-mix(in srgb, ${ta.accent} 82%, #000)`))
    s.setProperty('--color-accent-tint', ta.tint ?? (dark ? `color-mix(in srgb, ${ta.accent} 22%, #161616)` : `color-mix(in srgb, ${ta.accent} 12%, #fff)`))
  } else {
    s.setProperty('--color-accent', dark && tweaks.accent === 'graphite' ? '#d4d4d8' : a)
    s.setProperty('--color-accent-deep', dark ? `color-mix(in srgb, ${a} 55%, #fff)` : d)
    s.setProperty('--color-accent-tint', dark ? `color-mix(in srgb, ${a} 22%, #161616)` : t)
  }
  r.dataset.theme = dark ? 'dark' : 'light'
  r.style.colorScheme = dark ? 'dark' : 'light'
  const [ctl, card, inner, sm] = radii[tweaks.radius]
  s.setProperty('--r-ctl', `${ctl}px`)
  s.setProperty('--r-card', `${card}px`)
  s.setProperty('--r-inner', `${inner}px`)
  s.setProperty('--r-sm', `${sm}px`)
  s.setProperty('--font-sans', `${tweaks.font === defaults.font && themeLayer.sans ? themeLayer.sans : fonts[tweaks.font]}, system-ui, sans-serif`)
  s.setProperty('--font-mono', `${tweaks.mono === defaults.mono && themeLayer.mono ? themeLayer.mono : monos[tweaks.mono]}, ui-monospace, monospace`)
  s.setProperty('--icon-stroke', String(tweaks.iconStroke))
  s.setProperty('--glass-blur', `${tweaks.glassBlur}px`)
  const [navH, navGap, groupGap] = densities[tweaks.density]
  s.setProperty('--nav-h', `${navH}px`)
  s.setProperty('--nav-gap', `${navGap}px`)
  s.setProperty('--group-gap', `${groupGap}px`)
  s.setProperty('--console-size', `${tweaks.consoleSize}px`)
  s.setProperty('--side-w', `${sideWidths[tweaks.sideWidth]}px`)
  s.setProperty('--pt-out', `${speeds[tweaks.speed][0]}ms`)
  s.setProperty('--pt-in', `${speeds[tweaks.speed][1]}ms`)
  r.dataset.glass = tweaks.glass
  r.dataset.bg = tweaks.background
  r.dataset.border = tweaks.border
  r.dataset.shadow = tweaks.shadow
  r.dataset.edges = tweaks.edges
  r.dataset.console = tweaks.console
  localStorage.setItem(KEY, JSON.stringify(mine))
}

watch(tweaks, apply, { deep: true, immediate: true })
watch(themeLayer, apply, { deep: true })
