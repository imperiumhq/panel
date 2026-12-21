import { computed, reactive, watch } from 'vue'
import type { CustomizeGroup, CustomizePolicy } from './api/contract'
import { user } from './api/session'
import { applyThemes, themeAllow, themeState, themeTweaks } from './plugins/theme'
import { defaults, forgetMine, seed, setLocks, urlTweaks, type Tweaks } from './tweaks'

export const groupKeys: Record<CustomizeGroup, (keyof Tweaks)[]> = {
  mode: ['theme'],
  layout: ['layout'],
  accent: ['accent'],
  fonts: ['font', 'mono'],
  shape: ['density', 'radius'],
  consoleBar: ['consoleBar'],
  themes: ['themePackage'],
  look: (Object.keys(defaults) as (keyof Tweaks)[]).filter((k) => !['theme', 'layout', 'accent', 'font', 'mono', 'density', 'radius', 'consoleBar', 'themePackage', 'railPinned'].includes(k)),
}

export const customizeGroups = Object.keys(groupKeys) as CustomizeGroup[]

export const openPolicy = (): CustomizePolicy => ({
  enabled: true,
  version: 0,
  groups: Object.fromEntries(customizeGroups.map((g) => [g, true])) as CustomizePolicy['groups'],
  values: { theme: 'light', layout: 'side', accent: 'blue', font: 'geist', mono: 'geist', density: 'cozy', radius: 'default', consoleBar: true },
  themes: [],
})

const KEY = 'imp:customize'
const SEEN = 'imp:customize-version'

function cached(): CustomizePolicy {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null') as CustomizePolicy | null
    return p && p.groups && p.values ? { ...openPolicy(), ...p } : openPolicy()
  } catch {
    return openPolicy()
  }
}

export const live = reactive<{ policy: CustomizePolicy; draft: CustomizePolicy | null }>({ policy: cached(), draft: null })

const current = computed(() => live.draft ?? live.policy)

const isAdmin = computed(() => !!user.value && (user.value.admin || !!user.value.adminRole))
const previewing = computed(() => isAdmin.value && Object.keys(urlTweaks).length > 0)

export const canChange = (g: CustomizeGroup) => current.value.enabled && current.value.groups[g]

export const canCustomize = computed(() => current.value.enabled && customizeGroups.some((g) => current.value.groups[g]))

export const lockedNote = 'Set by your admin'

function lockedValues(p: CustomizePolicy): Partial<Tweaks> {
  const out: Partial<Tweaks> = {}
  const set = (k: keyof Tweaks, v: unknown) => {
    if (previewing.value && k in urlTweaks) return
    ;(out as Record<string, unknown>)[k] = v
  }
  const theme = themeTweaks(themeState.active) as Partial<Tweaks>
  for (const g of customizeGroups) {
    if (p.enabled && p.groups[g]) continue
    for (const k of groupKeys[g]) {
      if (k === 'themePackage') set(k, '')
      else if (k in p.values) set(k, p.values[k as keyof CustomizePolicy['values']])
      else set(k, k in theme ? theme[k] : defaults[k])
    }
  }
  return out
}

function seedValues(p: CustomizePolicy): Partial<Tweaks> {
  const out: Partial<Tweaks> = {}
  for (const g of customizeGroups) if (p.enabled && p.groups[g]) for (const k of groupKeys[g]) if (k in p.values) (out as Record<string, unknown>)[k] = p.values[k as keyof CustomizePolicy['values']]
  return out
}

let lastThemes = ''

function enforce() {
  const p = current.value
  const only = p.enabled && p.groups.themes ? p.themes : []
  if (only.join() !== lastThemes) {
    lastThemes = only.join()
    themeAllow.only = [...only]
    applyThemes()
  }
  setLocks(lockedValues(p))
}

export function applyCustomize(p: CustomizePolicy) {
  live.policy = { ...openPolicy(), ...p }
  try {
    localStorage.setItem(KEY, JSON.stringify(live.policy))
  } catch {}
  const seen = Number(localStorage.getItem(SEEN) ?? 0)
  const reset = p.version > seen
  if (reset) {
    forgetMine()
    localStorage.removeItem('imp:theme-applied')
  }
  if (p.version !== seen) localStorage.setItem(SEEN, String(p.version))
  seed(seedValues(live.policy))
  enforce()
  if (reset) applyThemes()
}

export function previewCustomize(p: CustomizePolicy | null) {
  live.draft = p ? JSON.parse(JSON.stringify(p)) : null
}

watch([current, previewing, () => themeState.active?.id], enforce, { deep: true, immediate: true })
