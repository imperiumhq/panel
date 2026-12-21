import { defineAsyncComponent, type Component } from 'vue'
import { busy } from '../lib/api/client'
import type { AppRoot } from '../lib/app/route'

const files: Record<AppRoot, () => Promise<{ default: Component }>> = {
  login: () => import('../views/auth/LoginView.vue'),
  signup: () => import('../views/auth/SignupView.vue'),
  '2fa': () => import('../views/auth/TwoFactorView.vue'),
  forgot: () => import('../views/auth/ForgotView.vue'),
  reset: () => import('../views/auth/ResetView.vue'),
  verify: () => import('../views/auth/VerifyView.vue'),
  invite: () => import('../views/auth/InviteView.vue'),
  claim: () => import('../views/auth/ClaimView.vue'),
  setup: () => import('../views/setup/SetupView.vue'),
  '404': () => import('../views/auth/NotFoundView.vue'),
  import: () => import('../views/import/ImportView.vue'),
  new: () => import('../views/new/NewServerView.vue'),
  home: () => import('../views/home/HomeView.vue'),
  notifications: () => import('../views/home/NotificationsView.vue'),
  account: () => import('../views/account/AccountView.vue'),
  admin: () => import('../views/admin/AdminView.vue'),
}

export const views = Object.fromEntries(Object.entries(files).map(([k, f]) => [k, defineAsyncComponent(f)])) as unknown as Record<AppRoot, Component>

type Lazy = { __asyncLoader?: () => Promise<unknown> }

export const warm = (c: Component) => void (c as Lazy).__asyncLoader?.().catch(() => {})

export function whenQuiet(fn: () => void, tries = 12) {
  setTimeout(() => {
    if (tries && busy()) whenQuiet(fn, tries - 1)
    else if ('requestIdleCallback' in window) requestIdleCallback(fn)
    else fn()
  }, 400)
}
