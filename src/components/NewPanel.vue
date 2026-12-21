<script setup lang="ts">
import McServerIcon from './ui/McServerIcon.vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { usePageTransition } from '../lib/motion'
import AnnouncementBar from '../shell/ui/AnnouncementBar.vue'
import Ico from './Ico.vue'
import Sidebar from './Sidebar.vue'
import LoaderIcon from './ui/LoaderIcon.vue'
import ThemeSwitch from './ui/ThemeSwitch.vue'
import Console from './Console.vue'
import ConsoleBar from './ConsoleBar.vue'
import ConsolePrompts from './ConsolePrompts.vue'
import { consoleOpen } from '../lib/consolebar'
import { tweaks } from '../lib/tweaks'
import { isPluginPage, page, section, type CorePage, type Page } from '../lib/nav'
import { fmtUptime, limits, power, uptime } from '../lib/runtime'
import { condition, followHealth, health, live, playersText } from '../lib/api/health'
import { can } from '../lib/api/settings'
import { lookOf, signalsOf } from '../lib/condition'
import { hasPlayers } from '../lib/features'
import ServerNotice from './ServerNotice.vue'
import Bell from '../shell/ui/Bell.vue'
import { current, currentId, guest } from '../lib/app/data'
import ServerIcon from './ui/ServerIcon.vue'
import '../pages/index'
import PluginMount from './plugins/PluginMount.vue'
import SlotOutlet from './plugins/SlotOutlet.vue'
import { pages as pageRegistry, parseKey, sidebarGroups, type SidebarEntry } from '../lib/plugins/registry'
import { openExternal } from '../lib/plugins/links'
import TopBar, { type TopEntry } from '../shell/top/TopBar.vue'
import ServerSwitch from '../shell/top/ServerSwitch.vue'
import Palette from '../shell/ui/Palette.vue'
import type { MenuItem } from './ui/Menu.vue'
import { me, servers } from '../lib/app/data'
import { go } from '../lib/app/route'
import { signOut } from '../lib/api/session'
import { policy } from '../lib/app/policy'
import { openCustomize, palette } from '../lib/app/ui'
import { canChange, canCustomize } from '../lib/customize'
import { ext } from '../lib/plugins/host'
import { pageShown, serverGroups } from '../lib/plugins/core'

const props = withDefaults(defineProps<{ layout?: 'top' | 'side' }>(), { layout: 'top' })

const groups = computed(() => sidebarGroups('server', serverGroups).map((g) => g.items.filter((e) => e.page || e.href)))
const openTab = (e: SidebarEntry) => (e.page ? (page.value = e.page as Page) : e.href && openExternal(e.href))
const sheetEntries = computed<TopEntry[]>(() =>
  sidebarGroups('server', serverGroups)
    .map((g) => ({ id: g.id, n: g.name, i: g.icon, on: false, run: () => {}, items: g.items.filter((e) => e.page || e.href).map((e) => ({ id: e.id, n: e.label, i: e.icon, on: !!e.page && page.value === e.page, run: () => openTab(e) })) }))
    .filter((g) => g.items.length),
)
const visiting = computed(() => policy.admin && guest.value?.id === currentId.value)
const back = computed(() => (visiting.value ? { n: 'Back to admin', i: 'arrowleft' as const, run: () => go(`admin/servers/${currentId.value}`) } : { n: 'My servers', i: 'home' as const, run: () => go('home') }))
const topUser = computed(() => ({
  initials: me.initials,
  name: me.name,
  sub: `${me.role} · ${servers.length} ${servers.length === 1 ? 'server' : 'servers'}`,
  items: [
    { label: 'Your account', icon: 'players', run: () => go('account/profile') },
    ...(policy.admin || policy.staff ? [{ label: 'Admin', icon: 'shield', run: () => go('admin') } as MenuItem] : []),
    ...(canCustomize.value ? [{ label: 'Customize', icon: 'palette', kbd: '.', run: openCustomize } as MenuItem] : []),
    { sep: true, label: '' },
    { label: 'Sign out', icon: 'logout', run: () => signOut() },
  ] as MenuItem[],
}))
const entry = computed(() => pageRegistry.find(page.value))
const title = computed(() => entry.value?.title ?? (isPluginPage(page.value) ? (ext.runtimes[parseKey(page.value)?.plugin ?? '']?.info.name ?? 'Plugin page') : page.value))

