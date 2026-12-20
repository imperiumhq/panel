import { reactive } from 'vue'
import { api, live } from './api/client'
import type { Branding } from './api/contract'

export const brand = reactive<Branding>({ name: 'Imperium', logoUrl: null, accent: null, hideAttribution: false })

export function applyBrand(b: Branding) {
  Object.assign(brand, b)
  const root = document.documentElement.style
  if (b.accent) {
    root.setProperty('--color-accent', b.accent)
    root.setProperty('--color-accent-deep', `color-mix(in srgb, ${b.accent} 82%, black)`)
  } else {
    root.removeProperty('--color-accent')
    root.removeProperty('--color-accent-deep')
  }
}

export async function loadBrand() {
  if (!live) return
  try {
    applyBrand(await api.get<Branding>('/branding', undefined, { quiet401: true }))
  } catch {}
}
