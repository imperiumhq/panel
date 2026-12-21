<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import Ico, { type IconRole } from '../../components/Ico.vue'
import { canChange } from '../../lib/customize'
import ThemeSwitch from '../../components/ui/ThemeSwitch.vue'
import type { MenuItem } from '../../components/ui/Menu.vue'
import Bell from '../ui/Bell.vue'
import Lockup from '../ui/Lockup.vue'
import StateIcon from '../admin/ui/StateIcon.vue'
import TopDrop from './TopDrop.vue'
import { go, path } from '../../lib/app/route'
import { palette } from '../../lib/app/ui'
import { useGlide } from '../../lib/glide'
import { notes } from '../../lib/app/data'

export type TopItem = { id: string; n: string; i: IconRole; on: boolean; c?: number; alert?: boolean; run: () => void }
export type TopEntry = TopItem & { items?: TopItem[] }
export type TopUser = { initials: string; name: string; sub: string; items: MenuItem[] }

const props = defineProps<{ entries: TopEntry[]; sheet?: TopEntry[]; user: TopUser; back?: { n: string; i: IconRole; run: () => void }; home?: () => void; search?: string }>()

const menu = (e: TopEntry) => !!e.items?.length
const lit = (e: TopEntry) => e.on || !!e.items?.some((i) => i.on)
const flagged = (e: TopEntry) => !!e.alert || !!e.items?.some((i) => i.alert)

const row = ref<HTMLElement>()
const at = computed(() => props.entries.findIndex(lit))
const g = useGlide(row, '[data-glide]', at)
watch(
  () => props.entries.map((e) => `${e.id}:${e.items?.length ?? 0}`).join(),
  () => requestAnimationFrame(g.measure),
)

const open = ref(false)
const unread = computed(() => notes.filter((n) => !n.read).length)
const sections = computed(() => props.sheet ?? props.entries)
const loose = computed(() => sections.value.filter((e) => !menu(e)))
const grouped = computed(() => sections.value.filter(menu))
const hasNotes = computed(() => sections.value.some((e) => e.id === 'notifications'))

function pick(it: TopItem) {
  open.value = false
  it.run()
}
function find() {
  open.value = false
  palette.value = true
}

watch(path, () => (open.value = false))
watch(open, (o) => (document.documentElement.style.overflow = o ? 'hidden' : ''))
const lg = window.matchMedia('(min-width: 1024px)')
const onMq = () => lg.matches && (open.value = false)
lg.addEventListener('change', onMq)
onBeforeUnmount(() => {
  lg.removeEventListener('change', onMq)
  document.documentElement.style.overflow = ''
})
</script>

