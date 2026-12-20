<script setup lang="ts">
import McServerIcon from './ui/McServerIcon.vue'
import Logo from './ui/Logo.vue'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { usePageTransition } from '../lib/motion'
import Ico from './Ico.vue'
import Sidebar from './Sidebar.vue'
import LoaderIcon from './ui/LoaderIcon.vue'
import ThemeSwitch from './ui/ThemeSwitch.vue'
import ConsoleBar from './ConsoleBar.vue'
import ConsolePrompts from './ConsolePrompts.vue'
import { consoleOpen } from '../lib/consolebar'
import { tweaks } from '../lib/tweaks'
import { isPluginPage, page, type Page } from '../lib/nav'
import { fmtUptime, limits, power, state, uptime } from '../lib/runtime'
import { current } from '../lib/app/data'
import ServerIcon from './ui/ServerIcon.vue'
import '../pages/index'
import PluginMount from './plugins/PluginMount.vue'
import SlotOutlet from './plugins/SlotOutlet.vue'
import { pages as pageRegistry, parseKey, sidebarGroups } from '../lib/plugins/registry'
import { ext } from '../lib/plugins/host'
import { serverGroups } from '../lib/plugins/core'

withDefaults(defineProps<{ layout?: 'top' | 'side' }>(), { layout: 'top' })

const groups = computed(() => sidebarGroups('server', serverGroups).map((g) => g.items.filter((e) => e.page)))
const entry = computed(() => pageRegistry.find(page.value))
const title = computed(() => entry.value?.title ?? (isPluginPage(page.value) ? (ext.runtimes[parseKey(page.value)?.plugin ?? '']?.info.name ?? 'Plugin page') : page.value))

const stateText = { running: 'Running', starting: 'Starting', stopping: 'Stopping', offline: 'Offline' }
const stateDot = { running: 'bg-good', starting: 'bg-warn', stopping: 'bg-warn', offline: 'bg-ink-3' }

const pt = usePageTransition({ scroll: true })
const shown = ref<Page>(page.value)
const drawer = ref(false)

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
onMounted(() => document.addEventListener('keydown', bringBack))
onBeforeUnmount(() => document.removeEventListener('keydown', bringBack))
</script>

