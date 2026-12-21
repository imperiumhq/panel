import { ref } from 'vue'
import { guest, me } from '../app/data'
import { policy } from '../app/policy'
import { go, root } from '../app/route'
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

const pathRoutes: [RegExp, (m: RegExpMatchArray, q: URLSearchParams) => string][] = [
  [/^\/reset\/?$/, (_, q) => `reset?token=${encodeURIComponent(q.get('token') ?? '')}`],
  [/^\/verify-email\/?$/, (_, q) => `verify?token=${encodeURIComponent(q.get('token') ?? '')}`],
  [/^\/register\/?$/, (_, q) => `signup?invite=${encodeURIComponent(q.get('invite') ?? '')}&email=${encodeURIComponent(q.get('email') ?? '')}`],
  [/^\/login\/?$/, (_, q) => (q.get('twoFactor') ? '2fa' : `login${q.get('error') ? `?error=${encodeURIComponent(q.get('error')!)}` : ''}`)],
  [/^\/servers\/([^/]+)\/?$/, (m) => `servers/${m[1]}`],
  [/^\/account\/(.+)$/, (m, q) => `account/${m[1]}${q.size ? `?${q}` : ''}`],
]

function adoptPathLinks() {
  const q = new URLSearchParams(location.search)
  for (const [re, to] of pathRoutes) {
    const m = location.pathname.match(re)
    if (m) {
      history.replaceState(null, '', `/#/${to(m, q)}`)
      window.dispatchEvent(new HashChangeEvent('hashchange'))
      return
    }
  }
}

export function hashQuery() {
  const i = location.hash.indexOf('?')
  return new URLSearchParams(i >= 0 ? location.hash.slice(i + 1) : '')
}

export async function bootSession(after: () => Promise<void>) {
  adoptPathLinks()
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
