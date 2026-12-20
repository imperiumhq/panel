import type { ThemeToken, Tokens } from './sdk/protocol'

const vars: Record<ThemeToken, string> = {
  accent: '--color-accent',
  'accent-deep': '--color-accent-deep',
  'accent-tint': '--color-accent-tint',
  bg: '--page',
  surface: '--color-ground',
  inset: '--color-surface',
  well: '--color-well',
  line: '--color-line',
  edge: '--color-edge',
  ink: '--color-ink',
  'ink-2': '--color-ink-2',
  'ink-3': '--color-ink-3',
  good: '--color-good',
  warn: '--color-warn',
  bad: '--color-bad',
}

export const tokenVar = vars

const px = (v: string, d: number) => {
  const n = parseFloat(v)
  return Number.isFinite(n) ? n : d
}

export function readTokens(): Tokens {
  const cs = getComputedStyle(document.documentElement)
  const get = (v: string) => cs.getPropertyValue(v).trim()
  const colors = Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, get(v)])) as Record<ThemeToken, string>
  return {
    mode: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
    colors,
    radius: { control: px(get('--r-ctl'), 7), card: px(get('--r-card'), 14), inner: px(get('--r-inner'), 10), small: px(get('--r-sm'), 5) },
    font: { sans: get('--font-sans') || 'system-ui, sans-serif', mono: get('--font-mono') || 'ui-monospace, monospace' },
  }
}
