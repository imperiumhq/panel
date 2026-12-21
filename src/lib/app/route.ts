import { computed, ref } from 'vue'
import { renamedPage } from './links'
import { pickServer, serverById } from './data'

export const appRoots = ['login', 'signup', '2fa', 'forgot', 'reset', 'verify', 'invite', 'claim', 'setup', 'import', 'new', 'home', 'account', 'notifications', 'admin', '404'] as const
export type AppRoot = (typeof appRoots)[number]

const read = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('?')[0].replace(/\/+$/, '')

const asked = () => location.hash.split(/\?(.*)/s)[1] ?? ''

export const path = ref(read())
export const query = ref(asked())
export const parts = computed(() => path.value.split('/').filter(Boolean))
export const root = computed<AppRoot | null>(() => {
  const r = parts.value[0]?.toLowerCase()
  return r && (appRoots as readonly string[]).includes(r) ? (r as AppRoot) : null
})

export function go(to: string) {
  const clean = to.replace(/^#?\/?/, '')
  const [page = '', rest = ''] = clean.split(/\?(.*)/s)
  query.value = rest
  path.value = page
  const next = clean ? `#/${clean}` : ''
  if (location.hash !== next) {
    if (next) location.hash = next
    else history.pushState(null, '', location.pathname + location.search)
  }
}

let opener: (id: string) => Promise<boolean> = async () => false
export const setOpener = (fn: typeof opener) => void (opener = fn)

export function openServer(page?: string, id?: string) {
  if (id && !serverById(id)) return void opener(id).then((ok) => ok && openServer(page))
  if (id) pickServer(id)
  if (page) go(page.toLowerCase())
  else go('')
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

window.addEventListener('hashchange', () => {
  const moved = renamedPage(location.hash)
  if (moved) return go(moved)
  const now = read()
  if (now !== path.value || asked()) query.value = asked()
  path.value = now
  if (root.value)
    setTimeout(() => {
      if (read() !== now) history.replaceState(null, '', `${location.pathname}${location.search}#/${now}`)
    })
})
window.addEventListener('popstate', () => {
  if (read() !== path.value) query.value = asked()
  path.value = read()
})
