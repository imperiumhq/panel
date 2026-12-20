<script lang="ts">
import { ref as sharedRef } from 'vue'
const manual = sharedRef(false)
const glide = useGlide()
</script>

<script setup lang="ts">
import { useGlide } from '../../lib/side-glide'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Ico, { type IconRole } from '../Ico.vue'
import Logo from '../ui/Logo.vue'
import { tweaks } from '../../lib/tweaks'

export type NavItem = { id: string; n: string; i: IconRole; on: boolean; c?: number; live?: number; trail?: IconRole; run: () => void }
export type NavGroup = { name: string; icon: IconRole; items: NavItem[]; bare?: boolean }

const props = defineProps<{ groups: NavGroup[] }>()
const open = defineModel<boolean>('open', { default: false })

const lgq = window.matchMedia('(min-width: 1024px)')
const wide = ref(lgq.matches)
const onMq = () => (wide.value = lgq.matches)
onMounted(() => lgq.addEventListener('change', onMq))
onBeforeUnmount(() => lgq.removeEventListener('change', onMq))

const style = computed(() => tweaks.sidebar)
const right = computed(() => tweaks.sidePos === 'right')
const dual = computed(() => style.value === 'dual' && wide.value)
const railMode = computed(() => wide.value && !dual.value && ((style.value === 'rail' && !tweaks.railPinned) || manual.value))
const hovering = ref(false)
const collapsed = computed(() => railMode.value && !hovering.value)
const floating = computed(() => style.value === 'floating' && wide.value)
const minimal = computed(() => style.value === 'minimal')

let timer: ReturnType<typeof setTimeout> | undefined
function enter() {
  if (!railMode.value) return
  clearTimeout(timer)
  timer = setTimeout(() => {
    hovering.value = true
    tip.value = null
  }, 360)
}
function leave() {
  clearTimeout(timer)
  hovering.value = false
  tip.value = null
}

function pin() {
  if (style.value === 'rail') tweaks.railPinned = true
  else manual.value = false
  hovering.value = false
}
function unpin() {
  if (style.value === 'rail') tweaks.railPinned = false
  else manual.value = true
  hovering.value = false
}

const full = 'var(--side-w)'
const spacer = computed(() => {
  if (dual.value) return `calc(${full} + 28px)`
  const w = railMode.value ? '64px' : full
  return floating.value ? `calc(${w} + 10px)` : w
})
const asideW = computed(() => {
  if (!wide.value) return `min(${full}, 86vw)`
  if (collapsed.value) return '64px'
  if (dual.value) return `calc(${full} + 28px)`
  return full
})

const frame = computed(() => {
  const s = style.value
  const edge = right.value ? 'border-l' : 'border-r'
  const over = railMode.value && hovering.value
  if (s === 'floating' && wide.value) return 'sheet'
  if (s === 'minimal') return over || !wide.value ? `chrome ${edge} border-line` : `${edge} border-line`
  if (s === 'glass') return `side-glass ${edge}`
  if (s === 'inset') return over || !wide.value ? 'chrome' : ''
  if (s === 'dark') return 'side-dark'
  return `chrome ${edge} border-line`
})

const sel = ref(props.groups.find((g) => g.items.some((i) => i.on))?.name ?? props.groups[0]?.name)
watch(
  () => props.groups.find((g) => g.items.some((i) => i.on))?.name,
  (n) => n && (sel.value = n),
)
const selGroup = computed(() => props.groups.find((g) => g.name === sel.value) ?? props.groups[0])

function itemCls(on: boolean, tight = false) {
  const a = minimal.value ? 'bar' : tweaks.active
  const base = tight ? 'justify-center' : minimal.value ? 'px-2.5' : 'px-2'
  const bar = tight ? 'before:-left-2' : 'before:-left-3'
  if (!on) return `${base} text-ink-2 hover:text-ink`
  if (a === 'fill') return `${base} bg-[var(--side-on)] text-ink shadow-[inset_0_0_0_1px_var(--color-line)]`
  if (a === 'bar') return `${base} ${bar} text-ink ${minimal.value ? '' : 'bg-[var(--side-hover)]'} before:absolute before:top-1.5 before:bottom-1.5 before:w-[2px] before:rounded-full before:bg-accent`
  if (a === 'tint') return `${base} bg-accent-tint text-accent-deep`
  if (a === 'solid') return `${base} bg-accent text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18)]`
  return `${base} text-ink font-semibold`
}

function iconCls(on: boolean) {
  if (!on) return 'text-ink-3'
  if (minimal.value) return 'text-ink'
  if (tweaks.active === 'solid') return 'text-white'
  if (tweaks.active === 'tint') return 'text-accent-deep'
  if (tweaks.active === 'text') return 'text-ink'
  return 'text-accent'
}

function countCls(on: boolean) {
  if (on && tweaks.active === 'solid' && !minimal.value) return 'bg-white/20 text-white'
  if (on && tweaks.active === 'tint' && !minimal.value) return 'bg-ground/70 text-accent-deep'
  return minimal.value ? 'text-ink-3' : 'well-fill text-ink-2'
}

