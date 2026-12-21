<script lang="ts">
import { inject, provide, ref as hostRef, type InjectionKey, type Ref } from 'vue'
const shellKey = 'iq-shell' as unknown as InjectionKey<{ crumbs: Ref<string[]> }>
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue'
import AnnouncementBar from './ui/AnnouncementBar.vue'
import Ico from '../components/Ico.vue'
import Menu from '../components/ui/Menu.vue'
import ThemeSwitch from '../components/ui/ThemeSwitch.vue'
import SideNav, { type NavGroup } from '../components/side/SideNav.vue'
import Bell from './ui/Bell.vue'
import Lockup from './ui/Lockup.vue'
import Palette from './ui/Palette.vue'
import TopBar, { type TopEntry, type TopItem } from './top/TopBar.vue'
import ServerSwitch from './top/ServerSwitch.vue'
import { tweaks } from '../lib/tweaks'
import { settings, sidebar } from '../lib/plugins/registry'
import { folders, me, notes, servers } from '../lib/app/data'
import { go, parts, path } from '../lib/app/route'
import { signOut } from '../lib/api/session'
import { policy } from '../lib/app/policy'
import { folder, openCustomize, palette } from '../lib/app/ui'
import { canChange, canCustomize } from '../lib/customize'

const props = defineProps<{ crumbs?: string[]; host?: boolean }>()

const parent = inject(shellKey, null)
const nested = !props.host && !!parent
const hosted = hostRef<string[]>([])
if (props.host) provide(shellKey, { crumbs: hosted })
if (nested) watchEffect(() => (parent!.crumbs.value = props.crumbs ?? []))
const crumbs = computed(() => (props.host ? hosted.value : (props.crumbs ?? [])))

const drawer = ref(false)
const names: Record<string, string> = { home: 'Home', notifications: 'Notifications', account: 'Account' }
const unread = computed(() => notes.filter((n) => !n.read).length)
const at = computed(() => parts.value[0])

function pickFolder(f: string) {
  folder.value = f
  go('home')
}

const groups = computed<NavGroup[]>(() => [
  {
    name: 'Panel',
    icon: 'home',
    bare: true,
    items: [
      { id: 'home', n: 'Home', i: 'home', on: at.value === 'home' && folder.value === 'all', run: () => pickFolder('all') },
      { id: 'notifications', n: 'Notifications', i: 'bell', on: at.value === 'notifications', c: unread.value, run: () => go('notifications') },
      { id: 'account', n: 'Account', i: 'players', on: at.value === 'account', run: () => go('account') },
      ...(policy.admin || policy.staff ? [{ id: 'admin', n: 'Admin', i: 'shield', on: false, run: () => go('admin') } as const] : []),
    ],
  },
  {
    name: 'Folders',
    icon: 'files',
    items: folders.map((f) => ({ id: f, n: f, i: 'files' as const, on: at.value === 'home' && folder.value === f, c: servers.filter((s) => s.folder === f).length, run: () => pickFolder(f) })),
  },
])

const top = computed(() => tweaks.layout === 'top')
const toTop = (it: NavGroup['items'][number]): TopItem => ({ id: it.id, n: it.n, i: it.i, on: it.on, c: it.c, run: it.run })
const accountItems = computed<TopItem[]>(() => {
  const list = [
    ...settings.list((e) => e.area === 'account').map((e) => ({ id: e.id, n: e.title, i: e.icon })),
    ...sidebar.list((e) => e.area === 'account' && !!e.page).map((e) => ({ id: e.page!, n: e.label, i: e.icon })),
  ]
  const sel = at.value === 'account' ? (list.find((x) => x.id === parts.value[1]) ?? list[0])?.id : undefined
  return list.map((x) => ({ ...x, on: x.id === sel, run: () => go(`account/${x.id}`) }))
})
const topEntries = computed<TopEntry[]>(() => {
  const [panel, folderGroup] = groups.value
  const out: TopEntry[] = panel!.items.map((it) => (it.id === 'account' ? { ...toTop(it), items: accountItems.value } : toTop(it)))
  if (folderGroup && folderGroup.items.length) out.splice(1, 0, { id: 'folders', n: folderGroup.name, i: folderGroup.icon, on: false, run: () => {}, items: folderGroup.items.map(toTop) })
  return out
})
const topUser = computed(() => ({ initials: me.initials, name: me.name, sub: `${me.role} · ${servers.length} ${servers.length === 1 ? 'server' : 'servers'}`, items: userMenu.value }))

