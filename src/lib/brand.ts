import { reactive } from 'vue'
import { api } from './api/client'
import type { Branding, LoginLook, PublicServer } from './api/contract'
import { applyCustomize } from './customize'
import { setBrandAccent } from './tweaks'

export const loginStyles: Record<LoginLook['style'], string> = { centered: 'Centered', split: 'Split', bleed: 'Full bleed', minimal: 'Minimal', console: 'Console', showcase: 'Showcase' }

const KEY = 'imperium:login-look'
const look = (): LoginLook => ({ style: 'centered', tagline: '', background: null, showServers: false })

function cached(): LoginLook {
  try {
    return { ...look(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return look()
  }
}

export const brand = reactive<Omit<Branding, 'customize'>>({ name: 'Imperium', logoUrl: null, accent: null, hideAttribution: false, login: cached() })

type Shown = Omit<Branding, 'login' | 'customize'> & { login?: Partial<LoginLook> }

export function showBrand(b: Shown) {
  Object.assign(brand, b, { login: { ...look(), ...(b.login ?? brand.login) } })
  setBrandAccent(b.accent ?? '')
}

export function applyBrand(b: Shown & { customize?: Branding['customize'] }) {
  const { customize, ...rest } = b
  showBrand(rest)
  if (customize) applyCustomize(customize)
  try {
    localStorage.setItem(KEY, JSON.stringify(brand.login))
  } catch {}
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