const tip = ref<{ text: string; top: number; x: number } | null>(null)
function showTip(e: MouseEvent, text: string, force = false) {
  if (!force && !collapsed.value) return
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  tip.value = { text, top: r.top + r.height / 2, x: right.value ? r.left - 10 : r.right + 10 }
}

function run(it: NavItem) {
  it.run()
  open.value = false
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') open.value = false
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  clearTimeout(timer)
})

const vars = computed(() => ({
  '--side-hover': 'color-mix(in srgb, var(--color-ink) 4.5%, transparent)',
  '--side-on': 'var(--color-surface)',
  width: asideW.value,
}))
</script>

<template>
  <div class="contents">
    <div class="hidden shrink-0 transition-[width] duration-300 ease-[var(--ease-out-soft)] lg:block" :class="right && 'order-last'" :style="{ width: spacer }" />

    <Transition name="side-fade">
      <div v-if="open && !wide" class="fixed inset-0 z-40 bg-[rgb(23_23_23/0.28)] backdrop-blur-[2px]" @click="open = false" />
    </Transition>

    <aside
      class="side fixed z-50 flex flex-col overflow-hidden transition-[width,transform,box-shadow] duration-300 ease-[var(--ease-out-soft)]"
      :class="[
        frame,
        floating ? 'inset-y-2.5' : 'inset-y-0',
        right ? (floating ? 'right-2.5' : 'right-0') : floating ? 'left-2.5' : 'left-0',
        !wide && !open && (right ? 'translate-x-full' : '-translate-x-full'),
        railMode && hovering && 'shadow-[var(--ring),0_24px_48px_-20px_rgb(0_0_0/0.28)]',
        minimal && 'side-minimal',
      ]"
      :style="vars"
      @mouseenter="enter"
      @mouseleave="leave"
    >
      <div v-if="dual" class="flex min-h-0 flex-1" :class="right && 'flex-row-reverse'">
        <div class="flex w-[60px] shrink-0 flex-col items-center gap-1 bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)] py-3" :class="right ? 'border-l border-line' : 'border-r border-line'">
          <div class="mb-3 grid h-8 place-items-center"><Logo /></div>
          <button
            v-for="g in groups"
            :key="g.name"
            class="relative grid size-10 place-items-center rounded-[var(--r-ctl)] transition-colors"
            :class="sel === g.name ? 'bg-[var(--side-on)] text-ink shadow-[inset_0_0_0_1px_var(--color-line)]' : 'text-ink-3 hover:bg-[var(--side-hover)] hover:text-ink'"
            :aria-label="g.name"
            @click="sel = g.name"
            @mouseenter="showTip($event, g.name, true)"
            @mouseleave="tip = null"
          >
            <Ico :name="g.icon" class="text-[18px]" />
          </button>
          <div class="mt-auto"><slot name="foot" :collapsed="true" /></div>
        </div>
        <div class="flex min-w-0 flex-1 flex-col">
          <div class="flex h-14 shrink-0 items-center px-4 text-[14px] font-semibold tracking-[-0.01em]">{{ selGroup?.name }}</div>
          <div class="px-3"><slot name="top" :collapsed="false" /></div>
          <nav class="scroll-thin relative mt-3 min-h-0 flex-1 overflow-y-auto px-3 pb-3" @mouseover="glide.over" @mouseleave="glide.leave">
            <span aria-hidden="true" class="side-glide" :style="glide.style()" />
            <button
              v-for="it in selGroup?.items"
              :key="it.id"
              class="relative mb-[var(--nav-gap)] flex w-full items-center gap-2.5 rounded-[var(--r-ctl)] text-[13px] font-medium transition-colors"
              :style="{ height: 'var(--nav-h)' }"
              :class="itemCls(it.on)"
              :data-glide="it.on ? 'on' : ''"
              @click="run(it)"
            >
              <Ico :name="it.i" class="text-[16px]" :class="iconCls(it.on)" />
              <span class="truncate">{{ it.n }}</span>
              <span v-if="it.c && tweaks.sidebarCounts" class="num ml-auto min-w-[20px] rounded-[var(--r-sm)] px-1.5 text-center text-[11px] leading-[18px]" :class="countCls(it.on)">{{ it.c }}</span>
              <span v-else-if="it.live !== undefined && tweaks.sidebarCounts" class="num ml-auto flex items-center gap-1.5 text-[11.5px] font-normal text-ink-3"><span class="size-1.5 rounded-full bg-good" />{{ it.live }}</span>
              <Ico v-if="it.trail" :name="it.trail" class="ml-auto text-[13px] text-ink-3" />
            </button>
          </nav>
          <div v-if="tweaks.sidebarPromo && $slots.promo" class="px-3 pb-3 [@media(max-height:880px)]:hidden"><slot name="promo" /></div>
        </div>
      </div>

      <template v-else>
        <div class="flex h-14 shrink-0 items-center gap-2.5 px-4" :class="collapsed && 'justify-center !px-0'">
          <slot v-if="!collapsed" name="brand"><Logo /></slot>
          <Logo v-else />
          <template v-if="!collapsed && wide">
            <button v-if="railMode" class="icon-btn ml-auto" title="Keep open" @click="pin"><Ico name="expand" class="text-[17px]" :class="right && '-scale-x-100'" /></button>
            <button v-else class="icon-btn ml-auto" title="Collapse sidebar" @click="unpin"><Ico name="collapse" class="text-[17px]" :class="right && '-scale-x-100'" /></button>
          </template>
          <button v-if="!wide" class="icon-btn ml-auto" title="Close menu" @click="open = false"><Ico name="close" class="text-[17px]" /></button>
        </div>

        <div class="px-3" :class="collapsed && '!px-2'"><slot name="top" :collapsed="collapsed" /></div>

        <nav class="scroll-thin relative mt-2 min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-3" :class="collapsed && '!px-2'" @mouseover="glide.over" @mouseleave="glide.leave">
          <span aria-hidden="true" class="side-glide" :style="glide.style()" />
          <div v-for="(g, gi) in groups" :key="g.name" class="mt-[var(--group-gap)]">
            <div v-if="!collapsed && tweaks.sidebarLabels && !g.bare" class="truncate px-2 pb-1 text-[12px] text-ink-3" :class="minimal && 'px-2.5'">{{ g.name }}</div>
            <div v-else-if="gi" class="mx-2 mb-2 h-px bg-line" />
            <button
              v-for="it in g.items"
              :key="it.id"
              class="relative mb-[var(--nav-gap)] flex w-full items-center gap-2.5 whitespace-nowrap rounded-[var(--r-ctl)] text-[13px] font-medium transition-colors"
              :style="{ height: 'var(--nav-h)' }"
              :class="itemCls(it.on, collapsed)"
              :data-glide="it.on ? 'on' : ''"
              :aria-label="collapsed ? it.n : undefined"
              @click="run(it)"
              @mouseenter="showTip($event, it.n)"
              @mouseleave="tip = null"
            >
              <Ico v-if="!minimal || collapsed" :name="it.i" class="text-[16px]" :class="iconCls(it.on)" />
              <template v-if="!collapsed">
                <span class="truncate">{{ it.n }}</span>
                <span v-if="it.c && tweaks.sidebarCounts" class="num ml-auto min-w-[20px] rounded-[var(--r-sm)] px-1.5 text-center text-[11px] leading-[18px]" :class="countCls(it.on)">{{ it.c }}</span>
                <span v-else-if="it.live !== undefined && tweaks.sidebarCounts" class="num ml-auto flex items-center gap-1.5 text-[11.5px] font-normal text-ink-3"><span class="size-1.5 rounded-full bg-good" />{{ it.live }}</span>
                <Ico v-if="it.trail" :name="it.trail" class="ml-auto text-[13px] text-ink-3" />
              </template>
            </button>
          </div>
        </nav>

        <div v-if="!collapsed && tweaks.sidebarPromo && $slots.promo" class="px-3 pb-3 [@media(max-height:880px)]:hidden"><slot name="promo" /></div>

        <div class="border-t border-line p-2"><slot name="foot" :collapsed="collapsed" /></div>
      </template>
    </aside>

    <Teleport to="body">
      <Transition name="side-tip">
        <div
          v-if="tip"
          class="pointer-events-none fixed z-[90] -translate-y-1/2 whitespace-nowrap rounded-[var(--r-sm)] bg-ink px-2 py-1 text-[12px] font-medium text-ground shadow-[0_4px_12px_-4px_rgb(0_0_0/0.3)]"
          :class="right && '-translate-x-full'"
          :style="{ top: `${tip.top}px`, left: `${tip.x}px` }"
        >
          {{ tip.text }}
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.side-fade-enter-active,
.side-fade-leave-active {
  transition: opacity 0.2s;
}
.side-fade-enter-from,
.side-fade-leave-to {
  opacity: 0;
}
.side-tip-enter-active {
  transition: opacity 0.12s;
}
.side-tip-enter-from {
  opacity: 0;
}
.side-dark {
  --color-ink: #f2f3f5;
  --color-ink-2: #aab0bb;
  --color-ink-3: #6b717d;
  --color-line: rgb(255 255 255 / 0.08);
  --color-edge: rgb(255 255 255 / 0.16);
  --color-surface: rgb(255 255 255 / 0.07);
  --color-ground: #1b1e24;
  --color-well: rgb(255 255 255 / 0.08);
  --color-accent-tint: rgb(37 99 255 / 0.22);
  --color-accent-deep: #9db8ff;
  background: #111318;
  color: var(--color-ink);
  color-scheme: dark;
}
.side-glass {
  background: var(--glass-bg, color-mix(in srgb, var(--color-ground) 55%, transparent));
  backdrop-filter: blur(var(--glass-blur)) saturate(1.6);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.6);
  border-color: var(--glass-edge, color-mix(in srgb, var(--color-line) 80%, transparent));
}
</style>