followHealth()
const solo = /^imperium-console:(.+)$/.exec(window.name)?.[1] ?? ''
if (solo && solo !== currentId.value) currentId.value = solo
if (solo) watch(() => current()?.name, (n) => (document.title = `${n} console`), { immediate: true })
const now = computed(() => lookOf(condition()))
const dots = { good: 'bg-good', warn: 'bg-warn', bad: 'bg-bad', idle: 'bg-ink-3' }
const signals = computed(() => signalsOf(condition()).filter((s) => can(`power.${s}`)))
const slots = computed(() => limits.slots || current().slots)
const closed = computed(() => health.reach === 'gone' || (health.status === 'suspended' && !policy.admin))
const helpPages: Partial<Record<string, string>> = { Console: 'console', Backups: 'backups', Content: 'servers', Settings: 'servers' }
const help = computed(() => `https://imperiumpanel.com/docs/${page.value === 'Settings' && section.value === 'People' ? 'people' : (helpPages[page.value] ?? 'servers')}`)

watch(
  () => entry.value?.owner === 'core' && !pageShown(page.value as CorePage),
  (hidden) => hidden && (page.value = 'Overview'),
  { immediate: true },
)

const pt = usePageTransition({ scroll: true })
const shown = ref<Page>(page.value)
const drawer = ref(false)
const strip = ref<HTMLElement>()
watch(
  page,
  () => {
    const el = strip.value
    const on = el?.querySelector<HTMLElement>('[aria-current=page]')
    if (el && on && el.scrollWidth > el.clientWidth) el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2 })
  },
  { flush: 'post' },
)

const copied = ref(false)
function copy() {
  navigator.clipboard?.writeText(current().address).catch(() => {})
  copied.value = true
  setTimeout(() => (copied.value = false), 1400)
}


function bringBack(e: KeyboardEvent) {
  if (tweaks.consoleBar || e.key !== '`' || (e.target as HTMLElement).closest('input, textarea, [contenteditable]')) return
  e.preventDefault()
  tweaks.consoleBar = true
  requestAnimationFrame(() => (consoleOpen.value = true))
}
function onFind(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    palette.value = !palette.value
  }
}
onMounted(() => {
  document.addEventListener('keydown', bringBack)
  window.addEventListener('keydown', onFind)
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', bringBack)
  window.removeEventListener('keydown', onFind)
})
</script>