function onKey(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    palette.value = !palette.value
  }
}
onMounted(() => !nested && window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
watch(path, () => (drawer.value = false))
if (props.host)
  watch(
    () => parts.value[0],
    (r, was) => r !== was && r && names[r] && (hosted.value = [names[r]]),
    { immediate: true },
  )

const userMenu = computed(() => [
  { label: 'Profile', icon: 'players' as const, run: () => go('account/profile') },
  { label: 'Security', icon: 'shield' as const, run: () => go('account/security') },
  ...(canCustomize.value ? [{ label: 'Customize', icon: 'palette' as const, kbd: '.', run: openCustomize }] : []),
  { sep: true, label: '' },
  { label: 'Sign out', icon: 'logout' as const, run: () => signOut() },
])
</script>

<template>
  <div v-if="nested"><slot /></div>
  <div v-else-if="top" class="page min-h-dvh text-ink">
    <TopBar :entries="topEntries" :user="topUser" search="Search servers and pages">
      <template #context><ServerSwitch /></template>
    </TopBar>
    <main class="mx-auto max-w-[1180px] px-4 pb-24 sm:px-8">
      <AnnouncementBar />
      <slot />
    </main>
    <Palette />
  </div>
  <div v-else class="page flex min-h-dvh text-ink">
    <SideNav v-model:open="drawer" :groups="groups">
      <template #brand>
        <button class="min-w-0" @click="go('home')"><Lockup /></button>
      </template>
      <template #top="{ collapsed }">
        <button
          class="flex h-8 w-full items-center gap-2 whitespace-nowrap rounded-[var(--r-ctl)] bg-[var(--side-hover)] text-[12.5px] text-ink-3 shadow-[inset_0_0_0_1px_var(--color-line)] hover:text-ink-2"
          :class="collapsed ? 'justify-center' : 'pr-[7px] pl-2.5'"
          aria-label="Search"
          @click="palette = true"
        >
          <Ico name="search" class="text-[14px]" />
          <template v-if="!collapsed">
            Search
            <span class="kbd kbd-combo ml-auto">⌘K</span>
          </template>
        </button>
      </template>
      <template #promo>
        <div class="rounded-[var(--r-card)] bg-[var(--side-hover)] p-3.5 shadow-[inset_0_0_0_1px_var(--color-line)]">
          <div class="flex items-center gap-2">
            <span class="grid grid-cols-4 gap-[2px]">
              <i v-for="i in 8" :key="i" class="size-[3px] rounded-[0.5px]" :class="i % 3 ? 'bg-accent' : 'bg-accent/30'" />
            </span>
            <span class="text-[13px] font-semibold tracking-[-0.01em]">Find your way around</span>
          </div>
          <p class="mt-1.5 text-[12px] leading-[17px] text-ink-2">Short guides for ports, backups, SFTP and sharing a server with friends.</p>
          <a href="https://imperiumpanel.com/docs" target="_blank" rel="noopener" class="btn btn-quiet mt-3 h-7 w-full justify-center text-[12px]"><Ico name="docs" class="text-[13px]" />Open the docs</a>
        </div>
      </template>
      <template #foot="{ collapsed }">
        <Menu :items="userMenu" align="left" :width="244" class="[&>.menu]:bottom-full [&>.menu]:top-auto [&>.menu]:mb-1.5 [&>.menu]:origin-bottom-left">
          <template #default="{ toggle }">
            <button class="flex w-full items-center gap-2.5 rounded-[var(--r-ctl)] p-1.5 text-left hover:bg-[var(--side-hover)]" :class="collapsed && 'justify-center'" aria-label="Account menu" @click.stop="toggle">
              <span class="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-[12px] font-semibold text-ground">{{ me.initials }}</span>
              <template v-if="!collapsed">
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-[13px] font-medium">{{ me.name }}</span>
                  <span class="block truncate text-[11.5px] text-ink-3">{{ me.role }} · {{ servers.length }} servers</span>
                </span>
                <Ico name="updown" class="text-[14px] text-ink-3" />
              </template>
            </button>
          </template>
        </Menu>
      </template>
    </SideNav>

    <div class="min-w-0 flex-1 pb-24">
      <header class="chrome-bar sticky top-0 z-30 border-b border-line">
        <div class="mx-auto flex h-14 max-w-[1180px] items-center gap-2 px-4 text-[13px] sm:px-8">
          <button class="icon-btn -ml-1 size-8 lg:hidden" title="Menu" @click="drawer = true"><Ico name="list" class="text-[17px]" /></button>
          <template v-for="(c, i) in crumbs" :key="c">
            <Ico v-if="i" name="right" class="text-[14px] text-ink-3/60" />
            <span class="truncate" :class="i === crumbs.length - 1 ? 'font-medium text-ink' : 'text-ink-3'">{{ c }}</span>
          </template>
          <div class="ml-auto flex items-center gap-1">
            <button class="icon-btn size-8 sm:hidden" title="Search" @click="palette = true"><Ico name="search" class="text-[17px]" /></button>
            <ThemeSwitch v-if="canChange('mode')" class="mr-1.5 hidden sm:flex" />
            <a href="https://imperiumpanel.com/docs" target="_blank" rel="noopener" class="btn hidden h-8 px-2.5 text-ink-2 hover:text-ink md:inline-flex"><Ico name="docs" class="text-[15px]" />Docs</a>
            <Bell />
          </div>
        </div>
      </header>
      <main class="mx-auto max-w-[1180px] px-4 sm:px-8">
        <AnnouncementBar />
        <slot />
      </main>
    </div>
    <Palette />
  </div>
</template>