<template>
  <header class="topbar chrome sticky top-0 z-40 border-b border-line">
    <div class="flex h-14 items-center gap-3 px-4 sm:px-6">
      <button class="flex min-w-0 shrink-0 items-center" title="Home" @click="(home ?? (() => go('home')))()"><slot name="brand"><Lockup /></slot></button>

      <template v-if="$slots.context">
        <span class="hidden h-5 w-px shrink-0 bg-line lg:block" />
        <div class="hidden min-w-0 items-center lg:flex"><slot name="context" /></div>
      </template>

      <nav v-if="entries.length" ref="row" class="relative hidden min-w-0 items-center gap-0.5 lg:flex" :class="g.cls.value" @pointerleave="g.leave">
        <span class="glide-shade rounded-[var(--r-ctl)]" :style="g.shade.value" />
        <span class="glide-pill top-pill rounded-[var(--r-ctl)]" :style="g.pill.value" />
        <template v-for="(e, i) in entries" :key="e.id">
          <TopDrop v-if="menu(e)" data-glide class="glide-item" :width="e.items!.length > 7 ? 264 : 240">
            <template #trigger="{ open: shown, toggle }">
              <button
                class="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[var(--r-ctl)] px-3 text-[13px] font-medium transition-colors"
                :class="lit(e) || shown ? 'text-ink' : 'text-ink-2 hover:text-ink'"
                :aria-expanded="shown"
                @pointerenter="g.over($event, i)"
                @pointerdown="g.down(i)"
                @click="toggle"
              >
                {{ e.n }}
                <StateIcon v-if="flagged(e)" tone="bg-bad" class="text-[12px]" />
                <Ico name="down" class="text-[13px] text-ink-3 transition-transform duration-200" :class="shown && 'rotate-180'" />
              </button>
            </template>
            <button
              v-for="it in e.items"
              :key="it.id"
              class="flex h-8 w-full items-center gap-2.5 rounded-[8px] px-2 text-left text-[13px] transition-colors hover:bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)]"
              :class="it.on ? 'bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)] font-medium text-ink' : 'text-ink'"
              @click="it.run()"
            >
              <Ico :name="it.i" class="text-[15px]" :class="it.on ? 'text-accent' : 'text-ink-3'" />
              <span class="min-w-0 flex-1 truncate">{{ it.n }}</span>
              <StateIcon v-if="it.alert" tone="bg-bad" title="Needs attention" />
              <span v-else-if="it.c" class="num text-[11.5px] text-ink-3">{{ it.c }}</span>
            </button>
          </TopDrop>
          <button
            v-else
            data-glide
            class="glide-item flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[var(--r-ctl)] px-3 text-[13px] font-medium transition-colors"
            :class="e.on ? 'text-ink' : 'text-ink-2 hover:text-ink'"
            @pointerenter="g.over($event, i)"
            @pointerdown="g.down(i)"
            @click="e.run()"
          >
            {{ e.n }}
            <StateIcon v-if="e.alert" tone="bg-bad" class="text-[12px]" />
            <span v-else-if="e.c" class="num text-[11.5px] font-normal text-ink-3">{{ e.c }}</span>
          </button>
        </template>
      </nav>

      <div class="ml-auto hidden shrink-0 items-center gap-1 lg:flex">
        <button
          class="flex h-8 items-center gap-2 whitespace-nowrap rounded-[var(--r-ctl)] bg-surface text-[12.5px] text-ink-3 shadow-[inset_0_0_0_1px_var(--color-line)] transition-colors hover:text-ink-2 max-xl:w-8 max-xl:justify-center xl:w-56 xl:pr-[7px] xl:pl-2.5"
          :title="search ?? 'Search'"
          aria-label="Search"
          @click="palette = true"
        >
          <Ico name="search" class="text-[14px]" />
          <span class="hidden xl:inline">{{ search ?? 'Search' }}</span>
          <span class="kbd kbd-combo ml-auto hidden xl:inline-flex">⌘K</span>
        </button>
        <ThemeSwitch v-if="canChange('mode')" class="mx-1 hidden xl:flex" />
        <Bell />
        <button v-if="back" class="btn h-8 px-2.5 text-ink-2 hover:text-ink" :title="back.n" @click="back.run()">
          <Ico :name="back.i" class="text-[15px]" /><span class="hidden xl:inline">{{ back.n }}</span>
        </button>
        <TopDrop align="right" :width="248" class="ml-1">
          <template #trigger="{ open: shown, toggle }">
            <button
              class="grid size-8 place-items-center rounded-full bg-ink text-[12px] font-semibold text-ground transition-[box-shadow] duration-150"
              :class="shown && 'shadow-[0_0_0_2px_var(--color-ground),0_0_0_3.5px_var(--color-edge)]'"
              :aria-expanded="shown"
              aria-label="Account menu"
              @click="toggle"
            >
              {{ user.initials }}
            </button>
          </template>
          <div class="px-2 pb-2 pt-1.5">
            <div class="truncate text-[13px] font-medium">{{ user.name }}</div>
            <div class="truncate text-[12px] text-ink-3">{{ user.sub }}</div>
          </div>
          <div class="mx-2 mb-1 h-px bg-line" />
          <template v-for="(it, k) in user.items" :key="k">
            <div v-if="it.sep" class="mx-2 my-1 h-px bg-line" />
            <button
              v-else
              class="flex h-8 w-full items-center gap-2.5 rounded-[8px] px-2 text-left text-[13px] transition-colors"
              :class="it.danger ? 'text-bad hover:bg-[color-mix(in_srgb,var(--color-bad)_9%,transparent)]' : 'text-ink hover:bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)]'"
              @click="it.run?.()"
            >
              <Ico v-if="it.icon" :name="it.icon" class="text-[15px]" :class="it.danger ? '' : 'text-ink-3'" />
              <span class="flex-1">{{ it.label }}</span>
              <span v-if="it.kbd" class="font-mono text-[11px] text-ink-3">{{ it.kbd }}</span>
            </button>
          </template>
        </TopDrop>
      </div>

      <button class="icon-btn -mr-1 ml-auto size-9 lg:hidden" :aria-expanded="open" :title="open ? 'Close menu' : 'Menu'" @click="open = !open">
        <Ico :name="open ? 'close' : 'list'" class="text-[18px]" />
      </button>
    </div>

    <Transition name="top-fade">
      <div v-if="open" class="fixed inset-x-0 bottom-0 top-14 bg-[rgb(23_23_23/0.28)] backdrop-blur-[2px] lg:hidden" @click="open = false" />
    </Transition>
    <Transition name="top-sheet">
      <div v-if="open" class="top-sheet chrome scroll-thin absolute inset-x-0 top-full max-h-[calc(100dvh-56px)] overflow-y-auto overscroll-contain border-b border-line lg:hidden">
        <div class="px-3 pb-3 pt-2">
          <button class="mb-2 flex h-10 w-full items-center gap-2 rounded-[var(--r-ctl)] bg-surface px-3 text-[13.5px] text-ink-3 shadow-[inset_0_0_0_1px_var(--color-line)]" @click="find">
            <Ico name="search" class="text-[15px]" />{{ search ?? 'Search' }}
          </button>

          <button
            v-for="e in loose"
            :key="e.id"
            class="flex h-10 w-full items-center gap-3 rounded-[var(--r-ctl)] px-2.5 text-left text-[14px] font-medium transition-colors"
            :class="e.on ? 'bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)] text-ink' : 'text-ink-2 hover:text-ink'"
            @click="pick(e)"
          >
            <Ico :name="e.i" class="text-[17px]" :class="e.on ? 'text-accent' : 'text-ink-3'" />
            <span class="min-w-0 flex-1 truncate">{{ e.n }}</span>
            <StateIcon v-if="e.alert" tone="bg-bad" />
            <span v-else-if="e.c" class="num text-[12px] font-normal text-ink-3">{{ e.c }}</span>
          </button>

          <div v-for="e in grouped" :key="e.id" class="mt-3">
            <div class="px-2.5 pb-1 text-[12px] text-ink-3">{{ e.n }}</div>
            <button
              v-for="it in e.items"
              :key="it.id"
              class="flex h-10 w-full items-center gap-3 rounded-[var(--r-ctl)] px-2.5 text-left text-[14px] font-medium transition-colors"
              :class="it.on ? 'bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)] text-ink' : 'text-ink-2 hover:text-ink'"
              @click="pick(it)"
            >
              <Ico :name="it.i" class="text-[17px]" :class="it.on ? 'text-accent' : 'text-ink-3'" />
              <span class="min-w-0 flex-1 truncate">{{ it.n }}</span>
              <StateIcon v-if="it.alert" tone="bg-bad" />
              <span v-else-if="it.c" class="num text-[12px] font-normal text-ink-3">{{ it.c }}</span>
            </button>
          </div>

          <div class="mt-3 border-t border-line pt-3">
            <button v-if="!hasNotes" class="flex h-10 w-full items-center gap-3 rounded-[var(--r-ctl)] px-2.5 text-left text-[14px] font-medium text-ink-2 hover:text-ink" @click="((open = false), go('notifications'))">
              <Ico name="bell" class="text-[17px] text-ink-3" />
              <span class="flex-1">Notifications</span>
              <span v-if="unread" class="num text-[12px] font-normal text-ink-3">{{ unread }} new</span>
            </button>
            <button v-if="back" class="flex h-10 w-full items-center gap-3 rounded-[var(--r-ctl)] px-2.5 text-left text-[14px] font-medium text-ink-2 hover:text-ink" @click="((open = false), back.run())">
              <Ico :name="back.i" class="text-[17px] text-ink-3" />{{ back.n }}
            </button>
            <div class="flex h-10 items-center gap-3 px-2.5 text-[14px] font-medium text-ink-2">
              <span class="flex-1">Theme</span>
              <ThemeSwitch v-if="canChange('mode')" />
            </div>
          </div>

          <div class="mt-3 border-t border-line pt-3">
            <div class="flex items-center gap-2.5 px-2.5 pb-2">
              <span class="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-[12px] font-semibold text-ground">{{ user.initials }}</span>
              <span class="min-w-0 flex-1">
                <span class="block truncate text-[13px] font-medium">{{ user.name }}</span>
                <span class="block truncate text-[12px] text-ink-3">{{ user.sub }}</span>
              </span>
            </div>
            <template v-for="(it, k) in user.items" :key="k">
              <button
                v-if="!it.sep"
                class="flex h-10 w-full items-center gap-3 rounded-[var(--r-ctl)] px-2.5 text-left text-[14px] font-medium"
                :class="it.danger ? 'text-bad' : 'text-ink-2 hover:text-ink'"
                @click="((open = false), it.run?.())"
              >
                <Ico v-if="it.icon" :name="it.icon" class="text-[17px]" :class="it.danger ? '' : 'text-ink-3'" />{{ it.label }}
              </button>
            </template>
          </div>
        </div>
      </div>
    </Transition>
  </header>
</template>

<style scoped>
.top-pill {
  background: var(--color-surface);
  box-shadow: inset 0 0 0 1px var(--color-line);
}
.top-fade-enter-active,
.top-fade-leave-active {
  transition: opacity 0.2s;
}
.top-fade-enter-from,
.top-fade-leave-to {
  opacity: 0;
}
.top-sheet-enter-active {
  transition:
    clip-path 0.36s cubic-bezier(0.23, 1, 0.32, 1),
    opacity 0.2s ease;
}
.top-sheet-leave-active {
  transition:
    clip-path 0.22s cubic-bezier(0.4, 0, 0.2, 1),
    opacity 0.18s ease;
}
.top-sheet {
  clip-path: inset(0 0 0 0);
}
.top-sheet-enter-from,
.top-sheet-leave-to {
  clip-path: inset(0 0 100% 0);
  opacity: 0.4;
}
@media (prefers-reduced-motion: reduce) {
  .top-sheet-enter-active,
  .top-sheet-leave-active {
    transition: opacity 0.15s;
  }
  .top-sheet-enter-from,
  .top-sheet-leave-to {
    clip-path: inset(0 0 0 0);
    opacity: 0;
  }
}
</style>
