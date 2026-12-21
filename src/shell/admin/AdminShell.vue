<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AnnouncementBar from '../ui/AnnouncementBar.vue'
import Ico from '../../components/Ico.vue'
import ThemeSwitch from '../../components/ui/ThemeSwitch.vue'
import Bell from '../ui/Bell.vue'
import AdminSidebar from './AdminSidebar.vue'
import Lockup from '../ui/Lockup.vue'
import Palette from '../ui/Palette.vue'
import TopBar, { type TopEntry } from '../top/TopBar.vue'
import { me } from '../../lib/app/data'
import { openCustomize, palette } from '../../lib/app/ui'
import { canChange, canCustomize } from '../../lib/customize'
import { adminGroups, section } from '../../lib/admin/nav'
import { canAdmin } from '../../lib/api/admin'
import { signOut } from '../../lib/api/session'
import { tweaks } from '../../lib/tweaks'
import { go, path } from '../../lib/app/route'
import { loadAdmin } from '../../lib/api/admin'
import { useAdminLive } from '../../lib/api/admin-live'
import { booted, user } from '../../lib/api/session'
import { toast } from '../../lib/toast'
import '../../lib/admin/search'
import './admin.css'

const props = defineProps<{ crumbs: { n: string; to?: string }[] }>()

const drawer = ref(false)
watch(path, () => (drawer.value = false))
const allowed = ref(false)
watch(
  [booted, user],
  ([b, u]) => {
    if (!b) return
    if (u?.admin || u?.adminRole?.permissions.length) {
      if (!allowed.value) {
        allowed.value = true
        loadAdmin()
      }
      return
    }
    if (u) toast({ title: 'Admins only', body: 'Your account can’t open the admin area.', tone: 'bad' })
    go(u ? 'home' : 'login')
  },
  { immediate: true },
)

useAdminLive()

const top = computed(() => tweaks.layout === 'top')

function visit(id: string) {
  const it = adminGroups.value.flatMap((g) => g.items).find((i) => i.id === id)
  if (it?.run) it.run()
  else go(it?.to ?? (id ? `admin/${id}` : 'admin'))
}

const topEntries = computed<TopEntry[]>(() => [
  { id: 'overview', n: 'Overview', i: 'grid', on: section.value === '', run: () => visit('') },
  ...adminGroups.value
    .filter((g) => g.id !== 'overview')
    .map((g) => ({
      id: g.id,
      n: g.name,
      i: g.i,
      on: false,
      run: () => {},
      items: g.items
        .filter((i) => !i.perm || canAdmin(i.perm as never))
        .map((it) => ({ id: it.id, n: it.n, i: it.i, on: section.value === it.id, c: tweaks.sidebarCounts ? it.count?.() : undefined, alert: it.alert?.(), run: () => visit(it.id) })),
    }))
    .filter((g) => g.items.length),
])

const topUser = computed(() => ({
  initials: me.initials,
  name: me.name,
  sub: user.value && !user.value.admin && user.value.adminRole ? `${user.value.adminRole.name} · staff` : 'Owner · signed in as admin',
  items: [
    { label: 'Your account', icon: 'players' as const, run: () => go('account/profile') },
    ...(canCustomize.value ? [{ label: 'Customize', icon: 'palette' as const, kbd: '.', run: openCustomize }] : []),
    { sep: true, label: '' },
    { label: 'Sign out', icon: 'logout' as const, run: () => signOut() },
  ],
}))
const deep = computed(() => props.crumbs.length > 2)

function onKey(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    palette.value = !palette.value
  }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div v-if="allowed && top" class="page min-h-dvh text-ink">
    <TopBar :entries="topEntries" :user="topUser" :back="{ n: 'Back to my servers', i: 'arrowleft', run: () => go('home') }" :home="() => visit('')" search="Search the panel">
      <template #brand>
        <span class="flex items-center gap-2">
          <Lockup />
          <span class="text-[15px] font-semibold tracking-[-0.02em] text-ink-3">Admin</span>
        </span>
      </template>
    </TopBar>
    <main class="mx-auto max-w-[1240px] px-4 pb-24 sm:px-8">
      <AnnouncementBar />
      <nav v-if="deep" class="flex min-w-0 items-center gap-2 pt-5 text-[13px]">
        <template v-for="(c, i) in crumbs" :key="c.n + i">
          <Ico v-if="i" name="right" class="shrink-0 text-[14px] text-ink-3/60" />
          <button v-if="c.to && i < crumbs.length - 1" class="truncate text-ink-3 transition-colors hover:text-ink" @click="go(c.to)">{{ c.n }}</button>
          <span v-else class="truncate font-medium text-ink">{{ c.n }}</span>
        </template>
      </nav>
      <slot />
    </main>
    <Palette />
  </div>
  <div v-else-if="allowed" class="page flex min-h-dvh text-ink">
    <Transition name="fade"><div v-if="drawer" class="fixed inset-0 z-40 bg-[rgb(23_23_23/0.28)] backdrop-blur-[2px] lg:hidden" @click="drawer = false" /></Transition>

    <AdminSidebar :open="drawer" @close="drawer = false" />

    <div class="min-w-0 flex-1 pb-24">
      <header class="chrome-bar sticky top-0 z-30 border-b border-line">
        <div class="mx-auto flex h-14 max-w-[1240px] items-center gap-2 px-4 text-[13px] sm:px-8">
          <button class="icon-btn -ml-1 size-8 lg:hidden" title="Menu" @click="drawer = true"><Ico name="list" class="text-[17px]" /></button>
          <nav class="flex min-w-0 items-center gap-2">
            <template v-for="(c, i) in crumbs" :key="c.n + i">
              <Ico v-if="i" name="right" class="shrink-0 text-[14px] text-ink-3/60" />
              <button v-if="c.to && i < crumbs.length - 1" class="truncate text-ink-3 transition-colors hover:text-ink" :class="i < crumbs.length - 2 && 'max-sm:hidden'" @click="go(c.to)">{{ c.n }}</button>
              <span v-else class="truncate" :class="i === crumbs.length - 1 ? 'font-medium text-ink' : 'text-ink-3'">{{ c.n }}</span>
            </template>
          </nav>
          <div class="ml-auto flex shrink-0 items-center gap-1">
            <button class="btn btn-quiet mr-1.5 h-8 gap-2 px-2.5 text-[12.5px] max-sm:hidden" title="Search the panel" @click="palette = true"><Ico name="search" class="text-[14px]" />Search<span class="kbd kbd-combo">⌘K</span></button>
            <button class="icon-btn size-8 sm:hidden" title="Search the panel" @click="palette = true"><Ico name="search" class="text-[17px]" /></button>
            <ThemeSwitch v-if="canChange('mode')" class="mr-1.5 hidden sm:flex" />
            <button class="btn hidden h-8 px-2.5 text-ink-2 hover:text-ink md:inline-flex" @click="go('home')"><Ico name="home" class="text-[15px]" />My servers</button>
            <Bell />
          </div>
        </div>
      </header>
      <main class="mx-auto max-w-[1240px] px-4 sm:px-8">
        <AnnouncementBar />
        <slot />
      </main>
    </div>
    <Palette />
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
