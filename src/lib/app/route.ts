import { computed, ref } from 'vue'
import { pickServer } from './data'

export const appRoots = ['login', 'signup', '2fa', 'forgot', 'reset', 'verify', 'invite', 'suspended', 'expired', 'setup', 'import', 'new', 'home', 'account', 'notifications', 'admin', '404'] as const
export type AppRoot = (typeof appRoots)[number]

const read = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('?')[0].replace(/\/+$/, '')

export const path = ref(read())
export const parts = computed(() => path.value.split('/').filter(Boolean))
export const root = computed<AppRoot | null>(() => {
  const r = parts.value[0]?.toLowerCase()
  return r && (appRoots as readonly string[]).includes(r) ? (r as AppRoot) : null
})

export function go(to: string) {
  const clean = to.replace(/^#?\/?/, '')
  path.value = clean
  const next = clean ? `#/${clean}` : ''
  if (location.hash !== next) {
    if (next) location.hash = next
    else history.pushState(null, '', location.pathname + location.search)
  }
}

export function openServer(page?: string, id?: string) {
  if (id) pickServer(id)
  if (page) go(page.toLowerCase())
  else go('')
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

window.addEventListener('hashchange', () => {
  const now = read()
  path.value = now
  if (root.value)
    setTimeout(() => {
      if (read() !== now) history.replaceState(null, '', `${location.pathname}${location.search}#/${now}`)
    })
})
window.addEventListener('popstate', () => (path.value = read()))
