<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, watch } from 'vue'
import AppShell from './AppShell.vue'
import Loaded from '../components/skel/Loaded.vue'
import HomeSkel from './skel/HomeSkel.vue'
import NotesSkel from './skel/NotesSkel.vue'
import { root } from '../lib/app/route'
import { usePageTransition } from '../lib/motion'

const views = {
  login: defineAsyncComponent(() => import('../views/auth/LoginView.vue')),
  signup: defineAsyncComponent(() => import('../views/auth/SignupView.vue')),
  '2fa': defineAsyncComponent(() => import('../views/auth/TwoFactorView.vue')),
  forgot: defineAsyncComponent(() => import('../views/auth/ForgotView.vue')),
  reset: defineAsyncComponent(() => import('../views/auth/ResetView.vue')),
  verify: defineAsyncComponent(() => import('../views/auth/VerifyView.vue')),
  invite: defineAsyncComponent(() => import('../views/auth/InviteView.vue')),
  suspended: defineAsyncComponent(() => import('../views/auth/SuspendedView.vue')),
  expired: defineAsyncComponent(() => import('../views/auth/ExpiredView.vue')),
  '404': defineAsyncComponent(() => import('../views/auth/NotFoundView.vue')),
  setup: defineAsyncComponent(() => import('../views/setup/SetupView.vue')),
  import: defineAsyncComponent(() => import('../views/import/ImportView.vue')),
  new: defineAsyncComponent(() => import('../views/new/NewServerView.vue')),
  home: defineAsyncComponent(() => import('../views/home/HomeView.vue')),
  notifications: defineAsyncComponent(() => import('../views/home/NotificationsView.vue')),
  account: defineAsyncComponent(() => import('../views/account/AccountView.vue')),
  admin: defineAsyncComponent(() => import('../views/admin/AdminView.vue')),
}

const shelled = new Set(['home', 'notifications', 'account'])
const inShell = computed(() => !!root.value && shelled.has(root.value))
const view = computed(() => (root.value ? views[root.value] : null))
const pt = usePageTransition({ scroll: true })

watch(root, (now, was) => {
  if (!(now && was && shelled.has(now) && shelled.has(was))) window.scrollTo({ top: 0, behavior: 'instant' })
})

type Lazy = { __asyncLoader?: () => Promise<unknown> }
onMounted(() => {
  const warm = () => ['home', 'notifications', 'account'].forEach((k) => (views[k as keyof typeof views] as Lazy).__asyncLoader?.())
  if ('requestIdleCallback' in window) requestIdleCallback(warm)
  else setTimeout(warm, 300)
})
</script>

<template>
  <AppShell v-if="inShell" host>
    <Transition v-bind="pt">
      <Loaded v-if="root === 'home' || root === 'notifications'" :id="`view-${root}`" :key="root">
        <template #skeleton>
          <HomeSkel v-if="root === 'home'" />
          <NotesSkel v-else />
        </template>
        <component :is="view" />
      </Loaded>
      <component :is="view" v-else :key="root" />
    </Transition>
  </AppShell>
  <component :is="view" v-else-if="view" />
</template>
