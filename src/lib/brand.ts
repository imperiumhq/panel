import { reactive } from 'vue'
import { api } from './api/client'
import type { Branding, LoginLook, PublicServer } from './api/contract'

const KEY = 'imperium:login-look'
const look = (): LoginLook => ({ style: 'centered', tagline: '', background: null, showServers: false })

function cached(): LoginLook {
  try {
    return { ...look(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return look()
  }
}

export const brand = reactive<Branding>({ name: 'Imperium', logoUrl: null, accent: null, hideAttribution: false, login: cached() })

export function applyBrand(b: Omit<Branding, 'login'> & { login?: Partial<LoginLook> }) {
  Object.assign(brand, b, { login: { ...look(), ...(b.login ?? brand.login) } })
  try {
    localStorage.setItem(KEY, JSON.stringify(brand.login))
  } catch {}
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
  try {
    applyBrand(await api.get<Branding>('/branding', undefined, { quiet401: true }))
  } catch {}
}

export const publicServers = reactive<{ items: PublicServer[]; at: number }>({ items: [], at: 0 })

export async function loadPublicServers() {
  if (!brand.login.showServers || Date.now() - publicServers.at < 60_000) return
  publicServers.at = Date.now()
  try {
    publicServers.items = (await api.get<{ items: PublicServer[] }>('/branding/servers', undefined, { quiet401: true })).items.slice(0, 8)
  } catch {
    publicServers.items = []
  }
}