<template>
  <div v-if="solo" class="page flex h-dvh flex-col p-2 text-ink">
    <ServerNotice />
    <div class="min-h-0 flex-1"><Console solo /></div>
    <ConsolePrompts />
  </div>
  <div v-else class="page min-h-full text-ink" :class="layout === 'side' && 'flex'">
    <Sidebar v-if="layout === 'side'" v-model:open="drawer" />
    <div class="flex min-h-screen min-w-0 flex-1 flex-col">
      <header v-if="layout === 'side'" class="chrome-bar sticky top-0 z-30 border-b border-line">
        <div class="flex h-14 items-center gap-2 px-4 text-[13px] sm:px-6">
          <button class="icon-btn -ml-1 size-8 lg:hidden" title="Menu" @click="drawer = true"><Ico name="list" class="text-[17px]" /></button>
          <button v-if="visiting" class="hidden text-ink-3 transition-colors hover:text-ink sm:inline" @click="back.run()">Back to admin</button>
          <span v-else class="hidden text-ink-3 sm:inline">Servers</span>
          <Ico name="right" class="hidden text-[14px] text-ink-3/60 sm:block" />
          <span class="truncate text-ink-3">{{ current().name }}</span>
          <Ico name="right" class="text-[14px] text-ink-3/60" />
          <span class="font-medium">{{ title }}</span>
          <div class="ml-auto flex items-center gap-1">
            <ThemeSwitch v-if="canChange('mode')" class="mr-1.5 hidden sm:flex" />
            <a :href="help" target="_blank" rel="noopener" class="btn hidden h-8 px-2.5 text-ink-2 hover:text-ink md:inline-flex"><Ico name="docs" class="text-[15px]" />Docs</a>
            <Bell />
          </div>
        </div>
      </header>

      <TopBar v-else :entries="[]" :sheet="sheetEntries" :user="topUser" :back="back" search="Search servers and pages">
        <template #context><ServerSwitch in-server /></template>
      </TopBar>

      <main class="mx-auto w-full flex-1 pb-8" :class="layout === 'side' ? 'max-w-[1180px] px-4 sm:px-8' : 'max-w-[1280px] px-4 sm:px-6'">
        <AnnouncementBar />
        <section class="flex flex-wrap items-end gap-6 pb-6" :class="layout === 'side' ? 'pt-7' : 'pt-9'">
          <div class="flex items-center gap-4">
            <McServerIcon v-if="current().game === 'minecraft'" class="size-12" />
            <ServerIcon v-else :game="current().game" :loader="current().loader" :src="current().icon" :size="48" />
            <div>
              <h1 class="text-[26px] font-semibold leading-none tracking-[-0.03em]">{{ current().name }}</h1>
              <div class="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-2">
                <span class="flex items-center gap-2">
                  <span class="relative flex size-2">
                    <span v-if="now.tone === 'good'" class="absolute inset-0 animate-ping rounded-full bg-good opacity-50 motion-reduce:hidden" />
                    <span class="relative size-2 rounded-full" :class="dots[now.tone]" />
                  </span>
                  <span class="font-medium text-ink">{{ now.label }}</span>
                  <span v-if="live() && uptime > 0" class="num">for {{ fmtUptime(uptime) }}</span>
                </span>
                <span class="flex items-center gap-1.5"><LoaderIcon v-if="current().game === 'minecraft'" :name="current().loader" :size="13" :tile="false" />{{ current().version }}</span>
                <span v-if="hasPlayers(current().game) && playersText(slots)" class="num">{{ playersText(slots) }}</span>
                <span v-if="current().owner" class="flex items-center gap-1.5"><Ico name="users" class="text-[14px] text-ink-3" />Owned by {{ current().owner }}</span>
                <button v-if="current().address" class="group flex items-center gap-1.5 font-mono text-[12.5px] text-ink hover:text-accent" title="Copy the address" @click="copy">
                  {{ current().address }}
                  <Ico v-if="!copied" name="copy" class="text-[14px] text-ink-3 group-hover:text-accent" />
                  <Ico v-else name="check" class="text-[14px] text-good" />
                </button>
              </div>
            </div>
          </div>

          <div class="ml-auto flex items-center gap-2">
            <button v-if="signals.includes('restart')" class="btn btn-quiet" @click="power('restart')"><Ico name="restart" class="text-[15px]" />Restart</button>
            <button v-if="signals.includes('stop')" class="btn btn-dark" @click="power('stop')"><Ico name="stop" class="text-[14px]" />Stop</button>
            <button v-if="signals.includes('start')" class="btn btn-primary px-4" @click="power('start')"><Ico name="play" class="text-[14px]" />Start server</button>
            <button v-if="signals.includes('kill')" class="btn btn-quiet text-bad" @click="power('kill')">Force stop</button>
          </div>
        </section>

        <ServerNotice :key="currentId" />

        <SlotOutlet v-if="!closed" name="server.header" class="mb-4" />

        <div v-if="layout === 'top' && !closed" ref="strip" class="sheet scroll-thin relative mb-4 flex items-center gap-1 overflow-x-auto p-1">
          <template v-for="(g, gi) in groups" :key="gi">
            <span v-if="gi" class="mx-1 h-4 w-px shrink-0 bg-line" />
            <button
              v-for="t in g"
              :key="t.id"
              :aria-current="t.page && page === t.page ? 'page' : undefined"
              class="relative h-8 shrink-0 whitespace-nowrap rounded-[var(--r-ctl)] px-3 text-[13px] font-medium transition-colors"
              :class="t.page && page === t.page ? 'bg-surface text-ink shadow-[inset_0_0_0_1px_var(--color-line)]' : 'text-ink-3 hover:text-ink'"
              @click="openTab(t)"
            >
              {{ t.label }}
            </button>
          </template>
        </div>

        <Transition v-if="!closed" v-bind="pt" @before-enter="shown = page">
          <component :is="entry.mount.component" v-if="entry && entry.mount.kind === 'component' && entry.owner === 'core'" :key="`${currentId}:${page}`" />
          <PluginMount v-else-if="entry" :key="page" :entry="entry" />
          <PluginMount v-else :key="page" :missing="page" />
        </Transition>
      </main>
      <ConsolePrompts :key="currentId" />
      <ConsoleBar v-if="!closed && can('console.read') && shown !== 'Console' && tweaks.consoleBar" :key="currentId" :wide="layout === 'top'" />
      <Palette />
    </div>
  </div>
</template>

<style scoped>
.pop-enter-active,
.pop-leave-active {
  transition:
    opacity 0.16s,
    transform 0.22s var(--ease-out-soft);
  transform-origin: top left;
}
.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.98);
}
</style>
