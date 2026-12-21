import { ref } from 'vue'
import { guest, me } from '../app/data'
import { policy } from '../app/policy'
import { pageFor, renamedPage } from '../app/links'
import { go, query, root } from '../app/route'
import { toast } from '../toast'
import { ApiError, message, onAuthRoute } from './client'
import type { Me } from './contract'
import { auth } from './server'
import { setupWaiting } from './setup'

export const user = ref<Me | null>(null)
export const booted = ref(false)

const initials = (s: string) =>
  s
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || s.slice(0, 2).toUpperCase()

export function signedIn(u: Me) {
  user.value = u
  me.name = u.username
  me.display = u.name || u.username
  me.email = u.email
  me.initials = initials(u.name || u.username)
  me.twoFactor = u.twoFactor
  me.pendingEmail = u.pendingEmail ?? ''
  me.role = u.admin ? 'Admin' : (u.adminRole?.name ?? 'Member')
  policy.admin = u.admin
  policy.staff = !u.admin && !!u.adminRole?.permissions.length
}

function adoptLinks() {
  const to = location.pathname === '/' ? renamedPage(location.hash) : pageFor(`${location.pathname}${location.search}`)
  if (!to) return
  history.replaceState(null, '', `/#/${to}`)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

export const hashQuery = () => new URLSearchParams(query.value)

export async function bootSession(after: () => Promise<void>) {
  adoptLinks()
  try {
    signedIn(await auth.me())
    if (root.value === 'admin' && (policy.admin || policy.staff)) booted.value = true
    await after()
  } catch (e) {
    user.value = null
    if (e instanceof ApiError && e.status === 401) {
      if (!onAuthRoute()) go('login')
    } else if (!onAuthRoute()) toast({ title: 'Could not reach the panel', body: message(e), tone: 'bad' }, 6000)
  } finally {
    booted.value = true
  }
}

export async function signOut() {
  try {
    await auth.logout()
  } catch {}
  user.value = null
  guest.value = null
  go('login')
}

export async function enter(u: Me) {
  const first = u.admin && (await setupWaiting())
  signedIn(u)
  go(first ? 'setup' : 'home')
}