<template>
  <div class="page min-h-full text-ink" :class="layout === 'side' && 'flex'">
    <Sidebar v-if="layout === 'side'" v-model:open="drawer" />
    <div class="flex min-h-screen min-w-0 flex-1 flex-col">
      <header v-if="layout === 'side'" class="chrome-bar sticky top-0 z-30 border-b border-line">
        <div class="flex h-14 items-center gap-2 px-4 text-[13px] sm:px-6">
          <button class="icon-btn -ml-1 size-8 lg:hidden" title="Menu" @click="drawer = true"><Ico name="list" class="text-[17px]" /></button>
          <span class="hidden text-ink-3 sm:inline">Servers</span>
          <Ico name="right" class="hidden text-[14px] text-ink-3/60 sm:block" />
          <span class="truncate text-ink-3">{{ current().name }}</span>
          <Ico name="right" class="text-[14px] text-ink-3/60" />
          <span class="font-medium">{{ title }}</span>
          <div class="ml-auto flex items-center gap-1">
            <ThemeSwitch class="mr-1.5 hidden sm:flex" />
            <button class="btn hidden h-8 px-2.5 text-ink-2 hover:text-ink md:inline-flex"><Ico name="docs" class="text-[15px]" />Docs</button>
            <button class="icon-btn size-8" title="Notifications"><Ico name="bell" class="text-[17px]" /></button>
          </div>
        </div>
      </header>

      <header v-else class="chrome sticky top-0 z-30 border-b border-line">
        <div class="flex h-14 items-center gap-4 px-6">
          <div class="flex items-center gap-2.5">
            <Logo />
            <span class="text-[15px] font-semibold tracking-[-0.02em]">Imperium</span>
          </div>
          <span class="h-5 w-px bg-line" />
          <nav class="flex items-center gap-1.5 text-[13px]">
            <span class="text-ink-3">Servers</span>
            <Ico name="right" class="text-[14px] text-ink-3/60" />
            <button class="flex items-center gap-1.5 rounded-[var(--r-sm)] px-1.5 py-1 font-medium hover:bg-surface">
              {{ current().name }}
              <Ico name="updown" class="text-[14px] text-ink-3" />
            </button>
          </nav>
          <div class="ml-auto flex items-center gap-1.5">
            <button class="flex h-8 w-64 items-center gap-2 whitespace-nowrap rounded-[var(--r-ctl)] bg-surface pr-[7px] pl-2.5 text-[12.5px] text-ink-3 shadow-[inset_0_0_0_1px_var(--color-line)] hover:text-ink-2">
              <Ico name="search" class="text-[14px]" />
              Search servers and files
              <span class="kbd kbd-combo ml-auto">⌘K</span>
            </button>
            <ThemeSwitch class="ml-1" />
            <button class="icon-btn ml-1 size-8" title="Notifications"><Ico name="bell" class="text-[17px]" /></button>
            <span class="ml-1 grid size-8 place-items-center rounded-full bg-ink text-[12px] font-semibold text-ground">LZ</span>
          </div>
        </div>
      </header>

      <main class="mx-auto w-full flex-1 pb-8" :class="layout === 'side' ? 'max-w-[1180px] px-4 sm:px-8' : 'max-w-[1280px] px-6'">
        <section class="flex flex-wrap items-end gap-6 pb-6" :class="layout === 'side' ? 'pt-7' : 'pt-9'">
          <div class="flex items-center gap-4">
            <McServerIcon v-if="current().game === 'minecraft'" class="size-12" />
            <ServerIcon v-else :game="current().game" :loader="current().loader" :src="current().icon" :size="48" />
            <div>
              <h1 class="text-[26px] font-semibold leading-none tracking-[-0.03em]">{{ current().name }}</h1>
              <div class="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-2">
                <span class="flex items-center gap-2">
                  <span class="relative flex size-2">
                    <span v-if="state.power === 'running'" class="absolute inset-0 animate-ping rounded-full bg-good opacity-50" />
                    <span class="relative size-2 rounded-full" :class="stateDot[state.power]" />
                  </span>
                  <span class="font-medium text-ink">{{ stateText[state.power] }}</span>
                  <span v-if="state.power === 'running' && uptime > 0" class="num text-ink-3">for {{ fmtUptime(uptime) }}</span>
                </span>
                <span class="flex items-center gap-1.5"><LoaderIcon v-if="current().game === 'minecraft'" :name="current().loader" :size="13" :tile="false" />{{ current().version }}</span>
                <span class="num">{{ current().game === 'minecraft' ? state.online.length : current().players }} of {{ current().game === 'minecraft' ? limits.slots : current().slots }} players</span>
                <button class="group flex items-center gap-1.5 font-mono text-[12.5px] text-ink hover:text-accent" @click="copy">
                  {{ current().address }}
                  <Ico v-if="!copied" name="copy" class="text-[14px] text-ink-3 group-hover:text-accent" />
                  <Ico v-else name="check" class="text-[14px] text-good" />
                </button>
              </div>
            </div>
          </div>

          <div class="ml-auto flex items-center gap-2">
            <template v-if="state.power === 'running'">
              <button class="btn btn-quiet" @click="power('restart')"><Ico name="restart" class="text-[15px]" />Restart</button>
              <button class="btn btn-dark" @click="power('stop')"><Ico name="stop" class="text-[14px]" />Stop</button>
            </template>
            <button v-else-if="state.power === 'offline'" class="btn btn-primary px-4" @click="power('start')"><Ico name="play" class="text-[14px]" />Start server</button>
            <button v-else class="btn btn-quiet text-bad" @click="power('kill')">Force stop</button>
          </div>
        </section>

        <SlotOutlet name="server.header" class="mb-4" />

        <div v-if="layout === 'top'" class="sheet mb-4 flex items-center gap-1 p-1">
          <template v-for="(g, gi) in groups" :key="gi">
            <span v-if="gi" class="mx-1 h-4 w-px bg-line" />
            <button
              v-for="t in g"
              :key="t.id"
              class="relative h-8 rounded-[var(--r-ctl)] px-3 text-[13px] font-medium transition-colors"
              :class="page === t.page ? 'bg-surface text-ink shadow-[inset_0_0_0_1px_var(--color-line)]' : 'text-ink-3 hover:text-ink'"
              @click="page = t.page as Page"
            >
              {{ t.label }}
            </button>
          </template>
        </div>

        <Transition v-bind="pt" @before-enter="shown = page">
          <component :is="entry.mount.component" v-if="entry && entry.mount.kind === 'component' && entry.owner === 'core'" :key="page" />
          <PluginMount v-else-if="entry" :key="page" :entry="entry" />
          <PluginMount v-else :key="page" :missing="page" />
        </Transition>
      </main>
      <ConsolePrompts />
      <ConsoleBar v-if="shown !== 'Console' && tweaks.consoleBar" :wide="layout === 'top'" />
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
